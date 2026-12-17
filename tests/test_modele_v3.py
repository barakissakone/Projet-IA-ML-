"""Contrôles du modèle v3 : celui que l'application utilise."""

import json

import numpy as np
import pandas as pd
import pytest
from fastapi.testclient import TestClient

from backend import adresses, comparables, model_v3
from backend.features_v3 import COLONNES_V3, calculer, listing_to_row_v3
from backend.geographie import distance_km
from backend.main import app
from backend.preparation_v3 import PreparationV3
from scripts.modele_final_v3 import choisir, validation

client = TestClient(app)
FICHE = json.loads((model_v3.DOSSIER / "fiche.json").read_text(encoding="utf-8"))
LOGEMENT = {"zone": "pays-basque", "property_type": "rental unit", "room_type": "Entire home/apt",
            "accommodates": 2, "bedrooms": 1, "beds": 1, "bathrooms": 1, "amenities": ["Wifi", "Kitchen"],
            "quartier": "Biarritz"}


def estimer(**changements):
    return client.post("/api/predict", json=LOGEMENT | changements)


@pytest.mark.parametrize("controle", FICHE["controles"])
def test_memes_prix_sur_chaque_machine(controle):
    """Si ce test échoue, le modèle est mal relu : vérifier les versions de requirements.txt."""
    reponse = client.post("/api/predict", json=controle["logement"])
    assert reponse.status_code == 200
    assert reponse.json()["price"] == pytest.approx(controle["prix"], abs=0.02)


def test_modele_servi_est_le_modele_retenu():
    """Même nom dans la sélection de juin, le rapport affiché, le modèle chargé et la prédiction."""
    rapport = client.get("/api/models").json()
    assert rapport["selected"] == rapport["served"] == estimer().json()["model"] == choisir()
    assert rapport["validation"] == validation()


def test_colonnes_identiques_entrainement_et_api():
    assert list(listing_to_row_v3(LOGEMENT, FICHE["centres"])) == COLONNES_V3 == FICHE["preparation"]["colonnes"]


def test_aucune_variable_interdite():
    """Ni prix déguisé, ni avis, ni information inconnue pour un nouveau logement."""
    interdites = {"price_quote_total_price", "price_quote_price_per_night", "estimated_revenue_l365d",
                  "estimated_occupancy_l365d", "number_of_reviews", "review_scores_rating", "mois", "delai"}
    assert not interdites & set(COLONNES_V3)


def test_variables_calculees_comme_a_l_entrainement():
    """Le formulaire et l'entraînement doivent donner les mêmes valeurs pour une même date."""
    df = pd.DataFrame({"zone": ["pays-basque", "pays-basque", "paris"], "latitude": 43.48, "longitude": -1.55,
                       "accommodates": 2, "bedrooms": 1, "beds": 1, "bathrooms": 1.0, "nuits": 2,
                       "mois": [7, 5, 7], "jour": 0})
    lignes = [listing_to_row_v3(LOGEMENT | {"zone": z, "checkin": f"2027-0{m}-10", "checkout": f"2027-0{m}-12"},
                                FICHE["centres"]) for z, m in zip(df.zone, df.mois)]
    assert calculer(df).ete_basque.tolist() == [ligne["ete_basque"] for ligne in lignes] == [1, 0, 0]


def test_saison_seulement_au_pays_basque():
    mai = dict(checkin="2027-05-10", checkout="2027-05-17")
    juillet = dict(checkin="2027-07-10", checkout="2027-07-17")
    assert estimer(**juillet).json()["price"] > estimer(**mai).json()["price"]
    paris = dict(zone="paris", quartier=None)
    assert estimer(**paris, **juillet).json()["price"] == estimer(**paris, **mai).json()["price"]


def test_surface_et_position_facultatives():
    assert estimer(quartier=None).status_code == 200
    precise = estimer(latitude=43.4832, longitude=-1.5586, surface=45)
    assert precise.status_code == 200
    assert precise.json()["price"] != estimer().json()["price"]


@pytest.mark.parametrize("erreur", [
    {"surface": 5}, {"surface": 900}, {"latitude": 43.48}, {"latitude": 48.85, "longitude": 2.35}])
def test_informations_incoherentes_refusees(erreur):
    assert estimer(**erreur).status_code == 422


def test_cas_rare_signale():
    """Aucune villa de cinq chambres pour dix personnes à Lyon : pas de prix médian inventé."""
    rare = estimer(zone="lyon", quartier=None, property_type="villa", accommodates=10, bedrooms=5, beds=6).json()
    assert rare["context"]["coverage"] == "faible"
    assert "median_price" not in rare["context"]
    courant = estimer(zone="paris", quartier="Popincourt").json()
    assert courant["context"]["coverage"] == "bonne"
    assert courant["context"]["median_price"] > 0


def test_comparables_ne_changent_pas_le_prix(monkeypatch):
    avant = estimer().json()["price"]
    monkeypatch.setattr(comparables, "annonces", lambda: pd.DataFrame(
        {c: pd.Series(dtype=float) for c in comparables.COLONNES}))
    assert estimer().json()["price"] == avant


def test_distance():
    """Tour Eiffel - Louvre : environ 3 km à vol d'oiseau."""
    assert distance_km(48.858296, 2.294479, 48.861111, 2.335833) == pytest.approx(3.04, abs=0.05)


def test_voisinage_calcule_sans_le_prix_de_l_annonce():
    rng = np.random.default_rng(0)
    df = pd.DataFrame({"zone": "paris", "room_type": "Entire home/apt", "accommodates": 2,
                       "latitude": 48.85 + rng.random(200) / 100, "longitude": 2.35 + rng.random(200) / 100})
    prix = pd.Series(rng.uniform(50, 150, 200))
    modifie = prix.copy()
    modifie[0] = 100_000
    avant, apres = (PreparationV3(["voisinage"]).fit_transform(df, p) for p in (prix, modifie))
    plis = np.random.default_rng(42).integers(0, 5, 200)
    assert avant.voisinage[0] == apres.voisinage[0]
    assert (avant.voisinage[plis == plis[0]] == apres.voisinage[plis == plis[0]]).all()


def test_adresse(monkeypatch):
    """Service simulé : une réponse normale, puis une panne."""
    monkeypatch.setattr(adresses, "interroger", lambda texte, zone: [
        {"label": "Rue Mercière 69002 Lyon", "latitude": 45.76, "longitude": 4.83}])
    assert len(client.get("/api/addresses", params={"zone": "lyon", "q": "mercière"}).json()) == 1

    def panne(texte, zone):
        raise adresses.ServiceIndisponible
    monkeypatch.setattr(adresses, "interroger", panne)
    assert client.get("/api/addresses", params={"zone": "lyon", "q": "mercière"}).status_code == 503


def test_quartiers_du_marche():
    quartiers = client.get("/api/market", params={"zone": "paris"}).json()["by_neighbourhood"]
    assert 0 < len(quartiers) <= 8 and all(q["listings"] >= 30 for q in quartiers)
    assert client.get("/api/market").json()["by_neighbourhood"] == []
