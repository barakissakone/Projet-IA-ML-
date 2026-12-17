"""Annonces réelles comparables à un logement.

Elles donnent un contexte au visiteur. Elles n'entrent jamais dans le calcul du prix.
"""

from functools import lru_cache
from pathlib import Path
from zipfile import BadZipFile

import numpy as np
import pandas as pd

from backend.geographie import distance_km

FICHIER = Path(__file__).resolve().parent.parent / "models/v3/annonces.npz"
COLONNES = ["zone", "property_type", "room_type", "accommodates", "bedrooms", "nuits",
            "latitude", "longitude", "price"]
RAYON_KM = 1.5
MINIMUM = 10
# En dessous de ces nombres d'annonces, l'erreur du modèle augmente nettement.
BIEN_COUVERT, PEU_COUVERT = 100, 10


class ComparablesIndisponibles(Exception):
    """Le fichier est absent ou illisible : à ne pas confondre avec zéro annonce trouvée."""


@lru_cache(maxsize=1)
def annonces() -> pd.DataFrame:
    """Lit le fichier une seule fois. Un échec n'est pas mémorisé : le fichier peut revenir."""
    try:
        with np.load(FICHIER) as contenu:
            return pd.DataFrame({c: contenu[c] for c in COLONNES})
    except (OSError, EOFError, ValueError, KeyError, BadZipFile) as erreur:
        raise ComparablesIndisponibles(f"{FICHIER.name} : {erreur}") from erreur


def tranche(nuits):
    """Un prix de longue durée, très remisé, ne se compare pas à celui d'un week-end."""
    return np.digitize(nuits, [8, 28])


def semblables(table: pd.DataFrame, logement: dict) -> pd.DataFrame:
    """Même destination, même bien, même espace loué, mêmes capacité et nombre de chambres."""
    return table[(table.zone == logement["zone"])
                 & (table.property_type == logement["property_type"])
                 & (table.room_type == logement["room_type"])
                 & (table.bedrooms == logement["bedrooms"])
                 & (table.accommodates == logement["accommodates"])
                 & (tranche(table.nuits) == tranche(logement["nuits"]))]


def niveau(nombre: int) -> str:
    return "bonne" if nombre >= BIEN_COUVERT else "moyenne" if nombre >= PEU_COUVERT else "faible"


def decrire(logement: dict) -> dict:
    """Nombre d'annonces comparables, prix médian réel et niveau de couverture."""
    trouvees = semblables(annonces(), logement)
    proches = trouvees.iloc[:0]
    if logement.get("latitude") is not None and len(trouvees):
        km = distance_km(trouvees.latitude, trouvees.longitude, logement["latitude"], logement["longitude"])
        proches = trouvees[km <= RAYON_KM]
    nearby = len(proches) >= MINIMUM
    retenues = proches if nearby else trouvees
    return {
        "count": len(retenues),
        "median_price": round(float(retenues.price.median()), 2) if len(retenues) >= MINIMUM else None,
        "nearby": nearby,
        "coverage": niveau(len(trouvees)),
    }
