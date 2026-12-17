"""API d'estimation : reçoit un logement, interroge le modèle, renvoie un prix."""

import math

from fastapi import FastAPI, HTTPException

from backend import model
from backend.schemas import Estimate, Listing

app = FastAPI(title="Airbnb Price Prediction")


@app.get("/api/health")
def health() -> dict:
    """Indique si l'API répond et si un modèle est disponible."""
    return {"status": "ok", "model_available": model.MODEL_PATH.exists()}


@app.post("/api/predict")
def predict(listing: Listing) -> Estimate:
    """Estime le prix par nuit du logement décrit."""
    try:
        price = model.predict_price(listing.model_dump())
    except FileNotFoundError:
        raise HTTPException(503, "Aucun modèle n'est encore disponible.")

    # Une régression linéaire peut produire un prix négatif : on ne l'affiche pas.
    if not math.isfinite(price) or price <= 0:
        raise HTTPException(500, "Le modèle n'a pas produit de prix exploitable.")
    return Estimate(price=round(price, 2))
