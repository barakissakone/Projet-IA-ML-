"""Transforme un logement en ligne de tableau pour le modèle.

L'entraînement doit utiliser cette même fonction : le modèle reçoit ainsi
exactement les mêmes colonnes pendant l'apprentissage et dans l'application.
"""

from typing import get_args

from backend.schemas import Amenity

BASE_COLUMNS = [
    "zone", "property_type", "room_type", "accommodates", "bedrooms", "beds", "bathrooms",
]
AMENITY_COLUMNS = list(get_args(Amenity))
FEATURE_COLUMNS = BASE_COLUMNS + AMENITY_COLUMNS


def listing_to_row(listing: dict) -> dict:
    """Garde les colonnes de base et crée une colonne 0/1 par équipement."""
    row = {column: listing[column] for column in BASE_COLUMNS}
    for amenity in AMENITY_COLUMNS:
        row[amenity] = int(amenity in listing["amenities"])
    return row
