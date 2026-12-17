import json
import time

import numpy as np
import pandas as pd
from sklearn.dummy import DummyRegressor
from sklearn.ensemble import RandomForestRegressor
from sklearn.linear_model import LinearRegression
from sklearn.tree import DecisionTreeRegressor

from backend.comparables import niveau, semblables, tranche
from backend.features_v3 import COLONNES_V3
from backend.preparation_v3 import PreparationV3
from scripts.comparaison import RAPPORT, scores
from scripts.enrichissement import charger_candidats
from scripts.reglage import REGLAGES, XGB, CAT, construire

GAMMES = {"Moins de 75 €": (0, 75), "75 à 150 €": (75, 150), "150 à 300 €": (150, 300),
          "300 à 600 €": (300, 600), "600 € et plus": (600, np.inf)}
COUVERTURES = {"bonne": "Couverture bonne", "moyenne": "Couverture moyenne", "faible": "Couverture faible"}


class Modele:
    def __init__(self, algo, log=True, colonnes=COLONNES_V3, completer=False):
        self.algo, self.log = algo, log
        self.preparation = PreparationV3(colonnes, completer)

    def fit(self, train: pd.DataFrame) -> "Modele":
        x = self.preparation.fit_transform(train, train.price)
        self.algo.fit(x, np.log(train.price) if self.log else train.price)
        return self

    def predict(self, df: pd.DataFrame) -> np.ndarray:
        sortie = np.asarray(self.algo.predict(self.preparation.transform(df)), dtype=float)
        return np.exp(sortie) if self.log else sortie


def modeles() -> dict:
    reglages = json.loads(REGLAGES.read_text(encoding="utf-8"))
    return {
        "Médiane": Modele(DummyRegressor(strategy="median"), log=False, colonnes=["accommodates"]),
        "Régression linéaire simple": Modele(LinearRegression(), log=False, colonnes=["accommodates"]),
        "Régression linéaire multiple": Modele(LinearRegression(), log=False, completer=True),
        "Régression linéaire multiple (log)": Modele(LinearRegression(), completer=True),
        "Arbre de décision": Modele(DecisionTreeRegressor(min_samples_leaf=25, random_state=42)),
        "Random Forest": Modele(RandomForestRegressor(
            n_estimators=120, min_samples_leaf=5, max_features=.5, random_state=42, n_jobs=8)),
        "XGBoost": Modele(construire("XGBoost", XGB[0])),
        "XGBoost optimisé": Modele(construire("XGBoost", reglages["XGBoost"])),
        "CatBoost": Modele(construire("CatBoost", CAT[0])),
        "CatBoost optimisé": Modele(construire("CatBoost", reglages["CatBoost"])),
    }


def centres(train: pd.DataFrame) -> pd.DataFrame:
    return train.dropna(subset=["latitude"]).groupby(["zone", "quartier"])[["latitude", "longitude"]].median()


def au_quartier(df: pd.DataFrame, reperes: pd.DataFrame) -> pd.DataFrame:
    cle = pd.MultiIndex.from_frame(df[["zone", "quartier"]])
    return df.assign(latitude=reperes.latitude.reindex(cle).to_numpy(),
                     longitude=reperes.longitude.reindex(cle).to_numpy())


def sans_position(df: pd.DataFrame) -> pd.DataFrame:
    return df.assign(latitude=np.nan, longitude=np.nan, quartier=None)


def masquer(train: pd.DataFrame) -> pd.DataFrame:
    tirage = np.random.default_rng(1).random(len(train))
    flou, vide = tirage < .15, (tirage >= .15) & (tirage < .25)
    return pd.concat([train[~flou & ~vide], au_quartier(train[flou], centres(train)),
                      sans_position(train[vide])]).loc[train.index]


def couverture(train: pd.DataFrame, df: pd.DataFrame) -> pd.Series:
    cles = ["zone", "property_type", "room_type", "bedrooms", "accommodates", "tranche"]
    cas = df.assign(tranche=tranche(df.nuits))
    uniques = cas.drop_duplicates(cles)
    niveaux = {tuple(r[c] for c in cles): niveau(len(semblables(train, r))) for r in uniques.to_dict("records")}
    return pd.Series([niveaux[k] for k in cas[cles].itertuples(index=False, name=None)], index=df.index)


def decouper(test: pd.DataFrame, niveaux: pd.Series) -> list:
    return [("Ensemble", test), ("Séjours de 7 nuits ou moins", test[test.nuits <= 7]),
            *test.groupby("zone"),
            *((nom, test[test.price.between(a, b, inclusive="left")]) for nom, (a, b) in GAMMES.items()),
            *((nom, test[niveaux == cle]) for cle, nom in COUVERTURES.items())]


def mesurer(nom: str, predit, test: pd.DataFrame, niveaux: pd.Series, **infos) -> list[dict]:
    predit = pd.Series(predit, index=test.index)
    lignes = []
    for groupe, g in decouper(test, niveaux):
        if len(g) > 1:
            p = predit[g.index]
            lignes.append(dict(modele=nom, groupe=groupe, **scores(g.price, p),
                               erreur_relative_mediane=float(((p - g.price).abs() / g.price).median()), **infos))
    return lignes


def main():
    table = charger_candidats("validation")
    train, juin = table[table.partition == "train"], table[table.partition == "test"]
    appris, niveaux = masquer(train), couverture(train, juin)
    print("Couverture de juin :", niveaux.value_counts().to_dict(), flush=True)
    lignes = []
    for nom, modele in modeles().items():
        debut = time.perf_counter()
        modele.fit(appris)
        fin = time.perf_counter()
        predit = modele.predict(juin)
        prediction = time.perf_counter() - fin
        lignes += mesurer(nom, predit, juin, niveaux, secondes_entrainement=fin - debut,
                          ms_pour_1000_predictions=prediction / len(juin) * 1e6)
        r = lignes[[l["modele"] for l in lignes].index(nom)]
        lieux = [np.abs(modele.predict(v) - juin.price).mean()
                 for v in (au_quartier(juin, centres(train)), sans_position(juin))] \
            if modele.preparation.completer or nom.startswith(("XGB", "Cat")) else [np.nan] * 2
        r["MAE_quartier_seul"], r["MAE_sans_position"] = lieux
        print(f"{nom:36} MAE {r['MAE']:6.2f}  RMSE {r['RMSE']:6.1f}  R2 {r['R2']:.3f}  rel {r['erreur_relative_mediane']:.3f}  "
              f"quartier {lieux[0]:6.2f}  sans lieu {lieux[1]:6.2f}  <=0 {r['non_positifs']:4}  {fin - debut:5.1f} s", flush=True)
    pd.DataFrame(lignes).to_csv(RAPPORT / "validation_juin_v3.csv", index=False, float_format="%.4f")


if __name__ == "__main__":
    main()
