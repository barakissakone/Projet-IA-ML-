import json
import platform
from datetime import date
from importlib.metadata import version

import joblib
import numpy as np
import pandas as pd
from sklearn.linear_model import LinearRegression

from backend import model_v2
from backend.features import AMENITY_COLUMNS
from backend.features_v2 import EXTRA_AMENITY_COLUMNS, NUITS_PAR_DEFAUT
from scripts.comparaison import D, JEUX, RAPPORT, SEJOURS_COURTS, Modele, modeles, par_zone, scores
from scripts.pretraitement import DOSSIER
from scripts.variables import charger

RACINE = DOSSIER.parents[1]
RESULTATS = RACINE / "backend/resultats"
PRIX_MAX, ERREUR_MAX, PAS = 1000, 300, 25
GROUPES = {
    "Destination": ["zone"], "Quartier": ["quartier"], "Type de bien": ["property_type"],
    "Espace loué": ["room_type"], "Voyageurs": ["accommodates"], "Chambres": ["bedrooms"],
    "Lits": ["beds"], "Salles de bain": ["bathrooms"],
    "Équipements": AMENITY_COLUMNS + EXTRA_AMENITY_COLUMNS, "Durée du séjour": ["nuits"],
}


def bilan_juin() -> pd.DataFrame:
    juin = pd.read_csv(RAPPORT / "validation_juin.csv")
    return juin[(juin.zone == "Ensemble") & (juin.variables == list(JEUX)[-1])
                & (juin.prix_extremes == "centiles 1-99")].sort_values("MAE")


def choisir() -> str:
    juin = bilan_juin()
    return juin[juin.non_positifs == 0].iloc[0].modele


def validation() -> dict:
    juin = bilan_juin()
    return {"listings": int(juin.n.iloc[0]),
            "models": [{"name": r.modele, "mae": round(r.MAE, 2), "eligible": bool(r.non_positifs == 0)}
                       for r in juin.itertuples()]}


class Simple:
    def fit(self, train):
        self.droite = LinearRegression().fit(train[["accommodates"]], train.price)
        return self

    def predict(self, df):
        return self.droite.predict(df[["accommodates"]])


def importances(modele, test: pd.DataFrame, reference: float) -> list[dict]:
    rng = np.random.default_rng(42)
    hausses = {}
    for nom, colonnes in GROUPES.items():
        melange = test.copy()
        if nom == "Quartier":
            for _, i in test.groupby("zone").groups.items():
                melange.loc[i, "quartier"] = rng.permutation(test.loc[i, "quartier"].to_numpy())
        else:
            melange[colonnes] = test[colonnes].to_numpy()[rng.permutation(len(test))]
            melange = melange.astype(test[colonnes].dtypes.to_dict())
        erreur = np.abs(modele.predict(melange) - test.price).mean()
        hausses[nom] = max(0.0, erreur - reference)
    total = sum(hausses.values()) or 1
    return [{"feature": nom, "weight": round(h / total, 4)} for nom, h in hausses.items()]


def resultat(nom: str, test: pd.DataFrame, predit: pd.Series, poids: list[dict], bornes: pd.DataFrame) -> dict:
    def mesures(t):
        s = scores(t.price, predit[t.index])
        return {"mae": round(s["MAE"], 2), "rmse": round(s["RMSE"], 2), "r2": round(s["R2"], 4)}

    visibles = test[(test.price <= PRIX_MAX) & (predit[test.index] <= PRIX_MAX)]
    points = visibles.sample(min(500, len(visibles)), random_state=42)
    erreur = predit[test.index] - test.price
    compte, bords = np.histogram(erreur, bins=np.arange(-ERREUR_MAX, ERREUR_MAX + 1, PAS))
    courts = test[test.nuits <= 7]
    usuels = test[test.price.between(test.zone.map(bornes["min"]), test.zone.map(bornes["max"]))]
    return {
        "name": nom, **mesures(test),
        "predictions": [{"actual": round(a, 2), "predicted": round(max(0, p), 2)}
                        for a, p in zip(points.price, predit[points.index])],
        "errors": [{"from": int(a), "to": int(b), "count": int(n)}
                   for a, b, n in zip(bords[:-1], bords[1:], compte)],
        "errors_outside": int(len(test) - compte.sum()),
        "importances": poids,
        "short_stays": {"listings": len(courts), **mesures(courts)},
        "usual_prices": {"listings": len(usuels), **mesures(usuels)},
    }


def enregistrer(nom: str, modele: Modele, train: pd.DataFrame) -> None:
    dossier = model_v2.DOSSIER
    dossier.mkdir(parents=True, exist_ok=True)
    algo = modele.algo
    famille = type(algo).__module__.split(".")[0]
    fichier = {"catboost": "modele.cbm", "xgboost": "modele.json"}.get(famille, "modele.joblib")
    if fichier == "modele.joblib":
        joblib.dump(algo, dossier / fichier, compress=3)
    else:
        algo.save_model(str(dossier / fichier))
    fiche = {
        "nom": nom, "fichier": fichier, "log": modele.log, "entraine_le": date.today().isoformat(),
        "annonces_entrainement": len(train), "nuits_par_defaut": NUITS_PAR_DEFAUT,
        "versions": {"python": platform.python_version(),
                     **{p: version(p) for p in ("scikit-learn", "pandas", "numpy", famille) if p != "sklearn"}},
        "preparation": modele.preparation.to_dict(), "controles": [],
    }
    chemin = dossier / "fiche.json"

    def ecrire():
        chemin.write_text(json.dumps(fiche, ensure_ascii=False, indent=1), encoding="utf-8")
    ecrire()
    model_v2.charger.cache_clear()
    base = dict(property_type="rental unit", room_type="Entire home/apt", accommodates=2, bedrooms=1,
                beds=1, bathrooms=1.0, amenities=["Wifi", "Kitchen"], quartier=None)
    for zone, quartier in [("paris", "Popincourt"), ("lyon", "2e Arrondissement"),
                           ("bordeaux", "Centre ville (Bordeaux)"), ("pays-basque", "Biarritz")]:
        for ajout in ({}, {"quartier": quartier, "accommodates": 4, "bedrooms": 2, "beds": 2}):
            logement = {**base, "zone": zone, **ajout}
            fiche["controles"].append({"logement": logement, "prix": model_v2.predict_price(logement)})
    for ajout in ({"property_type": "villa", "accommodates": 8, "bedrooms": 4, "beds": 5, "bathrooms": 3.0,
                   "amenities": ["Wifi", "Kitchen", "Pool", "Beach access"]},
                  {"property_type": "hotel", "room_type": "Private room"}):
        logement = {**base, "zone": "pays-basque", **ajout}
        fiche["controles"].append({"logement": logement, "prix": model_v2.predict_price(logement)})
    ecrire()


def main():
    choix = choisir()
    print("Choisi sur juin :", choix, flush=True)
    table = charger("final")
    train, test = table[table.partition == "train"], table[table.partition == "test"]
    bornes = train.groupby("zone").price.agg(["min", "max"])

    lignes, sorties = [], {}
    candidats = {"Régression linéaire simple": Simple(),
                 **{n: Modele(a, log, D) for n, (a, log) in modeles().items()}}
    for nom, modele in candidats.items():
        modele.fit(train)
        predit = pd.Series(modele.predict(test), index=test.index)
        lignes += par_zone(test, predit, modele=nom)
        bilan = lignes[-6]
        print(f"{nom:36} MAE {bilan['MAE']:6.2f}  RMSE {bilan['RMSE']:6.1f}  R2 {bilan['R2']:.3f}  "
              f"court {lignes[-5]['MAE']:6.2f}", flush=True)
        if nom == choix:
            enregistrer(nom, modele, train)
        if nom not in ("Médiane", "XGBoost profond"):
            sorties[nom] = (predit, importances(modele, test, bilan["MAE"]))
    for zone in ("lyon", "paris"):
        t, v = train[train.zone == zone], test[test.zone == zone]
        simple = Simple().fit(t)
        lignes.append(dict(modele="Régression linéaire simple", zone=f"{zone} (modèle propre à la ville)",
                           **scores(v.price, simple.predict(v))))
    pd.DataFrame(lignes).to_csv(RAPPORT / "test_septembre.csv", index=False, float_format="%.4f")

    rapports = {}
    for zone in ["", *sorted(test.zone.unique())]:
        t = test if not zone else test[test.zone == zone]
        rapports[zone] = {"selected": choix, "validation": validation(),
                          "evaluated_at": test.date_collecte.max().date().isoformat(),
                          "listings": len(t), "price_limit": PRIX_MAX, "error_limit": ERREUR_MAX,
                          "models": []}
        for nom, (predit, poids) in sorties.items():
            r = resultat(nom, t, predit, poids, bornes)
            r["by_zone"] = [{"zone": z, "listings": len(g), "mae": round(s["MAE"], 2),
                             "rmse": round(s["RMSE"], 2), "r2": round(s["R2"], 4)}
                            for z, g in test.groupby("zone") for s in [scores(g.price, predit[g.index])]]
            rapports[zone]["models"].append(r)
    RESULTATS.mkdir(exist_ok=True)
    (RESULTATS / "performances.json").write_text(json.dumps(rapports, ensure_ascii=False), encoding="utf-8")


if __name__ == "__main__":
    main()
