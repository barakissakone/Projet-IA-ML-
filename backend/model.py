"""Chargement du modèle entraîné et calcul du prix."""

import logging
from functools import lru_cache
from pathlib import Path

import joblib
import pandas as pd

from backend import model_v2, model_v3
from backend.comparables import ComparablesIndisponibles
from backend.features import FEATURE_COLUMNS, listing_to_row

MODEL_PATH = Path(__file__).resolve().parent.parent / "models" / "price_model.joblib"


@lru_cache(maxsize=1)
def load_model():
    """Lit le fichier une seule fois, puis garde le modèle en mémoire.

    Si le fichier n'existe pas, l'erreur n'est pas mémorisée : le modèle sera
    trouvé dès qu'il sera déposé, sans relancer l'API.
    """
    return joblib.load(MODEL_PATH)


def model_available() -> bool:
    return model_v3.disponible() or model_v2.disponible() or MODEL_PATH.exists()


def model_name() -> str | None:
    """Nom du modèle qui calcule les prix, ou None s'il n'y en a pas."""
    for version in (model_v3, model_v2):
        if version.disponible():
            return version.nom()
    return type(load_model()).__name__ if MODEL_PATH.exists() else None


def predict_price(listing: dict) -> tuple[float, str]:
    """Renvoie le prix par nuit, en euros, et le nom du modèle qui l'a calculé.

    Le modèle v3 est prioritaire, puis le v2 s'il est absent.
    """
    for version in (model_v3, model_v2):
        if version.disponible():
            return version.predict_price(listing), version.nom()
    row = pd.DataFrame([listing_to_row(listing)], columns=FEATURE_COLUMNS)
    loaded = load_model()
    return float(loaded.predict(row)[0]), type(loaded).__name__


def context(listing: dict) -> dict | None:
    """Annonces comparables et fiabilité, ou None si elles sont indisponibles.

    Le prix n'en dépend pas : leur absence ne doit jamais empêcher une estimation.
    """
    if not model_v3.disponible():
        return None
    try:
        return model_v3.contexte(listing)
    except ComparablesIndisponibles as erreur:
        logging.getLogger("uvicorn.error").warning("Annonces comparables indisponibles : %s", erreur)
        return None
