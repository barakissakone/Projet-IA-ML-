"""Télécharger les listings détaillés publics et contrôler les archives."""
import argparse
import csv
import gzip
import hashlib
from pathlib import Path
from urllib.parse import quote

import requests
from requests.adapters import HTTPAdapter
from urllib3.util.retry import Retry

BASE = Path(__file__).resolve().parents[1]
INVENTAIRE = BASE / "data/inventaire.csv"
VILLES = {"bordeaux", "lyon", "paris", "pays-basque"}
CHAMPS = ["ville", "date", "url", "fichier", "lignes", "octets", "sha256"]
csv.field_size_limit(16 * 1024 * 1024)


def catalogue(session):
    """Lire les dates du catalogue public de la page Get the Data."""
    base = "https://insideairbnb.com/page-data/"

    def lire(chemin):
        r = session.get(base + chemin, timeout=40)
        r.raise_for_status()
        return r.json()

    for ident in lire("get-the-data/page-data.json")["staticQueryHashes"]:
        data = lire(f"sq/d/{ident}.json")["data"]
        if "allData" in data:
            for info in data["allData"]["datasets"]:
                ville, date = info["link"], info["publishDate"]
                if ville in VILLES and info["country"] == "France":
                    racine = quote(info["dataRoot"], safe=":/%")
                    yield ville, date, f"{racine}{date}/data/listings.csv.gz"
            return
    raise ValueError("Catalogue Inside Airbnb introuvable")


def verifier(path, attendu):
    empreinte = hashlib.sha256(path.read_bytes()).hexdigest()
    if attendu and empreinte != attendu:
        raise ValueError(f"Empreinte incorrecte pour {path}")
    with gzip.open(path, "rt", encoding="utf-8-sig", newline="") as src:
        lecteur = csv.reader(src, strict=True)
        if not {"id", "price", "accommodates"}.issubset(next(lecteur)):
            raise ValueError(f"Colonnes manquantes dans {path}")
        n = sum(1 for _ in lecteur)
    if not n:
        raise ValueError(f"Archive vide {path}")
    return n, path.stat().st_size, empreinte


def collecte(session, actualiser):
    archives = {}
    if INVENTAIRE.exists():
        with INVENTAIRE.open(encoding="utf-8", newline="") as f:
            for row in csv.DictReader(f):
                archives[row["ville"], row["date"]] = (row["url"], row["sha256"])
    if not archives and not actualiser:
        raise ValueError("Inventaire absent. Restaurer data/inventaire.csv ou lancer --actualiser.")
    if actualiser:
        for ville, date, url in catalogue(session):
            archives.setdefault((ville, date), (url, None))
    if {v for v, d in archives} != VILLES:
        raise ValueError("Le catalogue ne couvre pas les quatre territoires")

    lignes = []
    for (ville, date), (url, attendu) in sorted(archives.items()):
        path = BASE / "data/raw" / ville / date / "listings.csv.gz"
        path.parent.mkdir(parents=True, exist_ok=True)
        if path.exists():
            stats = verifier(path, attendu)
        else:
            tmp = path.with_suffix(".part")
            with session.get(url, stream=True, timeout=120) as r:
                r.raise_for_status()
                with tmp.open("wb") as sortie:
                    for bloc in r.iter_content(2**20):
                        sortie.write(bloc)
            stats = verifier(tmp, attendu)
            tmp.replace(path)
        lignes.append([ville, date, url, path.relative_to(BASE).as_posix(), *stats])
        print(ville, date, stats[0])

    tmp = INVENTAIRE.with_suffix(".tmp")
    with tmp.open("w", encoding="utf-8", newline="") as f:
        csv.writer(f, lineterminator="\n").writerows([CHAMPS, *lignes])
    tmp.replace(INVENTAIRE)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--actualiser", action="store_true", help="Ajouter les nouvelles dates")
    with requests.Session() as session:
        retry = Retry(total=3, backoff_factor=1, status_forcelist=[429, 500, 502, 503, 504])
        session.mount("https://", HTTPAdapter(max_retries=retry))
        collecte(session, parser.parse_args().actualiser)
