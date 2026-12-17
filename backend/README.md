# Backend

API d'estimation du prix par nuit, en Python avec FastAPI.

## Lancement

Depuis la racine du projet :

```bash
pip install -r requirements.txt
python -m uvicorn backend.main:app --reload --port 8001
```

Documentation interactive : http://127.0.0.1:8001/docs

## Trajet d'une demande

1. Le site envoie le logement à `POST /api/predict`.
2. `schemas.py` vérifie les valeurs reçues.
3. `features.py` les transforme en colonnes, avec une colonne 0/1 par équipement.
4. `model.py` charge `models/price_model.joblib` et calcule le prix.
5. `main.py` renvoie `{"price": ...}` au site.

| Code | Signification |
|------|---------------|
| 200 | Prix calculé |
| 422 | Logement mal décrit |
| 500 | Le modèle a échoué ou a produit un prix inexploitable |
| 503 | Aucun modèle dans `models/` |

`GET /api/health` indique si un modèle est disponible.

## Ajouter le modèle

Enregistrer un `Pipeline` scikit-learn complet, encodage des textes compris, entraîné sur les colonnes `FEATURE_COLUMNS` de `features.py` et qui prédit un prix en euros :

```python
joblib.dump(pipeline, "models/price_model.joblib")
```

L'API trouve le premier modèle déposé sans redémarrage. Pour en remplacer un, il faut la relancer.

## Tests

```bash
python -m pytest tests
```
