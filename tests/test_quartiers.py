import pytest
from fastapi.testclient import TestClient

from backend import model_v3
from backend.main import app

client = TestClient(app)
BIEN = dict(property_type="rental unit", room_type="Entire home/apt", accommodates=2,
            bedrooms=1, beds=1, bathrooms=1, amenities=["Wifi", "Kitchen"])


@pytest.mark.parametrize("zone,secteur", [
    ("bordeaux", "Bègles"), ("pays-basque", "Guéthary"),
    ("lyon", "2e Arrondissement"), ("paris", "Popincourt")
])
def test_choix_quartier(zone, secteur):
    secteurs = client.get("/api/quartiers", params={"zone": zone}).json()
    assert secteur in secteurs
    assert len(secteurs) == len(set(secteurs))
    assert not any("Ã" in label for label in secteurs)
    annonce = BIEN | {"zone": zone}
    local = client.post("/api/predict", json=annonce | {"quartier": secteur}).json()
    assert local["quartier_utilise"] and local["price"] > 0
    assert local == client.post("/api/predict", json=annonce | {"quartier": secteur.upper()}).json()
    sans = client.post("/api/predict", json=annonce).json()
    assert sans["price"] != local["price"]
    assert not sans["quartier_utilise"]
    for q in ["", "  ", "Centre imaginaire", "Biarritz" if zone != "pays-basque" else "Bordeaux Sud"]:
        assert client.post("/api/predict", json=annonce | {"quartier": q}).json() == sans


def test_catalogue_issu_du_modele():
    assert client.get("/api/quartiers?zone=autre").status_code == 422
    fiche, _, _ = model_v3.charger()
    assert "quartier" in fiche["preparation"]["colonnes"]
    assert sum(len(client.get("/api/quartiers", params={"zone": zone}).json())
               for zone in ["bordeaux", "paris", "lyon", "pays-basque"]) == len(fiche["centres"])
    assert client.get("/api/health").json()["model_available"]


@pytest.mark.parametrize("zone", ["", "bordeaux", "paris", "lyon", "pays-basque"])
def test_mesures_par_secteur(zone):
    rapport = client.get("/api/models", params={"zone": zone} if zone else {}).json()
    geo = rapport["localisation"]
    selection = next(m for m in rapport["models"] if m["name"] == rapport["selected"])
    assert geo["annonces"] == rapport["listings"]
    assert round(geo["mae_coordonnees"], 2) == selection["mae"]
    assert 0 < geo["mae_quartier"] < geo["mae_destination"]
