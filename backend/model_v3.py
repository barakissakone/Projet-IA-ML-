"""Modèle v3 : lecture du modèle enregistré, calcul du prix et contexte de l'estimation."""

import json
from functools import lru_cache
from pathlib import Path

import numpy as np
import pandas as pd

from backend import comparables
from backend.features_v3 import listing_to_row_v3
from backend.preparation_v3 import PreparationV3

DOSSIER = Path(__file__).resolve().parent.parent / "models/v3"


def disponible() -> bool:
    """Vrai si la fiche et le modèle sont là. Les annonces comparables ne comptent pas."""
    return (DOSSIER / "fiche.json").exists() and any(DOSSIER.glob("modele.*"))


@lru_cache(maxsize=1)
def charger():
    """Lit la fiche et le modèle une seule fois, puis les garde en mémoire."""
    fiche = json.loads((DOSSIER / "fiche.json").read_text(encoding="utf-8"))
    chemin = DOSSIER / fiche["fichier"]
    if chemin.suffix == ".cbm":
        from catboost import CatBoostRegressor
        algo = CatBoostRegressor()
    else:
        from xgboost import XGBRegressor
        algo = XGBRegressor()
    algo.load_model(str(chemin))
    return fiche, PreparationV3.from_dict(fiche["preparation"]), algo


def nom() -> str:
    """Nom du modèle chargé, lu dans la fiche enregistrée avec lui."""
    return charger()[0]["nom"]


def predict_price(listing: dict) -> float:
    """Renvoie le prix par nuit, en euros, pour le séjour demandé."""
    fiche, preparation, algo = charger()
    ligne = pd.DataFrame([listing_to_row_v3(listing, fiche["centres"])])
    sortie = float(np.ravel(algo.predict(preparation.transform(ligne)))[0])
    return float(np.exp(sortie)) if fiche["log"] else sortie


def contexte(listing: dict) -> dict:
    """Annonces comparables, et écart constaté sur les annonces de juin aussi bien couvertes."""
    fiche = charger()[0]
    row = listing_to_row_v3(listing, fiche["centres"])
    if np.isnan(row["latitude"]):
        row["latitude"] = None
    trouve = comparables.decrire(row)
    return trouve | {"typical_error": fiche["ecart_median_juin"][trouve["coverage"]]}
