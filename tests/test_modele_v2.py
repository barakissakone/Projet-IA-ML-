"""Contrôles du modèle v2, conservé en secours, et des routes de résultats."""

import json

import numpy as np
import pandas as pd
import pytest
from fastapi.testclient import TestClient

from backend import model_v2, model_v3
from backend.features_v2 import FEATURE_COLUMNS_V2, listing_to_row_v2
from backend.main import app
from backend.preparation import Preparation
from scripts.variables import controler

client = TestClient(app)
FICHE = json.loads((model_v2.DOSSIER / "fiche.json").read_text(encoding="utf-8"))


@pytest.fixture(autouse=True)
def sans_v3(tmp_path, monkeypatch):
    """Sans le modèle v3, l'API doit revenir au v2."""
    monkeypatch.setattr(model_v3, "DOSSIER", tmp_path / "v3")


@pytest.mark.parametrize("controle", FICHE["controles"])
def test_memes_prix_sur_chaque_machine(controle):
    """Si ce test échoue, le modèle est mal relu : vérifier les versions de requirements.txt."""
    reponse = client.post("/api/predict", json=controle["logement"])
    assert reponse.status_code == 200
    assert reponse.json()["price"] == pytest.approx(controle["prix"], abs=0.02)


def test_colonnes_identiques_entrainement_et_api():
    assert list(listing_to_row_v2(FICHE["controles"][0]["logement"])) == FEATURE_COLUMNS_V2
    assert set(FICHE["preparation"]["colonnes"]) == set(FEATURE_COLUMNS_V2)


def test_quartier_inconnu_equivaut_au_niveau_de_la_zone():
    logement = {**FICHE["controles"][0]["logement"], "quartier": None}
    inconnu = client.post("/api/predict", json={**logement, "quartier": "Nulle part"}).json()
    assert inconnu == client.post("/api/predict", json=logement).json()


def test_dates_du_sejour():
    """Les dates ne changent le prix que par la durée ; sans elles, l'API retient 2 nuits."""
    logement = FICHE["controles"][0]["logement"]

    def prix(arrivee, depart):
        dates = {"checkin": arrivee, "checkout": depart}
        return client.post("/api/predict", json=logement | dates).json()["price"]

    sans_dates = client.post("/api/predict", json=logement).json()["price"]
    assert prix("2027-05-01", "2027-05-03") == prix("2027-08-10", "2027-08-12") == sans_dates
    assert prix("2027-05-01", "2027-05-31") != sans_dates


@pytest.mark.parametrize("dates", [
    {"checkin": "2027-05-01"},
    {"checkin": "2027-05-03", "checkout": "2027-05-03"},
    {"checkin": "2027-05-03", "checkout": "2027-05-01"},
    {"checkin": "2027-05-01", "checkout": "2027-06-01"},
])
def test_dates_incoherentes_refusees(dates):
    assert client.post("/api/predict", json=FICHE["controles"][0]["logement"] | dates).status_code == 422


def test_quartier_calcule_sans_le_prix_de_l_annonce():
    """Changer le prix d'une annonce ne doit pas changer son propre niveau de quartier."""
    df = pd.DataFrame({"zone": "paris", "quartier": ["A", "B"] * 50, "accommodates": 2})
    prix = pd.Series(np.linspace(50, 150, 100))
    modifie = prix.copy()
    modifie[0] = 100_000
    avant = Preparation(["quartier"]).fit_transform(df, prix)
    apres = Preparation(["quartier"]).fit_transform(df, modifie)
    assert avant.quartier[0] == apres.quartier[0]


def test_annonce_partagee_refusee():
    table = pd.DataFrame({"id": ["1", "1"], "partition": ["train", "test"],
                          "date_collecte": pd.to_datetime(["2026-03-01", "2026-09-01"])})
    with pytest.raises(ValueError):
        controler(table)


def test_routes_de_resultats():
    marche = client.get("/api/market", params={"zone": "lyon"}).json()
    assert marche["price_q1"] <= marche["median_price"] <= marche["price_q3"]
    assert sum(t["count"] for t in marche["distribution"]) == marche["listings"]
    assert len(marche["by_zone"]) == 4
    rapport = client.get("/api/models", params={"zone": "paris"}).json()
    assert rapport["selected"] in [m["name"] for m in rapport["models"]]
    assert client.get("/api/market", params={"zone": "marseille"}).status_code == 422


def test_nom_lu_dans_la_fiche(monkeypatch):
    """Le nom suit le modèle chargé : il n'est écrit en dur ni dans l'API ni dans le site."""
    fiche, preparation, algo = model_v2.charger()
    monkeypatch.setattr(model_v2, "charger", lambda: (fiche | {"nom": "Autre"}, preparation, algo))
    assert client.post("/api/predict", json=FICHE["controles"][0]["logement"]).json()["model"] == "Autre"
    assert client.get("/api/models").json()["served"] == "Autre"
