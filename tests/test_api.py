"""Tests de l'API. Les modèles utilisés ici sont factices et ne servent qu'à vérifier le code."""

import joblib
import pytest
from fastapi.testclient import TestClient
from sklearn.dummy import DummyRegressor

from backend import model, model_v2, model_v3
from backend.features import AMENITY_COLUMNS, FEATURE_COLUMNS, listing_to_row
from backend.main import app

client = TestClient(app)

LISTING = {
    "zone": "lyon",
    "property_type": "villa",
    "room_type": "Entire home/apt",
    "accommodates": 4,
    "bedrooms": 2,
    "beds": 2,
    "bathrooms": 1.5,
    "amenities": ["Wifi", "Pool"],
}


@pytest.fixture(autouse=True)
def model_path(tmp_path, monkeypatch):
    """Chaque test part sans modèle, dans un dossier temporaire."""
    path = tmp_path / "price_model.joblib"
    monkeypatch.setattr(model, "MODEL_PATH", path)
    monkeypatch.setattr(model_v2, "DOSSIER", tmp_path / "v2")
    monkeypatch.setattr(model_v3, "DOSSIER", tmp_path / "v3")
    model.load_model.cache_clear()
    yield path
    model.load_model.cache_clear()


def save_constant_model(path, price):
    joblib.dump(DummyRegressor(strategy="constant", constant=price).fit([[0]], [price]), path)


def test_without_model_no_price_is_invented():
    assert client.get("/api/health").json() == {"status": "ok", "model_available": False}
    assert client.post("/api/predict", json=LISTING).status_code == 503


def test_model_is_used_as_soon_as_it_is_added(model_path):
    assert client.post("/api/predict", json=LISTING).status_code == 503
    save_constant_model(model_path, 87.456)
    response = client.post("/api/predict", json=LISTING)
    assert response.status_code == 200
    assert response.json() == {"price": 87.46, "model": "DummyRegressor"}


def test_negative_price_is_refused(model_path):
    save_constant_model(model_path, -12.0)
    assert client.post("/api/predict", json=LISTING).status_code == 500


@pytest.mark.parametrize(
    "change",
    [{"zone": "marseille"}, {"accommodates": 0}, {"bathrooms": 1.3}, {"amenities": ["Sauna"]}, {"beds": None}],
)
def test_invalid_listing_is_refused(change):
    assert client.post("/api/predict", json=LISTING | change).status_code == 422


def test_amenities_become_columns():
    row = listing_to_row(LISTING)
    assert list(row) == FEATURE_COLUMNS
    assert [name for name in AMENITY_COLUMNS if row[name] == 1] == ["Wifi", "Pool"]


def test_modele_illisible(model_path):
    model_path.write_bytes(b"illisible")
    with TestClient(app) as service:
        assert not service.get("/api/health").json()["model_available"]
        assert service.post("/api/predict", json=LISTING).status_code == 503
        assert service.get("/api/models").json()["served"] is None
        save_constant_model(model_path, 82)
        assert service.get("/api/health").json()["model_available"]
