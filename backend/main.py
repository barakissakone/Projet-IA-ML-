"""API d'estimation : reçoit un logement, interroge le modèle, renvoie un prix."""

import math

from fastapi import FastAPI, HTTPException, Query

from backend import adresses, model
from backend.results import load_results
from backend.schemas import Address, Estimate, Listing, PropertyType, RoomType, Zone

app = FastAPI(title="Airbnb Price Prediction")


@app.get("/api/health")
def health() -> dict:
    """Indique si l'API répond et si un modèle est disponible."""
    return {"status": "ok", "model_available": model.model_available()}


@app.post("/api/predict", response_model_exclude_none=True)
def predict(listing: Listing) -> Estimate:
    """Estime le prix par nuit du logement décrit."""
    try:
        price, name = model.predict_price(listing.model_dump())
    except FileNotFoundError:
        raise HTTPException(503, "Aucun modèle n'est encore disponible.")

    # Une régression linéaire peut produire un prix négatif : on ne l'affiche pas.
    if not math.isfinite(price) or price <= 0:
        raise HTTPException(500, "Le modèle n'a pas produit de prix exploitable.")
    return Estimate(price=round(price, 2), model=name, context=model.context(listing.model_dump()))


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
    return read_results("marche", key)


@app.get("/api/models")
def models(zone: Zone | None = None) -> dict:
    """Résultats des modèles sur les annonces de test, et modèle chargé en ce moment."""
    return read_results("performances", zone or "") | {"served": model.model_name()}


def read_results(name: str, key: str) -> dict:
    try:
        results = load_results(name)
    except FileNotFoundError:
        raise HTTPException(503, "Ces résultats ne sont pas encore calculés.")
    if key not in results:
        raise HTTPException(404, "Trop peu d'annonces pour cette sélection.")
    return results[key]
