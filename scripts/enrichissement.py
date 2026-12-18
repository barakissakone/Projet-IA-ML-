import json
import re

import pandas as pd

from backend.features_v3 import calculer
from scripts.pretraitement import DOSSIER
from scripts.variables import CLE, SOURCES, charger

SORTIE = {phase: DOSSIER / f"candidats_{phase}.csv.gz" for phase in ("validation", "final")}
NUMERIQUES = ["latitude", "longitude", "minimum_nights", "number_of_reviews", "review_scores_rating",
              "review_scores_location", "review_scores_cleanliness", "review_scores_value",
              "calculated_host_listings_count", "hosts_time_as_host_years", "availability_365"]
DATES = ["last_scraped", "price_quote_checkin_date"]
TEXTES = ["amenities", "name", "description", "host_is_superhost"]
SURFACE = re.compile(
    r"(\d{2,3})(?:[.,]\d+)?\s?(?:m²|m2\b|sqm\b|sq\.? ?m\b|mètres? carr|metres? carr|square met)", re.I)
CANDIDATS = {
    "eq_vue_ville": r"city skyline view|landmark view",
    "eq_vue_mer": r"(?:ocean|sea|beach|bay) view",
    "eq_balcon": r"patio or balcony",
    "eq_jardin": r"backyard",
    "eq_mobilier_exterieur": r"outdoor (?:furniture|dining)|sun loungers",
    "eq_barbecue": r"bbq grill",
    "eq_baignoire": r"^bathtub",
    "eq_seche_linge": r"^(?:free |paid )?dryer",
    "eq_four": r"\boven\b",
    "eq_expresso": r"nespresso|espresso",
    "eq_clim_centrale": r"central air conditioning",
    "eq_coffre": r"^safe$",
    "eq_gardien": r"building staff",
    "eq_salle_sport": r"\bgym\b|exercise equipment",
    "eq_sauna": r"sauna",
    "eq_borne": r"ev charger",
    "eq_petit_dejeuner": r"^breakfast",
    "eq_menage": r"housekeeping|cleaning available",
    "eq_lit_bebe": r"crib|pack .?n play",
    "eq_chaise_haute": r"high chair",
    "eq_animaux": r"pets allowed",
    "eq_bureau": r"dedicated workspace",
    "eq_arrivee_autonome": r"self check-in",
    "eq_entree_privee": r"private entrance",
    "eq_long_sejour": r"long term stays",
    "eq_dressing": r"walk-in closet",
    "eq_son": r"sound system",
    "eq_piano": r"^piano",
    "eq_verrou_chambre": r"lock on bedroom door",
    "eq_parking_payant": r"paid parking",
    "eq_plain_pied": r"single level home",
}


def extraire(brut: pd.DataFrame) -> pd.DataFrame:
    d = brut[CLE].copy()
    for c in NUMERIQUES:
        d[c] = pd.to_numeric(brut[c], errors="coerce").astype(float)
    d["superhost"] = brut.host_is_superhost.map({"t": 1.0, "f": 0.0}).astype(float)
    surface = pd.to_numeric(brut.name.str.extract(SURFACE, expand=False), errors="coerce").astype(float)
    surface = surface.fillna(
        pd.to_numeric(brut.description.str.extract(SURFACE, expand=False), errors="coerce").astype(float))
    d["surface"] = surface.where(surface.between(9, 400))
    collecte, arrivee = (pd.to_datetime(brut[c], errors="coerce") for c in DATES)
    d["delai"] = (arrivee - collecte).dt.days.clip(lower=0)
    d["mois"] = arrivee.dt.month
    d["jour"] = arrivee.dt.dayofweek
    equipements = brut.amenities.map(lambda v: json.loads(v) if isinstance(v, str) else [])
    d["nb_equipements"] = equipements.map(len)
    lignes = equipements.map("\n".join)
    for nom, motif in CANDIDATS.items():
        d[nom] = lignes.str.contains(motif, flags=re.I | re.M, regex=True).astype(int)
    return d


def charger_candidats(phase: str) -> pd.DataFrame:
    return pd.read_csv(SORTIE[phase], dtype={"id": str}, parse_dates=["date_collecte"])


def main():
    source = next(p for p in SOURCES if p.exists())
    colonnes = CLE + ["price"] + NUMERIQUES + DATES + TEXTES
    morceaux = [extraire(m[m.price.notna()].copy())
                for m in pd.read_csv(source, usecols=colonnes, dtype="string", chunksize=20_000)
                if m.price.notna().any()]
    ajouts = pd.concat(morceaux, ignore_index=True).drop_duplicates(CLE)
    ajouts["date_collecte"] = pd.to_datetime(ajouts.date_collecte)
    ajouts["id"] = ajouts.id.astype(str)
    for phase, sortie in SORTIE.items():
        table = charger(phase)
        table = table[table.partition != "suivi"].merge(ajouts, on=CLE, how="left", validate="one_to_one")
        table = calculer(table)
        table.to_csv(sortie, index=False)
        print(phase, table.shape, table.partition.value_counts().to_dict(), flush=True)


if __name__ == "__main__":
    main()
