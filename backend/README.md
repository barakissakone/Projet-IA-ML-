# Backend

API d'estimation du prix par nuit, en Python avec FastAPI.

## Lancement

Depuis la racine du projet :

```bash
python --version   # 3.12 ou plus récent
pip install -r requirements.txt
python -m uvicorn backend.main:app --reload --port 8001
```

Documentation interactive : http://127.0.0.1:8001/docs

## Trajet d'une demande

1. Le site envoie le logement à `POST /api/predict`.
2. `schemas.py` vérifie les valeurs reçues.
3. `features_v3.py` les transforme en colonnes : équipements en 0/1, durée du séjour (2 nuits sans dates), position (centre du quartier sans adresse), surface.
4. `preparation_v3.py` convertit les colonnes en nombres, puis `model_v3.py` calcule le prix avec le modèle de `models/v3/`.
5. `comparables.py` compte les annonces semblables et leur prix médian réel. Ce contexte ne change pas le prix : si `annonces.npz` manque, `context` est absent et le prix est renvoyé quand même. Aucune annonce trouvée donne `"count": 0`.
6. `main.py` renvoie le prix arrondi au centime, le nom du modèle, `quartier_utilise` si disponible et le contexte facultatif.

| Code | Signification |
|------|---------------|
| 200 | Prix calculé |
| 422 | Logement mal décrit |
| 500 | Le modèle a échoué ou a produit un prix inexploitable |
| 503 | Modèle absent ou impossible à charger |

`GET /api/addresses?zone=&q=` interroge le service public d'adresses de l'IGN (connexion Internet nécessaire). S'il est indisponible, le quartier suffit.

`GET /api/quartiers?zone=paris` expose les secteurs du modèle actif. `quartiers.py` convertit les accents pour l’affichage et retrouve les clés apprises à la prédiction. La destination fait partie de la clé. Avec V2 ou V3, une saisie vide, inconnue ou hors zone donne `quartier_utilise=false`. Sans coordonnées, le modèle utilise alors la destination seule.

Au démarrage puis à chaque appel de `GET /api/health`, l’API teste le chargement et une prédiction positive. Un état HTTP 200 signifie que le processus répond. Vérifier également `model_available` avant la démo.

`GET /api/market` et `GET /api/models` renvoient les résultats calculés à l'avance dans `backend/resultats/`.

## Modèles

Le modèle utilisé est dans `models/v3/` (voir `documents/modelisation/README.md`). S'il est absent, l'API prend celui de `models/v2/`, puis cherche `models/price_model.joblib`. Pour en fournir un, enregistrer un `Pipeline` scikit-learn complet, encodage des textes compris, entraîné sur les colonnes `FEATURE_COLUMNS` de `features.py` et qui prédit un prix en euros :

```python
joblib.dump(pipeline, "models/price_model.joblib")
```

Après un changement de modèle, relancer l'API.

## Tests

```bash
python -m pytest tests
```
