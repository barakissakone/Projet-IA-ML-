"""Colonnes du modèle v2, communes à l'entraînement et à l'API.

Reprend les 15 colonnes de features.py et ajoute le quartier, la durée du séjour
et quatre équipements.
"""

from typing import get_args

from backend.features import FEATURE_COLUMNS, listing_to_row
from backend.schemas import ExtraAmenity

EXTRA_AMENITY_COLUMNS = list(get_args(ExtraAmenity))
FEATURE_COLUMNS_V2 = FEATURE_COLUMNS + ["quartier", "nuits"] + EXTRA_AMENITY_COLUMNS

# Le prix par nuit dépend de la durée du séjour. Sans dates, on estime pour 2 nuits.
NUITS_PAR_DEFAUT = 2


def nombre_de_nuits(listing: dict) -> int:
    """Durée du séjour, calculée comme à l'entraînement : départ moins arrivée."""
    if listing.get("checkin") and listing.get("checkout"):
        return (listing["checkout"] - listing["checkin"]).days
    return NUITS_PAR_DEFAUT


def listing_to_row_v2(listing: dict) -> dict:
    """Transforme un logement décrit dans le formulaire en ligne pour le modèle."""
    row = listing_to_row(listing)
    row["quartier"] = listing.get("quartier")
    row["nuits"] = nombre_de_nuits(listing)
    for amenity in EXTRA_AMENITY_COLUMNS:
        row[amenity] = int(amenity in listing["amenities"])
    return row
