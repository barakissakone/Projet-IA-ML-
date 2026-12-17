"""Modèle v2 : lecture du modèle enregistré et calcul du prix.

Le modèle est dans le format natif de sa bibliothèque et la préparation en JSON.
Contrairement à un objet Python sérialisé, ils se relisent sur toutes les machines.
"""

import json
from functools import lru_cache
from pathlib import Path

import numpy as np
import pandas as pd

from backend.features_v2 import listing_to_row_v2
from backend.preparation import Preparation

DOSSIER = Path(__file__).resolve().parent.parent / "models/v2"


def disponible() -> bool:
    return (DOSSIER / "fiche.json").exists()


@lru_cache(maxsize=1)
def charger():
    """Lit la fiche et le modèle une seule fois, puis les garde en mémoire."""
    fiche = json.loads((DOSSIER / "fiche.json").read_text(encoding="utf-8"))
    chemin = DOSSIER / fiche["fichier"]
    if chemin.suffix == ".cbm":
        from catboost import CatBoostRegressor
        algo = CatBoostRegressor()
        algo.load_model(str(chemin))
    elif chemin.suffix == ".json":
        from xgboost import XGBRegressor
        algo = XGBRegressor()
        algo.load_model(str(chemin))
    else:
        import joblib
        algo = joblib.load(chemin)
    return fiche, Preparation.from_dict(fiche["preparation"]), algo


def nom() -> str:
    """Nom du modèle chargé, lu dans la fiche enregistrée avec lui."""
    return charger()[0]["nom"]


def predict_price(listing: dict) -> float:
    """Renvoie le prix par nuit, en euros, pour la durée du séjour demandé."""
    fiche, preparation, algo = charger()
    colonnes = preparation.transform(pd.DataFrame([listing_to_row_v2(listing)]))
    sortie = float(np.ravel(algo.predict(colonnes))[0])
    return float(np.exp(sortie)) if fiche["log"] else sortie
