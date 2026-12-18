"""Depuis la racine, après npm ci et npm run build dans frontend, python tests/parcours_web.py."""
from contextlib import contextmanager
import os
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory
import time
from urllib.request import urlopen

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
API = "http://127.0.0.1:18401"
SITE = "http://127.0.0.1:18402"
FRONTEND = ROOT / "frontend"
VITE = ["node", "node_modules/vite/bin/vite.js"]
PREVIEW = [*VITE, "preview", "--host", "127.0.0.1", "--port", "18402", "--strictPort"]


@contextmanager
def serveur(commande, adresse, cwd=ROOT, **config):
    processus = subprocess.Popen(commande, cwd=cwd, env={**os.environ, **config})
    try:
        for _ in range(120):
            if processus.poll() is not None:
                raise RuntimeError(f"Serveur arrêté sur {adresse}")
            try:
                with urlopen(adresse, timeout=1) as reponse:
                    if reponse.status == 200:
                        break
            except OSError:
                time.sleep(.25)
        else:
            raise TimeoutError(adresse)
        yield
    finally:
        processus.terminate()
        processus.wait(timeout=10)


def cliquer(page, texte):
    page.locator(".photo-choice").filter(has_text=texte).click()


def choisir_quartier(page, nom):
    champ = page.locator(".combobox").filter(has=page.locator("label", has_text="Quartier").or_(page.locator("label", has_text="Commune")))
    champ.locator("input").fill(nom)
    page.get_by_role("option", name=nom).first.click()


def choisir_jour(page, jour):
    while page.locator(f'[data-day="{jour}"]').count() == 0:
        premier = page.locator("[data-day]").first.get_attribute("data-day")
        page.locator(".calendar-nav.previous" if jour < premier else ".calendar-nav.next").click()
    return page.locator(f'[data-day="{jour}"]')


def verifier(page, largeur):
    page.set_default_timeout(10000)
    erreurs = []
    page.on("pageerror", lambda e: erreurs.append(str(e)))
    page.on("response", lambda r: erreurs.append(f"{r.status} {r.url}") if r.status >= 400 else None)
    for raccourci in [True, False]:
        page.goto(SITE)
        if raccourci:
            page.locator(".properties a").filter(has_text="Appartement").click()
        else:
            page.locator(".quick-start button").click()
        cliquer(page, "Bordeaux")
        cliquer(page, "Appartement")
        augmenter = page.get_by_role("button", name="Augmenter : Voyageurs")
        for _ in range(4):
            augmenter.click()
        expect(page.locator(".counter output")).to_have_text(["6", "3", "3", "2"])
        if raccourci:
            page.get_by_role("button", name="Diminuer : Chambres").click()
            augmenter.click()
            expect(page.locator(".counter output")).to_have_text(["7", "2", "4", "2"])
    choisir_quartier(page, "Bordeaux Sud")
    page.locator(".dates-cells button").first.click()
    choisir_jour(page, "2027-07-08").click()
    expect(choisir_jour(page, "2027-08-15")).to_be_disabled()
    choisir_jour(page, "2027-07-10").click()
    page.locator(".calendar-footer .button").click()
    page.locator("#surface").fill("52")
    page.locator("label.tile").filter(has_text="Lave-vaisselle").click()
    expect(page.locator(".summary")).to_contain_text("Bordeaux Sud")
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    with page.expect_response("**/api/predict") as reponse:
        page.locator(".wizard-bar button[type=submit]").click()
    assert reponse.value.json()["quartier_utilise"]
    demande = reponse.value.request.post_data_json
    assert demande["quartier"] == "Bordeaux Sud" and demande["surface"] == 52
    assert demande["checkin"] == "2027-07-08" and "Dishwasher" in demande["amenities"]
    expect(page.locator(".price-model")).to_contain_text(reponse.value.json()["model"])
    expect(page.locator(".price-value")).to_contain_text("€")
    with page.expect_response("**/api/predict") as reponse:
        cliquer(page, "Lyon")
    assert not reponse.value.request.post_data_json.get("quartier")
    expect(page.locator(".price-value")).to_contain_text("€")
    expect(page.locator(".summary")).not_to_contain_text("Bordeaux Sud")
    for ville, quartier in [("Paris", "Passy"), ("Pays Basque", "Biarritz")]:
        with page.expect_response("**/api/predict"):
            cliquer(page, ville)
        page.get_by_role("button", name="Modifier mon logement").click()
        choisir_quartier(page, quartier)
        with page.expect_response("**/api/predict") as reponse:
            page.locator(".wizard-bar button[type=submit]").click()
        assert reponse.value.json()["quartier_utilise"]
        expect(page.locator(".summary")).to_contain_text(quartier)
    for route in ["/", "/estimation", "/marche", "/performances", "/a-propos", "/credits", "/inconnue"]:
        page.goto(SITE + route)
        page.locator("h1").wait_for()
        if route == "/marche":
            expect(page.locator(".stats")).to_contain_text("€")
            page.get_by_role("button", name="Lyon", exact=True).first.click()
            expect(page.locator(".stats")).to_contain_text("118")
            expect(page.locator("main")).to_contain_text("2e Arrondissement")
        if route == "/performances":
            expect(page.locator(".model-table tbody tr")).to_have_count(7)
            expect(page.locator(".model-table .badge")).to_have_text("Retenu")
            expect(page.locator(".flow-output h2")).to_have_text("XGBoost optimisé")
            expect(page.locator(".geo-impact")).to_contain_text("74,38")
            page.locator(".segments button").filter(has_text="Paris").click()
            expect(page.locator(".perf-section").first).to_contain_text("3 985")
            for bouton in page.locator(".model-tabs button").all():
                bouton.click()
                expect(bouton).to_have_attribute("aria-pressed", "true")
            expect(page.locator(".cloud").first).to_be_visible()
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), (route, largeur)
    assert not erreurs, erreurs
    # Une panne de la recherche d’adresse doit laisser l’estimation par destination utilisable.
    # FastAPI répond 503 quand le service IGN ne répond pas.
    page.route("**/api/addresses?*", lambda route: route.fulfill(
        status=503, json={"detail": "La recherche d'adresse est indisponible."}))
    page.goto(SITE + "/estimation")
    cliquer(page, "Lyon")
    cliquer(page, "Appartement")
    page.locator(".combobox").filter(has=page.locator("label", has_text="Adresse")).locator("input").fill("rue de la République")
    expect(page.locator(".field-note").filter(has_text="indisponible")).to_be_visible()
    with page.expect_response("**/api/predict") as reponse:
        page.locator(".wizard-bar button[type=submit]").click()
    assert not reponse.value.json()["quartier_utilise"]
    expect(page.locator(".price-value")).to_contain_text("€")
    erreurs = [e for e in erreurs if "/api/addresses" not in e]
    assert not erreurs, erreurs
    print(f"Chromium {largeur} px : parcours et tableaux validés.")


def verifier_sans_services(page):
    appels = []
    page.on("request", lambda r: appels.append(r.url) if "/api/" in r.url else None)
    page.goto(SITE + "/estimation")
    cliquer(page, "Lyon")
    cliquer(page, "Appartement")
    bouton = page.get_by_role("button", name="Voir l'estimation")
    expect(bouton).to_be_visible()
    bouton.click()
    expect(page.locator(".price-soon")).to_have_text("Bientôt disponible")
    for route in ["/marche", "/performances"]:
        page.goto(SITE + route)
        expect(page.locator(".notice.soon")).to_be_visible()
    assert not appels, appels
    print("Aucun appel à l’API lorsque les trois services sont désactivés.")


if __name__ == "__main__":
    api = [sys.executable, "-m", "uvicorn", "backend.main:app", "--port", "18401", "--log-level", "warning"]
    with sync_playwright() as pw:
        navigateur = pw.chromium.launch()
        with serveur(api, API + "/api/health"), serveur(PREVIEW, SITE, FRONTEND, API_URL=API):
            for largeur in [1440, 390]:
                page = navigateur.new_page(viewport={"width": largeur, "height": 900})
                verifier(page, largeur)
                page.close()

        # Vite injecte les options à la compilation. Préserver le site déjà construit dans dist.
        options = {f"VITE_{service}_READY": "false" for service in ("ESTIMATION", "MARKET", "MODELS")}
        with TemporaryDirectory() as dossier:
            subprocess.run(
                [*VITE, "build", "--outDir", dossier, "--logLevel", "error"],
                cwd=FRONTEND, env={**os.environ, **options}, check=True,
            )
            with serveur([*PREVIEW, "--outDir", dossier], SITE, FRONTEND):
                page = navigateur.new_page(viewport={"width": 390, "height": 900})
                verifier_sans_services(page)
                page.close()
        navigateur.close()
