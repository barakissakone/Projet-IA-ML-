"""Format des échanges entre le site et l'API.

Les valeurs autorisées sont les mêmes que dans frontend/src/listing.ts.
"""

from typing import Literal

from pydantic import BaseModel, Field

Amenity = Literal[
    "Wifi", "Kitchen", "Washer", "TV", "Air conditioning", "Elevator", "Free parking", "Pool"
]


class Listing(BaseModel):
    """Logement décrit par le visiteur. FastAPI refuse (422) tout ce qui sort de ce cadre."""

    zone: Literal["paris", "lyon", "pays-basque", "bordeaux"]
    property_type: Literal["rental unit", "home", "villa", "loft", "hotel"]
    room_type: Literal["Entire home/apt", "Private room", "Shared room", "Hotel room"]
    accommodates: int = Field(ge=1, le=16)
    bedrooms: int = Field(ge=0, le=10)
    beds: int = Field(ge=1, le=16)
    bathrooms: float = Field(ge=0, le=8, multiple_of=0.5)
    amenities: list[Amenity] = []


class Estimate(BaseModel):
    """Prix estimé par nuit, en euros."""

    price: float
