# Frontend

Application web d'estimation du prix par nuit, en React et TypeScript (Vite).

## Lancement

```bash
npm ci
npm run dev
```

L'application s'ouvre sur http://localhost:5173.

| Adresse | Page |
|---------|------|
| `/` | Accueil |
| `/estimation` | Estimation en trois étapes, puis résultat |
| `/marche` | Analyse du marché |
| `/performances` | Performances des modèles |
| `/a-propos` | Notre modèle |
| `/credits` | Crédits photos |

## Relier l'API

Les appels à `/api` sont redirigés vers `http://127.0.0.1:8001`. Pour viser un autre port, créer un fichier `.env.local` dans ce dossier :

```text
API_URL=http://127.0.0.1:8002
```

Les trois services (`VITE_ESTIMATION_READY`, `VITE_MARKET_READY`, `VITE_MODELS_READY`) sont ouverts par défaut. Quand l'un d'eux vaut `false`, l'interface l'annonce comme bientôt disponible et n'affiche aucune valeur.

Pour servir les fichiers compilés hors de Vite, configurer le serveur HTTP pour envoyer les routes `/api/*` vers FastAPI et les autres routes de navigation vers `index.html`.

## Formulaire

Les trois services sont dans `backend/`. Les types complets sont dans `src/api.ts` et `src/listing.ts`.

`POST /api/predict` reçoit par exemple le logement de la démonstration.

```json
{
  "zone": "bordeaux",
  "quartier": "Bordeaux Sud",
  "property_type": "rental unit",
  "room_type": "Entire home/apt",
  "accommodates": 4,
  "bedrooms": 2,
  "beds": 2,
  "bathrooms": 1.5,
  "amenities": ["Wifi", "Pool"],
  "quartier": "La Bastide",
  "checkin": "2027-05-01",
  "checkout": "2027-05-04",
  "surface": 80,
  "latitude": 44.8405,
  "longitude": -0.5582
}
```

Réponse : `price`, le prix par nuit en euros pour la durée du séjour, et `model`, le nom du modèle qui l'a calculé. `quartier` est facultatif : les valeurs possibles sont dans `src/quartiers.json`. `checkin` et `checkout` sont facultatives mais vont ensemble, pour un séjour de 1 à 30 nuits ; sans elles, le prix vaut pour 2 nuits. La saison ne compte qu'au Pays Basque, en juillet et août. `surface`, `latitude` et `longitude` sont facultatives. `context` décrit les annonces réelles comparables (type `Context`). `quartier_utilise` vaut `false` si le quartier envoyé est inconnu du modèle : le prix vaut alors pour toute la destination.

Chambres, lits et salles de bain sont préremplis par `suggestRooms`, dans `src/listing.ts`, puis modifiables.

## Tableaux de bord

- `GET /api/market` accepte les filtres `zone`, `property_type` et `room_type`. La réponse porte sur les séjours de sept nuits au plus de septembre 2026. En dessous de dix annonces, le site propose d’élargir les filtres. Un filtre de zone donne aussi les huit secteurs les plus chers avec au moins 30 annonces.
- `GET /api/models` accepte `zone`. Les sept modèles visibles et le modèle retenu proviennent du rapport. Les importances sont globales. La sélection sur juin, les erreurs de septembre par territoire et la comparaison des niveaux de localisation restent distinctes.
- Le nuage affiche jusqu’à 500 couples de prix sous le plafond du graphique. L’histogramme indique le nombre d’erreurs hors de ses bornes. Les scores incluent toutes les annonces de test.

Filtres facultatifs : `zone`, `property_type`, `room_type`. Réponse : type `MarketStats`, ou 404 s'il y a moins de 10 annonces.

### `GET /api/models`

Filtre facultatif : `zone` (`bordeaux`, `lyon`, `paris` ou `pays-basque`). Réponse : type `ModelReport`.

```text
{
  selected, served, evaluated_at, listings, price_limit, error_limit,
  validation: { listings, models: [{ name, mae, eligible }] },
  models: [{
    name, mae, rmse, r2,
    predictions: [{ actual, predicted }],
    errors: [{ from, to, count }],
    importances: [{ feature, weight }] ou null,
    by_zone: [{ zone, listings, mae, rmse, r2 }],
    errors_outside, short_stays, usual_prices
  }]
}
```

- Noms attendus : `Régression linéaire simple`, `Régression linéaire multiple`, `Régression linéaire multiple (log)`, `Random Forest`, `XGBoost` et `CatBoost`. Un modèle pas encore évalué est simplement absent de la liste.
- `importances` emploie ces dix noms : `Destination`, `Quartier`, `Type de bien`, `Espace loué`, `Voyageurs`, `Chambres`, `Lits`, `Salles de bain`, `Équipements` et `Durée du séjour`. Elles règlent la densité du flux animé.
- `selected` est le modèle choisi sur juin, `served` celui que l'API a chargé. `validation` contient les scores de juin qui ont servi au choix.
- MAE, RMSE, prédictions et erreurs sont en euros. Une erreur vaut « prix prédit moins prix réel ».
- `predictions` est un échantillon de 500 annonces au plus.
- `by_zone` contient toujours les quatre zones. Les autres valeurs suivent le filtre `zone`.
- `localisation`, facultatif, donne la MAE du modèle retenu avec la destination seule, avec le quartier et avec les coordonnées.

Les commandes de test figurent dans le [guide du projet](../README.md#tests).

## Photographies

Les images de `public/images` viennent d'Unsplash, sous [licence Unsplash](https://unsplash.com/license). Auteurs et liens d'origine : `src/images.ts`.
