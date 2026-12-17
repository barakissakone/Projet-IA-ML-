"""Recherche d'adresse avec le service public de géocodage de l'IGN (Géoplateforme).

Seul le texte saisi part vers ce service. Rien n'est enregistré.
"""

import json
from urllib.parse import urlencode
from urllib.request import Request, urlopen

from backend.geographie import dans_la_zone, lieux

SERVICE = "https://data.geopf.fr/geocodage/search"


class ServiceIndisponible(Exception):
    pass


def chercher(texte: str, zone: str) -> list[dict]:
    """Au plus cinq adresses, toutes situées dans la destination."""
    trouvees = interroger(texte, zone)
    if not trouvees and zone != "pays-basque":
        trouvees = interroger(f"{texte} {zone}", zone)
    return trouvees[:5]


def interroger(texte: str, zone: str) -> list[dict]:
    centre = lieux()["centres"][zone][0]
    parametres = urlencode({"q": texte, "limit": 15, "lat": centre["lat"], "lon": centre["lon"]})
    try:
        with urlopen(Request(f"{SERVICE}?{parametres}", headers={"Accept": "application/json"}), timeout=4) as reponse:
            trouvees = json.load(reponse)["features"]
    except (OSError, ValueError, KeyError) as erreur:
        raise ServiceIndisponible from erreur
    adresses = [{"label": f["properties"]["label"], "latitude": f["geometry"]["coordinates"][1],
                 "longitude": f["geometry"]["coordinates"][0]} for f in trouvees]
    return [a for a in adresses if dans_la_zone(zone, a["latitude"], a["longitude"])]
