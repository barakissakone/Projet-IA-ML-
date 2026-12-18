"""Depuis la racine du dépôt, exécuter python -m scripts.pretraitement."""
import json
import re
from pathlib import Path
from typing import get_args

import numpy as np
import pandas as pd

from backend.features import FEATURE_COLUMNS, listing_to_row
from backend.schemas import Listing

DOSSIER = Path(__file__).resolve().parents[1] / "data/processed"
DEBUT = "2025-12-01"
VALIDATION = "2026-06-01"
TEST = "2026-09-01"
FIN = "2026-10-01"  # Borne exclusive, même après une nouvelle collecte.
COLONNES = ("ville date_collecte id price property_type room_type accommodates "
            "bedrooms beds bathrooms bathrooms_text amenities").split()
CLE = ["zone", "date_collecte", "id"]
ALIASES = {
    "rental unit": "rental unit", "condo": "rental unit",
    "serviced apartment": "rental unit", "home": "home", "townhouse": "home",
    "vacation home": "home", "villa": "villa", "loft": "loft",
    "hotel": "hotel", "boutique hotel": "hotel", "aparthotel": "hotel",
}
MOTIFS = {
    "Wifi": r"\bwi-?fi\b", "Kitchen": r"^kitchen$",
    "Washer": r"\bwasher\b", "TV": r"\b(?:tv|hdtv)\b",
    "Air conditioning": r"\bair conditioning\b", "Elevator": r"\belevator\b",
    "Free parking": r"\bfree (?:street |on.site )?parking\b",
    "Pool": r"\bpool\b(?! table| cover| fence| toys)",
}
REGLES = {k: re.compile(v, re.I) for k, v in MOTIFS.items()}


def equipements(valeur):
    try:
        items = json.loads(valeur)
    except (ValueError, TypeError):
        return None
    if not isinstance(items, list) or not all(isinstance(s, str) for s in items):
        return None
    texte = "\n".join(items)
    return [nom for nom, motif in REGLES.items()
            if (nom == "Kitchen" and "Kitchen" in items)
            or (nom != "Kitchen" and motif.search(texte))]


def nettoyer(brut, debut_test=TEST, fin=FIN):
    d = brut.rename(columns={"ville": "zone"}).copy()
    bilan = {"lignes_initiales": len(d)}
    d["date_collecte"] = pd.to_datetime(d.date_collecte, errors="raise")
    if d[CLE].isna().any().any():
        raise ValueError("Clé d'observation incomplète")
    if not pd.Timestamp(DEBUT) < pd.Timestamp(debut_test) < pd.Timestamp(fin):
        raise ValueError("Période de test incohérente")
    periode = d.date_collecte.between(DEBUT, fin, inclusive="left")
    bilan["hors_periode"] = int((~periode).sum())
    d = d.loc[periode].drop_duplicates(CLE, keep="first").copy()
    bilan["doublons"] = int(periode.sum()) - len(d)
    apres = d.date_collecte >= pd.Timestamp(debut_test)
    historique = set(d.loc[~apres, "id"])
    d["partition"] = np.where(apres, np.where(d.id.isin(historique), "suivi", "test"), "train")
    prix = d.price.astype("string").str.strip().str.removeprefix("$").str.replace(",", "", regex=False)
    d["price"] = pd.to_numeric(prix, errors="coerce").astype(float)
    ok = np.isfinite(d.price) & (d.price > 0)
    bilan["prix_absent_ou_invalide"] = int((~ok).sum())
    d = d.loc[ok].copy()
    d["property_type"] = (d.property_type.str.lower()
                          .str.replace(r"^(entire |(?:private |shared |hotel )?room in )", "", regex=True)
                          .map(ALIASES))
    for k in ["zone", "room_type"]:
        d[k] = d[k].where(d[k].isin(get_args(Listing.model_fields[k].annotation)))
    n = len(d)
    d = d.dropna(subset=["property_type", "zone", "room_type"]).copy()
    bilan["categories_hors_application"] = n - len(d)
    for k in ["accommodates", "beds", "bedrooms", "bathrooms"]:
        d[k] = pd.to_numeric(d[k], errors="coerce").astype(float)
    texte = d.bathrooms_text.astype("string").str.lower()
    bains = pd.to_numeric(texte.str.extract(r"^(\d+(?:\.\d+)?)", expand=False),
                          errors="coerce").astype(float)
    bains = bains.mask(texte.str.contains("half-bath", na=False), 0.5)
    bilan["bains_recuperes"] = int((d.bathrooms.isna() & bains.notna()).sum())
    d["bathrooms"] = d.bathrooms.fillna(bains)
    d.loc[d.beds == 0, "beds"] = np.nan
    valide = d.accommodates.between(1, 16) & (d.accommodates % 1 == 0)
    for k, minimum, maximum, pas in [("beds", 1, 16, 1), ("bedrooms", 0, 10, 1),
                                     ("bathrooms", 0, 8, 0.5)]:
        valide &= d[k].isna() | (d[k].between(minimum, maximum) & (d[k] % pas == 0))
    bilan["capacites_hors_limites"] = int((~valide).sum())
    d = d.loc[valide].copy()
    d["amenities"] = d.amenities.map(equipements)
    bilan["equipements_illisibles"] = int(d.amenities.isna().sum())
    d = d.dropna(subset=["amenities"]).copy()

    # Une seule observation par annonce dans chaque partition de modélisation.
    d = d.sort_values("date_collecte", kind="stable")
    d.loc[d.duplicated(["partition", "id"], keep="last"), "partition"] = "suivi"
    train = d.partition.eq("train")
    if not train.any():
        raise ValueError("Aucune annonce d'entraînement")
    # Bornes par territoire sur l'apprentissage seul. Aucun écrêtage du test.
    bornes = d.loc[train].groupby("zone").price.quantile([.01, .99], interpolation="nearest").unstack()
    bilan["bornes_euros"] = bornes.round(2).to_dict("index")
    bas, haut = (d.zone.map(bornes[q]) for q in [.01, .99])
    d.loc[train & ~d.price.between(bas, haut), "partition"] = "atypique"
    train = d.partition.eq("train")
    groupes = ["room_type", "accommodates"]
    for k in ["beds", "bedrooms", "bathrooms"]:
        bilan["imputations_" + k] = int(d[k].isna().sum())
        med = d.loc[train].groupby(groupes)[k].median()
        secours = d.loc[train, k].median()
        if pd.isna(secours):
            raise ValueError(f"Médiane introuvable pour {k}")
        valeurs = med.reindex(pd.MultiIndex.from_frame(d[groupes])).to_numpy()
        pas = .5 if k == "bathrooms" else 1
        d[k] = d[k].fillna(pd.Series(valeurs, index=d.index)).fillna(secours)
        d[k] = (d[k] / pas).round() * pas
    for k in ["beds", "bedrooms", "accommodates"]:
        d[k] = d[k].astype(int)
    # Utiliser la même transformation que l'API.
    entrees = d[["zone", "property_type", "room_type", "accommodates",
                 "bedrooms", "beds", "bathrooms", "amenities"]]
    lignes = (listing_to_row(Listing.model_validate(row).model_dump())
              for row in entrees.to_dict("records"))
    x = pd.DataFrame(lignes, index=d.index, columns=FEATURE_COLUMNS)
    sortie = pd.concat([d[["id", "date_collecte", "partition", "price"]], x], axis=1)
    if sortie.isna().any().any() or sortie.duplicated(CLE).any():
        raise ValueError("Échec des contrôles de sortie")
    bilan["partitions"] = sortie.partition.value_counts().to_dict()
    return sortie, bilan


if __name__ == "__main__":
    df = pd.read_csv(DOSSIER / "listings_fusion.csv.gz", usecols=COLONNES, dtype="string")
    propre, rapport = nettoyer(df)
    propre.to_csv(DOSSIER / "listings_nettoyes.csv.gz", index=False)
    texte = json.dumps(rapport, ensure_ascii=False, indent=2)
    (DOSSIER / "bilan_nettoyage.json").write_text(texte, encoding="utf-8")
    print(texte)
