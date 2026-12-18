"""Format des échanges entre le site et l'API.

Les valeurs autorisées sont les mêmes que dans frontend/src/listing.ts.
"""

from datetime import date
from typing import Literal

from pydantic import BaseModel, Field, model_validator

from backend.geographie import dans_la_zone

Amenity = Literal[
    "Wifi", "Kitchen", "Washer", "TV", "Air conditioning", "Elevator", "Free parking", "Pool"
]
# Ajoutés pour le modèle v2. Séparés des précédents, dont dépend scripts/pretraitement.py.
ExtraAmenity = Literal["Dishwasher", "Hot tub", "Beach access", "Indoor fireplace"]

Zone = Literal["paris", "lyon", "pays-basque", "bordeaux"]
PropertyType = Literal["rental unit", "home", "villa", "loft", "hotel"]
RoomType = Literal["Entire home/apt", "Private room", "Shared room", "Hotel room"]

# Au-delà, l'entraînement contient trop peu de séjours pour donner un prix fiable.
NUITS_MAX = 30


class Listing(BaseModel):
    """Logement décrit par le visiteur. FastAPI refuse (422) tout ce qui sort de ce cadre."""

    zone: Zone
    property_type: PropertyType
    room_type: RoomType
    accommodates: int = Field(ge=1, le=16)
    bedrooms: int = Field(ge=0, le=10)
    beds: int = Field(ge=1, le=16)
    bathrooms: float = Field(ge=0, le=8, multiple_of=0.5)
    amenities: list[Amenity | ExtraAmenity] = []
    # Facultatif : sans quartier, l'estimation se fait au niveau moyen de la zone.
    quartier: str | None = Field(default=None, max_length=100)
    # Facultatives : sans dates, l'estimation vaut pour un séjour de 2 nuits.
    checkin: date | None = None
    checkout: date | None = None
    # Facultatives elles aussi : beaucoup d'annonces ne donnent pas leur surface.
    surface: float | None = Field(default=None, ge=9, le=400)
    latitude: float | None = None
    longitude: float | None = None

    @model_validator(mode="after")
    def check_dates(self):
        if (self.checkin is None) != (self.checkout is None):
            raise ValueError("Indiquer l'arrivée et le départ, ou aucune des deux dates.")
        if self.checkin and not 1 <= (self.checkout - self.checkin).days <= NUITS_MAX:
            raise ValueError(f"Le séjour doit durer de 1 à {NUITS_MAX} nuits.")
        return self

    @model_validator(mode="after")
    def check_position(self):
        if (self.latitude is None) != (self.longitude is None):
            raise ValueError("La latitude et la longitude vont ensemble.")
        if self.latitude is not None and not dans_la_zone(self.zone, self.latitude, self.longitude):
            raise ValueError("Cette adresse est hors de la destination choisie.")
        return self


class Context(BaseModel):
    """Repères réels affichés à côté de l'estimation. Ils ne changent pas le prix calculé."""

    count: int
    median_price: float | None = None
    # Vrai si ces annonces sont à moins de 1,5 km, faux si elles couvrent toute la destination.
    nearby: bool
    coverage: Literal["bonne", "moyenne", "faible"]
    # Écart relatif médian constaté en validation pour ce niveau de couverture.
    typical_error: float


class Estimate(BaseModel):
    """Prix estimé par nuit, en euros, et nom du modèle qui l'a calculé."""

    price: float
    model: str
    quartier_utilise: bool | None = None
    # Absent si les annonces comparables sont indisponibles. Zéro annonce trouvée donne count = 0.
    context: Context | None = None


class Address(BaseModel):
    label: str
    latitude: float
    longitude: float
