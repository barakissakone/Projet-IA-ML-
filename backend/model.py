"""Chargement du modèle entraîné et calcul du prix."""

import logging
import math
from functools import lru_cache
from pathlib import Path

import joblib
import pandas as pd

from backend import model_v2, model_v3, quartiers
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


def version_active():
    return next((v for v in (model_v3, model_v2) if v.disponible()), None)


def model_available() -> bool:
    """Vérifier le calcul et le schéma chargé, même si les fichiers existent."""
    try:
        version = version_active()
        if version is None and not MODEL_PATH.is_file():
            return False
        exemple = dict(zone="lyon", property_type="rental unit", room_type="Entire home/apt",
                       accommodates=2, bedrooms=1, beds=1, bathrooms=1, amenities=[])
        if version:
            fiche = version.charger()[0]
            controle = fiche.get("controles", [])
            if controle:
                exemple = controle[0]["logement"]
        prix, _ = predict_price(exemple)
        return math.isfinite(prix) and prix > 0
    except Exception:
        logging.getLogger("uvicorn.error").exception("Échec du contrôle du modèle")
        return False


def quartiers_disponibles(zone: str) -> dict[str, str]:
    version = version_active()
    return quartiers.catalogue(zone, version.charger()[0]) if version else {}


def model_name() -> str | None:
    """Nom du modèle qui calcule les prix, ou None s'il n'y en a pas."""
    version = version_active()
    if version:
        return version.nom()
    return type(load_model()).__name__ if MODEL_PATH.exists() else None


def predict_price(listing: dict) -> tuple[float, str]:
    """Renvoie le prix par nuit, en euros, et le nom du modèle qui l'a calculé.

    Le modèle v3 est prioritaire, puis le v2 s'il est absent.
    """
    version = version_active()
    if version:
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
