import pandas as pd
import pytest
from fastapi.testclient import TestClient

from backend.features import FEATURE_COLUMNS
from backend.main import app
from backend.model import load_model
from scripts.entrainement import RAPPORT, selection, separer


def test_rejet_des_fuites():
    d = pd.DataFrame(dict(partition=["train", "test"], id=["1", "1"],
                          date_collecte=["2026-03-01", "2026-06-01"]))
    with pytest.raises(ValueError, match="identifiants"):
        separer(d)
    d.loc[1, "id"] = "2"
    d.loc[1, "date_collecte"] = "2026-02-01"
    with pytest.raises(ValueError, match="temporel"):
        separer(d)


def test_selection_ignore_test_et_prix_invalides():
    resultats = pd.DataFrame(dict(phase=["test", "validation", "validation"],
                                  zone=["Ensemble"] * 3, modele=["A", "B", "C"],
                                  MAE=[0, 1, 2], non_positifs=[0, 1, 0]))
    assert selection(resultats) == "C"


def test_modele_livre():
    scores = pd.read_csv(RAPPORT / "scores.csv")
    assert selection(scores) == (RAPPORT / "modele.txt").read_text(encoding="utf-8").strip()
    assert list(load_model().feature_names_in_) == FEATURE_COLUMNS
    client = TestClient(app)
    assert client.get("/api/health").json()["model_available"]
    for zone in ["paris", "lyon", "pays-basque", "bordeaux"]:
        r = client.post("/api/predict", json=dict(
            zone=zone, property_type="rental unit", room_type="Entire home/apt",
            accommodates=2, bedrooms=1, beds=1, bathrooms=1, amenities=["Wifi", "Kitchen"]))
        assert r.status_code == 200 and r.json()["price"] > 0
