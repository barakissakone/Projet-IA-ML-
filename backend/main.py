"""API d'estimation : reçoit un logement, interroge le modèle, renvoie un prix."""

import logging
import math
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Query

from backend import adresses, model, quartiers
from backend.results import load_results
from backend.schemas import Address, Estimate, Listing, PropertyType, RoomType, Zone


@asynccontextmanager
async def lifespan(app: FastAPI):
    if not model.model_available():
        logging.getLogger("uvicorn.error").warning("Estimation indisponible au démarrage")
    yield


app = FastAPI(title="Airbnb Price Prediction", lifespan=lifespan)


@app.get("/api/health")
def health() -> dict:
    """Indique si l'API répond et si un modèle est disponible."""
    return {"status": "ok", "model_available": model.model_available()}


@app.get("/api/quartiers")
def secteurs(zone: Zone) -> list[str]:
    """Propose uniquement les secteurs utilisables par le modèle chargé."""
    try:
        return sorted(model.quartiers_disponibles(zone), key=str.casefold)
    except Exception as exc:
        logging.getLogger("uvicorn.error").exception("Chargement des quartiers impossible")
        raise HTTPException(503, "Liste des quartiers indisponible.") from exc


@app.post("/api/predict", response_model_exclude_none=True)
def predict(listing: Listing) -> Estimate:
    """Estime le prix par nuit du logement décrit."""
    logement = listing.model_dump()
    try:
        options = model.quartiers_disponibles(listing.zone)
        logement["quartier"] = quartiers.resoudre(listing.quartier, options)
        price, name = model.predict_price(logement)
    except FileNotFoundError as exc:
        raise HTTPException(503, "Aucun modèle n'est encore disponible.") from exc
    except Exception as exc:
        logging.getLogger("uvicorn.error").exception("Le modèle ne peut pas calculer le prix")
        raise HTTPException(503, "Le modèle est temporairement indisponible.") from exc

    # Une régression linéaire peut produire un prix négatif : on ne l'affiche pas.
    if not math.isfinite(price) or price <= 0:
        raise HTTPException(500, "Le modèle n'a pas produit de prix exploitable.")
    return Estimate(price=round(price, 2), model=name, context=model.context(logement),
                    quartier_utilise=bool(logement["quartier"]) if options else None)


@app.get("/api/addresses")
def addresses(zone: Zone, q: str = Query(min_length=3, max_length=150)) -> list[Address]:
    """Adresses de la destination qui correspondent à la saisie."""
    try:
        return adresses.chercher(q, zone)
    except adresses.ServiceIndisponible:
        raise HTTPException(503, "La recherche d'adresse est indisponible.")


@app.get("/api/market")
def market(
    zone: Zone | None = None,
    property_type: PropertyType | None = None,
    room_type: RoomType | None = None,
) -> dict:
    """Statistiques de prix de la dernière collecte, selon les filtres."""
    key = "|".join(value or "" for value in (zone, property_type, room_type))
    result = read_results("marche", key)
    # Ne pas modifier le résultat en cache.
    return result | {"by_neighbourhood": [
        row | {"key": quartiers.libelle(row["key"])} for row in result["by_neighbourhood"]
    ]}


@app.get("/api/models")
def models(zone: Zone | None = None) -> dict:
    """Résultats des modèles sur les annonces de test, et modèle chargé en ce moment."""
    rapport = read_results("performances", zone or "")
    reponse = rapport | {"served": model.model_name() if model.model_available() else None}
    try:
        mesures = load_results("quartiers").get(zone or "Ensemble")
    except FileNotFoundError:
        mesures = None
    if mesures and mesures["annonces"] == rapport["listings"]:
        reponse["localisation"] = mesures
    return reponse


def read_results(name: str, key: str) -> dict:
    try:
        results = load_results(name)
    except FileNotFoundError:
        raise HTTPException(503, "Ces résultats ne sont pas encore calculés.")
    if key not in results:
        raise HTTPException(404, "Trop peu d'annonces pour cette sélection.")
    return results[key]
