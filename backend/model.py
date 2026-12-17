"""Chargement du modèle entraîné et calcul du prix."""

from functools import lru_cache
from pathlib import Path

import joblib
import pandas as pd

from backend.features import FEATURE_COLUMNS, listing_to_row

MODEL_PATH = Path(__file__).resolve().parent.parent / "models" / "price_model.joblib"


@lru_cache(maxsize=1)
def load_model():
    """Lit le fichier une seule fois, puis garde le modèle en mémoire.

    Si le fichier n'existe pas, l'erreur n'est pas mémorisée : le modèle sera
    trouvé dès qu'il sera déposé, sans relancer l'API.
    """
    return joblib.load(MODEL_PATH)


def predict_price(listing: dict) -> float:
    """Renvoie le prix par nuit, en euros."""
    row = pd.DataFrame([listing_to_row(listing)], columns=FEATURE_COLUMNS)
    return float(load_model().predict(row)[0])
