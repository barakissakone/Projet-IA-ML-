import time

import numpy as np
import pandas as pd
from catboost import CatBoostRegressor
from sklearn.dummy import DummyRegressor
from sklearn.ensemble import RandomForestRegressor
from sklearn.linear_model import LinearRegression
from sklearn.metrics import mean_absolute_error, median_absolute_error, r2_score, root_mean_squared_error
from xgboost import XGBRegressor

from backend.features import FEATURE_COLUMNS
from backend.features_v2 import EXTRA_AMENITY_COLUMNS
from backend.preparation import Preparation
from scripts.pretraitement import DOSSIER
from scripts.variables import charger

RAPPORT = DOSSIER.parents[1] / "documents/modelisation"

A = FEATURE_COLUMNS
B = A + ["quartier"]
C = B + ["nuits"]
D = C + EXTRA_AMENITY_COLUMNS
SEJOURS_COURTS = "Séjours de 7 nuits ou moins"
JEUX = {"A. 15 variables": A, "B. + quartier": B, "C. + durée du séjour": C, "D. + 4 équipements": D}


def modeles() -> dict:
    return {
        "Médiane": (DummyRegressor(strategy="median"), False),
        "Régression linéaire multiple": (LinearRegression(), False),
        "Régression linéaire multiple (log)": (LinearRegression(), True),
        "Random Forest": (RandomForestRegressor(
            n_estimators=120, min_samples_leaf=10, max_features=.8, random_state=42, n_jobs=4), True),
        "XGBoost": (XGBRegressor(
            n_estimators=300, learning_rate=.05, max_depth=5, min_child_weight=10, subsample=.85,
            colsample_bytree=.9, tree_method="hist", random_state=42, n_jobs=4), True),
        "XGBoost profond": (XGBRegressor(
            n_estimators=700, learning_rate=.04, max_depth=8, min_child_weight=10, subsample=.8,
            colsample_bytree=.6, reg_lambda=5, tree_method="hist", random_state=42, n_jobs=4), True),
        "CatBoost": (CatBoostRegressor(
            iterations=1000, learning_rate=.07, depth=8, random_seed=42, thread_count=4,
            verbose=False, allow_writing_files=False), True),
    }


class Modele:
    def __init__(self, algo, log: bool, colonnes: list[str]):
        self.algo, self.log, self.preparation = algo, log, Preparation(colonnes)

    def fit(self, train: pd.DataFrame) -> "Modele":
        x = self.preparation.fit_transform(train, train.price)
        self.algo.fit(x, np.log(train.price) if self.log else train.price)
        return self

    def predict(self, df: pd.DataFrame) -> np.ndarray:
        sortie = np.asarray(self.algo.predict(self.preparation.transform(df)), dtype=float)
        return np.exp(sortie) if self.log else sortie


def scores(reel, predit) -> dict:
    return dict(n=len(reel), MAE=mean_absolute_error(reel, predit), RMSE=root_mean_squared_error(reel, predit),
                R2=r2_score(reel, predit), erreur_mediane=median_absolute_error(reel, predit),
                non_positifs=int((np.asarray(predit) <= 0).sum()))


def par_zone(test: pd.DataFrame, predit, **infos) -> list[dict]:
    predit = pd.Series(predit, index=test.index)
    groupes = [("Ensemble", test), (SEJOURS_COURTS, test[test.nuits <= 7]), *test.groupby("zone")]
    return [dict(**infos, zone=zone, **scores(g.price, predit[g.index])) for zone, g in groupes]


def regle_iqr(table: pd.DataFrame) -> pd.DataFrame:
    candidats = table[table.partition.isin(["train", "atypique"])]
    q1, q3 = (candidats.groupby("zone").price.transform("quantile", q) for q in (.25, .75))
    return candidats[candidats.price.between(15, q3 + 2.5 * (q3 - q1))]


def main():
    RAPPORT.mkdir(parents=True, exist_ok=True)
    table = charger("validation")
    train, juin = table[table.partition == "train"], table[table.partition == "test"]
    print(f"Apprentissage {len(train)}, validation {len(juin)}", flush=True)
    lignes = []

    def essayer(nom, jeu, colonnes, donnees=train, regle="centiles 1-99"):
        algo, log = modeles()[nom]
        debut = time.time()
        predit = Modele(algo, log, colonnes).fit(donnees).predict(juin)
        lignes.extend(par_zone(juin, predit, modele=nom, variables=jeu, prix_extremes=regle))
        r, court = lignes[-6:-4]
        print(f"{nom:36}{jeu:24}{regle:15} MAE {r['MAE']:6.2f}  RMSE {r['RMSE']:6.1f}  R2 {r['R2']:.3f}  "
              f"court {court['MAE']:5.2f}  {time.time() - debut:4.0f} s", flush=True)

    for zone, t, v in [("Ensemble", train, juin), *((z, train[train.zone == z], juin[juin.zone == z])
                                                   for z in ("lyon", "paris"))]:
        droite = LinearRegression().fit(t[["accommodates"]], t.price)
        ligne = dict(modele="Régression linéaire simple", variables="voyageurs", prix_extremes="centiles 1-99",
                     zone=zone if zone == "Ensemble" else f"{zone} (modèle propre à la ville)",
                     **scores(v.price, droite.predict(v[["accommodates"]])))
        lignes.append(ligne)
        print(f"Simple {zone}: prix = {droite.intercept_:.1f} + {droite.coef_[0]:.1f} x voyageurs, "
              f"MAE {ligne['MAE']:.2f} R2 {ligne['R2']:.3f}", flush=True)

    for jeu, colonnes in JEUX.items():
        for nom in ("Régression linéaire multiple (log)", "XGBoost"):
            essayer(nom, jeu, colonnes)
    complet = list(JEUX)[-1]
    for nom in ("Médiane", "Régression linéaire multiple", "Random Forest", "XGBoost profond", "CatBoost"):
        essayer(nom, complet, D)
    essayer("XGBoost", complet, D, regle_iqr(table), "Q3 + 2,5 IQR")

    pd.DataFrame(lignes).to_csv(RAPPORT / "validation_juin.csv", index=False, float_format="%.4f")


if __name__ == "__main__":
    main()
