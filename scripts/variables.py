import re

import pandas as pd

from backend.features_v2 import EXTRA_AMENITY_COLUMNS, NUITS_PAR_DEFAUT
from scripts.pretraitement import COLONNES, DOSSIER, FIN, TEST, VALIDATION, nettoyer

SOURCES = [dossier / nom for dossier in (DOSSIER, DOSSIER.parent)
           for nom in ("listings_fusion.csv.gz", "listings_fusion.csv")]
DATES = ["price_quote_checkin_date", "price_quote_checkout_date"]
MOTIFS = dict(zip(EXTRA_AMENITY_COLUMNS, [
    r"dishwasher", r"hot tub|jacuzzi", r"beach access|beachfront|waterfront", r"fireplace"]))
CLE = ["id", "date_collecte"]
TABLES = {"validation": DOSSIER / "modelisation_validation.csv.gz",
          "final": DOSSIER / "modelisation_finale.csv.gz"}


def lire_source() -> pd.DataFrame:
    source = next((p for p in SOURCES if p.exists()), None)
    if source is None:
        raise FileNotFoundError("listings_fusion introuvable : lancer scripts/collecte.py puis scripts/fusion.py")
    utiles = COLONNES + ["neighbourhood_cleansed"] + DATES
    morceaux = []
    for morceau in pd.read_csv(source, usecols=utiles, dtype="string", chunksize=40_000):
        morceau.loc[morceau.price.isna(), "amenities"] = pd.NA
        morceaux.append(morceau)
    return pd.concat(morceaux, ignore_index=True)


def enrichir(propre: pd.DataFrame, brut: pd.DataFrame) -> pd.DataFrame:
    ajouts = brut.loc[brut.price.notna(), CLE + ["neighbourhood_cleansed", "amenities"] + DATES].copy()
    ajouts["date_collecte"] = pd.to_datetime(ajouts.date_collecte)
    ajouts = ajouts.rename(columns={"neighbourhood_cleansed": "quartier"})
    arrivee, depart = (pd.to_datetime(ajouts[c], errors="coerce") for c in DATES)
    ajouts["nuits"] = (depart - arrivee).dt.days
    for nom, motif in MOTIFS.items():
        ajouts[nom] = ajouts.amenities.str.contains(motif, flags=re.I, regex=True).fillna(False).astype(int)
    ajouts = ajouts.drop(columns=["amenities", *DATES])
    table = propre.merge(ajouts.drop_duplicates(CLE), on=CLE, how="left", validate="one_to_one")
    table["nuits"] = table.nuits.where(table.nuits > 0).fillna(NUITS_PAR_DEFAUT).astype(int)
    return table


def controler(table: pd.DataFrame) -> None:
    train, test = (table[table.partition == p] for p in ("train", "test"))
    if train.empty or test.empty:
        raise ValueError("Il faut un apprentissage et un test non vides")
    if set(train.id) & set(test.id) or train.id.duplicated().any() or test.id.duplicated().any():
        raise ValueError("Une annonce apparaît plusieurs fois")
    if train.date_collecte.max() >= test.date_collecte.min():
        raise ValueError("Le test doit être postérieur à l'entraînement")


def charger(phase: str) -> pd.DataFrame:
    return pd.read_csv(TABLES[phase], dtype={"id": str}, parse_dates=["date_collecte"])


def main():
    brut = lire_source()
    for phase, debut, fin in [("validation", VALIDATION, TEST), ("final", TEST, FIN)]:
        lignes = brut[brut.date_collecte < fin]
        propre, _ = nettoyer(lignes[COLONNES], debut_test=debut, fin=fin)
        table = enrichir(propre, lignes)
        controler(table)
        table.to_csv(TABLES[phase], index=False)
        print(phase, table.partition.value_counts().to_dict(), flush=True)


if __name__ == "__main__":
    main()
