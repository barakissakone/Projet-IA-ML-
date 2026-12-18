import json
import platform
import time
from datetime import date
from importlib.metadata import version

import numpy as np
import pandas as pd

from backend import comparables, model_v2, model_v3
from backend.features import AMENITY_COLUMNS
from backend.features_v2 import EXTRA_AMENITY_COLUMNS, NUITS_PAR_DEFAUT
from scripts.comparaison import RAPPORT, scores
from scripts.comparaison_v3 import COUVERTURES, GAMMES, centres, couverture, masquer, mesurer, modeles
from scripts.evaluation_quartiers import publier
from scripts.enrichissement import charger_candidats
from scripts.modele_final import ERREUR_MAX, PRIX_MAX, RESULTATS, resultat

AFFICHES = ["Régression linéaire simple", "Régression linéaire multiple", "Régression linéaire multiple (log)",
            "Arbre de décision", "Random Forest", "XGBoost optimisé", "CatBoost optimisé"]
GROUPES = {
    "Destination": ["zone"], "Emplacement": ["latitude", "longitude", "quartier"],
    "Type de bien": ["property_type"], "Espace loué": ["room_type"], "Voyageurs": ["accommodates"],
    "Chambres": ["bedrooms"], "Lits": ["beds"], "Salles de bain": ["bathrooms"], "Surface": ["surface"],
    "Équipements": AMENITY_COLUMNS + EXTRA_AMENITY_COLUMNS, "Dates du séjour": ["nuits", "ete_basque"],
}


def bilan_juin() -> pd.DataFrame:
    juin = pd.read_csv(RAPPORT / "validation_juin_v3.csv")
    return juin[juin.groupe == "Ensemble"].sort_values("MAE")


def choisir() -> str:
    juin = bilan_juin()
    return juin[juin.non_positifs == 0].iloc[0].modele


def validation() -> dict:
    juin = bilan_juin()
    return {"listings": int(juin.n.iloc[0]),
            "models": [{"name": r.modele, "mae": round(r.MAE, 2), "eligible": bool(r.non_positifs == 0)}
                       for r in juin.itertuples()]}


def importances(modele, test: pd.DataFrame, reference: float) -> list[dict]:
    rng = np.random.default_rng(42)
    hausses = {}
    for nom, colonnes in GROUPES.items():
        melange = test.copy()
        par_zone = nom in ("Emplacement", "Dates du séjour")
        for _, i in (test.groupby("zone").groups.items() if par_zone else [(None, test.index)]):
            ordre = rng.permutation(len(i))
            for c in colonnes:
                melange.loc[i, c] = test.loc[i, c].to_numpy()[ordre]
        hausses[nom] = max(0.0, np.abs(modele.predict(melange) - test.price).mean() - reference)
    total = sum(hausses.values()) or 1
    return [{"feature": nom, "weight": round(h / total, 4)} for nom, h in hausses.items()]


def enregistrer(nom: str, modele, train: pd.DataFrame) -> None:
    dossier = model_v3.DOSSIER
    dossier.mkdir(parents=True, exist_ok=True)
    fichier = "modele.ubj" if nom.startswith("XGBoost") else "modele.cbm"
    modele.algo.save_model(str(dossier / fichier))
    famille = "xgboost" if fichier.endswith("ubj") else "catboost"
    juin = pd.read_csv(RAPPORT / "validation_juin_v3.csv")
    ecarts = juin[juin.modele == nom].set_index("groupe").erreur_relative_mediane
    reperes = centres(train).round(5)
    fiche = {
        "nom": nom, "fichier": fichier, "log": modele.log, "entraine_le": date.today().isoformat(),
        "annonces_entrainement": len(train), "nuits_par_defaut": NUITS_PAR_DEFAUT,
        "versions": {"python": platform.python_version(),
                     **{p: version(p) for p in ("scikit-learn", "pandas", "numpy", famille)}},
        "ecart_median_juin": {cle: round(float(ecarts[g]), 3) for cle, g in COUVERTURES.items()},
        "centres": {f"{z}|{q}": [r.latitude, r.longitude] for (z, q), r in reperes.iterrows()},
        "preparation": modele.preparation.to_dict(), "controles": [],
    }
    chemin = dossier / "fiche.json"
    chemin.write_text(json.dumps(fiche, ensure_ascii=False, indent=1), encoding="utf-8")
    np.savez_compressed(comparables.FICHIER, **{
        c: train[c].to_numpy(dtype="U16" if c in ("zone", "property_type", "room_type") else
                             "float32" if c in ("latitude", "longitude", "price") else "int16")
        for c in comparables.COLONNES})
    model_v3.charger.cache_clear()
    comparables.annonces.cache_clear()
    base = dict(property_type="rental unit", room_type="Entire home/apt", accommodates=2, bedrooms=1,
                beds=1, bathrooms=1.0, amenities=["Wifi", "Kitchen"])
    cas = [dict(zone="paris"), dict(zone="paris", quartier="Popincourt"),
           dict(zone="paris", latitude=48.8583, longitude=2.3622, surface=45, accommodates=4),
           dict(zone="lyon", quartier="2e Arrondissement", bedrooms=2, beds=2, accommodates=4),
           dict(zone="lyon", property_type="villa", bedrooms=5, beds=6, accommodates=10, bathrooms=3.0),
           dict(zone="bordeaux", quartier="Centre ville (Bordeaux)", surface=30),
           dict(zone="pays-basque", quartier="Biarritz", property_type="villa", accommodates=8, bedrooms=4,
                beds=5, bathrooms=3.0, amenities=["Wifi", "Kitchen", "Pool", "Beach access"]),
           dict(zone="pays-basque", quartier="Biarritz", checkin="2027-07-10", checkout="2027-07-17"),
           dict(zone="pays-basque", quartier="Biarritz", checkin="2027-05-10", checkout="2027-05-17")]
    for ajout in cas:
        logement = base | ajout
        fiche["controles"].append({"logement": logement, "prix": model_v3.predict_price(logement)})
    chemin.write_text(json.dumps(fiche, ensure_ascii=False, indent=1), encoding="utf-8")


def detail(lignes: pd.DataFrame, groupes: dict) -> list[dict]:
    return [{"label": nom, "listings": int(r.n), "mae": round(r.MAE, 2),
             "relative_error": round(r.erreur_relative_mediane, 3)}
            for cle, nom in groupes.items() for r in lignes[lignes.groupe == nom].itertuples()]


def main():
    choix = choisir()
    print("Choisi sur juin :", choix, flush=True)
    table = charger_candidats("final")
    train, test = table[table.partition == "train"], table[table.partition == "test"]
    appris, niveaux = masquer(train), couverture(train, test)
    bornes = train.groupby("zone").price.agg(["min", "max"])

    lignes, sorties = [], {}
    _, preparation, algo = model_v2.charger()
    v2 = np.exp(algo.predict(preparation.transform(test)))
    lignes += mesurer("Modèle v2 (CatBoost)", v2, test, niveaux)
    for nom, modele in modeles().items():
        debut = time.perf_counter()
        modele.fit(appris)
        fin = time.perf_counter()
        predit = pd.Series(modele.predict(test), index=test.index)
        temps = dict(secondes_entrainement=fin - debut,
                     ms_pour_1000_predictions=(time.perf_counter() - fin) / len(test) * 1e6)
        mesures = mesurer(nom, predit, test, niveaux, **temps)
        lignes += mesures
        print(f"{nom:36} MAE {mesures[0]['MAE']:6.2f}  RMSE {mesures[0]['RMSE']:6.1f}  R2 {mesures[0]['R2']:.3f}", flush=True)
        if nom == choix:
            enregistrer(nom, modele, train)
        if nom in AFFICHES or nom == choix:
            sorties[nom] = (predit, importances(modele, test, mesures[0]["MAE"]), temps)
    lignes = pd.DataFrame(lignes)
    lignes.to_csv(RAPPORT / "test_septembre_v3.csv", index=False, float_format="%.4f")

    rapports = {}
    for zone in ["", *sorted(test.zone.unique())]:
        t = test if not zone else test[test.zone == zone]
        rapports[zone] = {"selected": choix, "validation": validation(),
                          "evaluated_at": test.date_collecte.max().date().isoformat(),
                          "listings": len(t), "price_limit": PRIX_MAX, "error_limit": ERREUR_MAX, "models": []}
        for nom, (predit, poids, temps) in sorties.items():
            r = resultat(nom, t, predit, poids, bornes)
            ici = lignes[lignes.modele == nom]
            r["by_zone"] = [{"zone": z, "listings": len(g), "mae": round(s["MAE"], 2), "rmse": round(s["RMSE"], 2),
                             "r2": round(s["R2"], 4)}
                            for z, g in test.groupby("zone") for s in [scores(g.price, predit[g.index])]]
            r["by_price"] = detail(ici, {nom: nom for nom in GAMMES})
            r["by_coverage"] = detail(ici, COUVERTURES)
            r["train_seconds"] = round(temps["secondes_entrainement"], 1)
            r["predict_ms"] = round(temps["ms_pour_1000_predictions"], 1)
            rapports[zone]["models"].append(r)
    publier(table)
    RESULTATS.mkdir(parents=True, exist_ok=True)
    (RESULTATS / "performances.json").write_text(json.dumps(rapports, ensure_ascii=False), encoding="utf-8")


if __name__ == "__main__":
    main()
