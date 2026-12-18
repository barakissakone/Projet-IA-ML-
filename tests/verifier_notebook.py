"""Exécute le notebook hors ligne sur des annonces synthétiques, sans toucher aux données locales."""

import json
import os
from pathlib import Path
from tempfile import TemporaryDirectory

import nbformat
import pandas as pd
from nbclient import NotebookClient

RACINE = Path(__file__).resolve().parents[1]
NOTEBOOK = RACINE / "notebooks/Projet_Air_Airbnb_Groupe12.ipynb"


def echantillon():
    lignes = []
    for ville, secteur in [("bordeaux", "Bordeaux Sud"), ("lyon", "2e Arrondissement"),
                           ("paris", "Passy"), ("pays-basque", "Biarritz")]:
        for vague, jour in enumerate(["2025-12-10", "2026-03-10", "2026-06-10", "2026-09-10"]):
            for i in range(60):
                ident = f"{ville}-{i}" if i < 10 else f"{ville}-{vague}-{i}"
                date = pd.Timestamp(jour)
                lignes.append(dict(
                    ville=ville, id=ident, date_collecte=jour, neighbourhood_cleansed=secteur,
                    price=f"${75 + i * 2 + vague}" if vague else None,
                    property_type="Entire rental unit", room_type="Entire home/apt",
                    latitude=45.0, longitude=1.0, accommodates=1 + i % 6, bedrooms=1 + i % 3,
                    beds=None if i == 2 else 1 + i % 4, bathrooms=None if i == 3 else 1 + i % 2,
                    bathrooms_text="Shared half-bath", amenities=json.dumps(["Wifi", "TV, HD", "Kitchen"]),
                    minimum_nights=1 + i % 3, maximum_nights=30, number_of_reviews=i,
                    reviews_per_month=i / 10, review_scores_rating=4.5, review_scores_cleanliness=4.5,
                    review_scores_location=4.5, review_scores_value=4.5, host_is_superhost="f",
                    instant_bookable=None, price_quote_checkin_date=(date + pd.Timedelta(days=1)).date(),
                    price_quote_checkout_date=(date + pd.Timedelta(days=3)).date()))
    return pd.DataFrame(lignes)


if __name__ == "__main__":
    with TemporaryDirectory() as dossier:
        source = Path(dossier) / "exemple.csv.gz"
        echantillon().to_csv(source, index=False)
        os.environ["AIRBNB_NOTEBOOK_CSV"] = str(source)
        doc = nbformat.read(NOTEBOOK, as_version=4)
        nbformat.validate(doc)
        doc.cells.append(nbformat.v4.new_code_cell("""
assert df_clean.nb_amenities.eq(3).all()
assert (df_clean.bathrooms == 0.5).any()
assert len(test) == 200 and len(validation.query("partition == 'test'")) == 200
"""))
        NotebookClient(doc, timeout=180, kernel_name="python3").execute(cwd=str(NOTEBOOK.parent))
        print("Notebook exécuté avec succès sur les données synthétiques.")
