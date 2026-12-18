"""Mesurer sur le même test l'effet du quartier saisi dans l'application.

Le modèle est déjà sélectionné. Les séjours, équipements et surfaces observés
restent identiques. Seule la précision de la localisation change.
"""
import json

import numpy as np
import pandas as pd

from backend import model_v3
from backend.results import DOSSIER
from scripts.comparaison import RAPPORT
from scripts.comparaison_v3 import au_quartier, sans_position
from scripts.enrichissement import charger_candidats
from scripts.variables import controler


def evaluer(table):
    controler(table)
    test = table.loc[table.partition == "test"]
    fiche, preparation, algo = model_v3.charger()
    centres = pd.DataFrame.from_dict(
        {tuple(k.split("|", 1)): point for k, point in fiche["centres"].items()},
        orient="index", columns=["latitude", "longitude"])
    local = au_quartier(test, centres)
    local.loc[local.latitude.isna(), "quartier"] = None
    mesures = pd.DataFrame({"zone": test.zone, "couvert": local.latitude.notna()})
    for nom, donnees in [("destination", sans_position(test)), ("quartier", local),
                         ("coordonnees", test)]:
        sortie = algo.predict(preparation.transform(donnees))
        prix = np.exp(sortie.astype(float)) if fiche["log"] else sortie
        if not (np.isfinite(prix) & (prix > 0)).all():
            raise ValueError(f"Prix non exploitables pour {nom}")
        mesures[nom] = (test.price - prix).abs()
    lignes = []
    for zone, groupe in [("Ensemble", mesures), *mesures.groupby("zone")]:
        lignes.append(dict(zone=zone, annonces=len(groupe), secteurs_connus=int(groupe.couvert.sum()),
                           mae_destination=groupe.destination.mean(), mae_quartier=groupe.quartier.mean(),
                           mae_coordonnees=groupe.coordonnees.mean(),
                           gain_quartier_pct=100 * (1 - groupe.quartier.mean() / groupe.destination.mean())))
    return pd.DataFrame(lignes)


def publier(table):
    bilan = evaluer(table)
    print(bilan.round(2).to_string(index=False))
    bilan.to_csv(RAPPORT / "quartiers_v3.csv", index=False, float_format="%.4f")
    synthese = bilan.set_index("zone").round(4).to_dict("index")
    DOSSIER.mkdir(exist_ok=True, parents=True)
    (DOSSIER / "quartiers.json").write_text(json.dumps(synthese, indent=2, allow_nan=False) + "\n")


if __name__ == "__main__":
    publier(charger_candidats("final"))
