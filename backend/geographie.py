"""Distances, en kilomètres, entre un logement et les lieux de référence."""

import json
from functools import lru_cache
from pathlib import Path

import numpy as np
import pandas as pd

LIEUX = Path(__file__).resolve().parent / "reference/lieux.json"
RAYON_TERRE = 6371.0


@lru_cache(maxsize=1)
def lieux() -> dict:
    return json.loads(LIEUX.read_text(encoding="utf-8"))


def distance_km(lat, lon, lat2, lon2):
    """Distance à vol d'oiseau (formule de haversine)."""
    lat, lon, lat2, lon2 = (np.radians(np.asarray(v, dtype=float)) for v in (lat, lon, lat2, lon2))
    a = np.sin((lat2 - lat) / 2) ** 2 + np.cos(lat) * np.cos(lat2) * np.sin((lon2 - lon) / 2) ** 2
    return 2 * RAYON_TERRE * np.arcsin(np.sqrt(a))


def distances(df: pd.DataFrame) -> pd.DataFrame:
    """Distance au centre, au lieu touristique et à la plage les plus proches.

    La distance à la plage n'a de sens qu'au Pays Basque : elle reste vide ailleurs.
    """
    sortie = pd.DataFrame(np.nan, index=df.index, columns=["dist_centre", "dist_lieu", "dist_plage"])
    for colonne, famille in zip(sortie, ("centres", "touristiques", "plages")):
        for zone, points in lieux()[famille].items():
            ici = (df["zone"] == zone).to_numpy()
            if ici.any():
                lat, lon = df.loc[ici, "latitude"], df.loc[ici, "longitude"]
                sortie.loc[ici, colonne] = np.min(
                    [distance_km(lat, lon, p["lat"], p["lon"]) for p in points], axis=0)
    return sortie


def dans_la_zone(zone: str, lat: float, lon: float) -> bool:
    """Vrai si le point est dans le territoire couvert par les annonces de la destination."""
    sud, nord, ouest, est = lieux()["limites"][zone]
    return sud <= lat <= nord and ouest <= lon <= est
