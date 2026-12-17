# Frontend

Application web d'estimation du prix par nuit, en React et TypeScript (Vite).

## Lancement

```bash
npm install
npm run dev
```

L'application s'ouvre sur http://localhost:5173.

| Adresse | Page |
|---------|------|
| `/` | Accueil |
| `/estimation` | Estimation en trois étapes, puis résultat |
| `/marche` | Analyse du marché |
| `/performances` | Performances des modèles |
| `/a-propos` | À propos |
| `/credits` | Crédits photos |

## Relier l'API

Les appels à `/api` sont redirigés vers `http://127.0.0.1:8001`. Chaque service s'active séparément dans un fichier `.env.local`, à créer dans ce dossier :

```text
API_URL=http://127.0.0.1:8001
VITE_ESTIMATION_READY=true
VITE_MARKET_READY=true
VITE_MODELS_READY=true
```

Tant qu'un service n'est pas activé, l'interface l'annonce comme bientôt disponible et n'affiche aucune valeur.

## Contrat

`POST /api/predict` est développé dans `backend/`. Les deux autres services restent à faire. Les types complets sont dans `src/api.ts` et `src/listing.ts`.

### `POST /api/predict`

```json
{
  "zone": "bordeaux",
  "property_type": "villa",
  "room_type": "Entire home/apt",
  "accommodates": 4,
  "bedrooms": 2,
  "beds": 2,
  "bathrooms": 1.5,
  "amenities": ["Wifi", "Pool"]
}
```

Réponse : un objet contenant `price`, le prix par nuit en euros.

Chambres, lits et salles de bain sont préremplis par `suggestRooms`, dans `src/listing.ts` : remplacez cette règle simple par les valeurs médianes de vos données.

`room_type` et `property_type` se combinent pour retrouver la colonne `property_type` d'Inside Airbnb : `Entire home/apt` et `villa` donnent `Entire villa`.

### `GET /api/market`

Filtres facultatifs : `zone`, `property_type`, `room_type`. Réponse : type `MarketStats`.

### `GET /api/models`

Filtre facultatif : `zone` (`bordeaux`, `lyon`, `paris` ou `pays-basque`). Réponse : type `ModelReport`.

```text
{
  selected, evaluated_at, listings,
  models: [{
    name, mae, rmse, r2,
    predictions: [{ actual, predicted }],
    errors: [{ from, to, count }],
    importances: [{ feature, weight }] ou null,
    by_zone: [{ zone, listings, mae, rmse, r2 }]
  }]
}
```

- Noms attendus : `Régression linéaire simple`, `Régression linéaire multiple`, `Random Forest` et `XGBoost`. Un modèle pas encore évalué est simplement absent de la liste.
- `importances` emploie ces huit noms : `Destination`, `Type de bien`, `Espace loué`, `Voyageurs`, `Chambres`, `Lits`, `Salles de bain` et `Équipements`. Additionnez les parts des colonnes d'une même variable. Elles règlent la densité du flux animé.
- MAE, RMSE, prédictions et erreurs sont en euros. Une erreur vaut « prix prédit moins prix réel ».
- `predictions` est un échantillon : 500 points suffisent.
- `by_zone` contient toujours les quatre zones. Les autres valeurs suivent le filtre `zone`.

## Photographies

Les images de `public/images` viennent d'Unsplash, sous [licence Unsplash](https://unsplash.com/license). Auteurs et liens d'origine : `src/images.ts`.
