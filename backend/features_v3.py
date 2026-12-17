"""Variables du modèle v3, communes à l'entraînement et à l'API."""

from datetime import date

import numpy as np
import pandas as pd

from backend.features_v2 import FEATURE_COLUMNS_V2, listing_to_row_v2
from backend.geographie import distances

# Choisies par scripts/selection.py sur les données de mars et de juin.
COLONNES_V3 = FEATURE_COLUMNS_V2 + ["latitude", "longitude", "surface", "ete_basque"]
RATIOS = ["voyageurs_par_chambre", "lits_par_voyageur", "bains_par_voyageur"]


def ete_basque(zone, mois):
    """Juillet et août au Pays Basque : la seule saison confirmée par les données."""
    return (zone == "pays-basque") & ((mois == 7) | (mois == 8))


def part_week_end(jour: pd.Series, nuits: pd.Series) -> np.ndarray:
    """Part des nuits de vendredi et de samedi dans le séjour (lundi = 0)."""
    total = sum((((jour + k) % 7).isin([4, 5]) & (k < nuits)).astype(float) for k in range(7))
    return np.where(nuits >= 7, 2 / 7, total / nuits.clip(upper=7))


def calculer(df: pd.DataFrame) -> pd.DataFrame:
    """Ajoute les distances, les ratios et les variables tirées de la date d'arrivée.

    Seules certaines sont retenues dans COLONNES_V3 ; les autres servent à la sélection.
    """
    df = pd.concat([df, distances(df)], axis=1)
    df["voyageurs_par_chambre"] = df.accommodates / df.bedrooms.clip(lower=1)
    df["lits_par_voyageur"] = df.beds / df.accommodates
    df["bains_par_voyageur"] = df.bathrooms / df.accommodates
    df["ete_basque"] = ete_basque(df.zone, df.mois).astype(int)
    df["week_end"] = part_week_end(df.jour, df.nuits)
    return df


def lire_date(valeur) -> date | None:
    return date.fromisoformat(valeur) if isinstance(valeur, str) else valeur


def listing_to_row_v3(listing: dict, centres: dict) -> dict:
    """Transforme un logement décrit dans le formulaire en ligne pour le modèle.

    Sans adresse, on utilise le centre du quartier ; sans quartier, la position reste vide.
    """
    listing = listing | {c: lire_date(listing.get(c)) for c in ("checkin", "checkout")}
    row = listing_to_row_v2(listing)
    position = listing.get("latitude"), listing.get("longitude")
    if None in position:
        position = centres.get(f"{listing['zone']}|{listing.get('quartier')}", (np.nan, np.nan))
    row["latitude"], row["longitude"] = position
    surface = listing.get("surface")
    row["surface"] = np.nan if surface is None else float(surface)
    arrivee = listing["checkin"]
    row["ete_basque"] = int(ete_basque(listing["zone"], arrivee.month if arrivee else None))
    return row
