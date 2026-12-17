"""Le prix dépend du modèle seul : ni du CSV, ni du marché, ni des annonces comparables.

Chaque cas démarre l'API dans une copie isolée du backend, dans un autre processus.
"""

import json
import os
import shutil
import subprocess
import sys
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from backend import comparables, model_v2, model_v3
from backend.main import app

RACINE = Path(__file__).resolve().parents[1]
FICHE = json.loads((model_v3.DOSSIER / "fiche.json").read_text(encoding="utf-8"))
LOGEMENTS = [c["logement"] for c in FICHE["controles"]]
PRIX = [round(c["prix"], 2) for c in FICHE["controles"]]
ANNONCES, MARCHE, MODELE = "models/v3/annonces.npz", "backend/resultats", "models/v3/modele.ubj"
PROGRAMME = """
import json, sys
from fastapi.testclient import TestClient
from backend.main import app
client = TestClient(app)
reponses = [client.post("/api/predict", json=l) for l in json.load(sys.stdin)]
print(json.dumps({"marche": client.get("/api/market").status_code,
                  "estimations": [[r.status_code, r.json()] for r in reponses]}))
"""


@pytest.fixture
def copie(tmp_path):
    """Backend et modèle v3, sans le dossier data ni aucun CSV."""
    shutil.copytree(RACINE / "backend", tmp_path / "backend", ignore=shutil.ignore_patterns("__pycache__"))
    shutil.copytree(RACINE / "models/v3", tmp_path / "models/v3")
    assert not list(tmp_path.rglob("*.csv*"))
    return tmp_path


def retirer(copie: Path, *chemins: str) -> None:
    for chemin in chemins:
        cible = copie / chemin
        shutil.rmtree(cible) if cible.is_dir() else cible.unlink()


def lancer(copie: Path) -> dict:
    sortie = subprocess.run([sys.executable, "-W", "ignore", "-c", PROGRAMME], cwd=copie, text=True,
                            input=json.dumps(LOGEMENTS), capture_output=True, timeout=120,
                            env={k: v for k, v in os.environ.items() if k != "PYTHONPATH"})
    assert sortie.returncode == 0, sortie.stderr
    return json.loads(sortie.stdout)


def verifier_prix(resultat: dict) -> list[dict]:
    assert [code for code, _ in resultat["estimations"]] == [200] * len(PRIX)
    corps = [c for _, c in resultat["estimations"]]
    assert [c["price"] for c in corps] == pytest.approx(PRIX, abs=0.02)
    assert {c["model"] for c in corps} == {FICHE["nom"]}
    return corps


def test_prediction_normale():
    client = TestClient(app)
    for logement, prix in zip(LOGEMENTS, PRIX):
        corps = client.post("/api/predict", json=logement).json()
        assert corps["price"] == pytest.approx(prix, abs=0.02)
        assert corps["model"] == FICHE["nom"]
        assert set(corps["context"]) >= {"count", "nearby", "coverage", "typical_error"}


def test_sans_csv(copie):
    assert all("context" in c for c in verifier_prix(lancer(copie)))


def test_sans_statistiques_de_marche(copie):
    retirer(copie, MARCHE)
    resultat = lancer(copie)
    assert resultat["marche"] == 503
    assert all("context" in c for c in verifier_prix(resultat))


def test_sans_annonces_comparables(copie):
    retirer(copie, ANNONCES)
    assert all("context" not in c for c in verifier_prix(lancer(copie)))


def test_sans_rien_d_autre_que_le_modele(copie):
    retirer(copie, ANNONCES, MARCHE)
    verifier_prix(lancer(copie))


def test_modele_absent(copie):
    """Les comparables sont là, mais sans modèle il n'y a pas de prix, et aucun n'est inventé."""
    retirer(copie, MODELE)
    assert (copie / ANNONCES).exists()
    for code, corps in lancer(copie)["estimations"]:
        assert code == 503
        assert "price" not in corps


@pytest.mark.parametrize("contenu", [b"", b"illisible", b"PK\x03\x04tronque"])
def test_annonces_illisibles(contenu, tmp_path, monkeypatch):
    """Un fichier abîmé est traité comme absent, puis relu dès qu'il est réparé."""
    client, bon = TestClient(app), comparables.FICHIER
    abime = tmp_path / "annonces.npz"
    abime.write_bytes(contenu)
    monkeypatch.setattr(comparables, "FICHIER", abime)
    comparables.annonces.cache_clear()
    corps = client.post("/api/predict", json=LOGEMENTS[0]).json()
    assert corps["price"] == pytest.approx(PRIX[0], abs=0.02)
    assert "context" not in corps
    shutil.copy(bon, abime)
    assert "context" in client.post("/api/predict", json=LOGEMENTS[0]).json()
    comparables.annonces.cache_clear()


def test_zero_annonce_n_est_pas_une_indisponibilite():
    villa = next(l for l in LOGEMENTS if l["zone"] == "lyon" and l["property_type"] == "villa")
    contexte = TestClient(app).post("/api/predict", json=villa).json()["context"]
    assert contexte["count"] == 0
    assert "median_price" not in contexte


def test_fichier_v3_manquant_revient_au_v2(tmp_path, monkeypatch):
    """Une fiche sans modèle ne suffit pas : l'API utilise le v2 et annonce son nom."""
    shutil.copy(model_v3.DOSSIER / "fiche.json", tmp_path)
    monkeypatch.setattr(model_v3, "DOSSIER", tmp_path)
    corps = TestClient(app).post("/api/predict", json=LOGEMENTS[0]).json()
    assert corps["model"] == model_v2.nom()
    assert "context" not in corps
