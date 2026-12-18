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
| `/a-propos` | À propos |
| `/credits` | Crédits photos |

## Relier l'API

Par défaut, tous les services sont actifs. Vite transmet les appels `/api` vers `http://127.0.0.1:8001`. Pour changer la cible ou désactiver séparément un service, créer un fichier `.env.local` dans `frontend/`, régler les variables puis redémarrer Vite. Les variables `VITE_*` sont intégrées lors de la compilation.

```text
API_URL=http://127.0.0.1:8001
VITE_ESTIMATION_READY=true
VITE_MARKET_READY=true
VITE_MODELS_READY=true
```

La valeur `false` empêche les appels au service correspondant. Pour servir les fichiers compilés hors de Vite, configurer le serveur HTTP pour envoyer les routes `/api/*` vers FastAPI et les autres routes de navigation vers `index.html`.

## Formulaire

`GET /api/quartiers?zone=bordeaux` alimente le sélecteur. Changer de destination efface le secteur et conserve les autres caractéristiques. Le champ est facultatif. En cas d’échec du chargement, l’estimation par destination reste disponible.

`POST /api/predict` reçoit par exemple le logement de la démonstration.

```json
{
  "zone": "bordeaux",
  "quartier": "Bordeaux Sud",
  "property_type": "rental unit",
  "room_type": "Entire home/apt",
  "accommodates": 2,
  "bedrooms": 1,
  "beds": 1,
  "bathrooms": 1,
  "amenities": ["Wifi", "Kitchen"]
}
```

Le champ `price` contient le prix par nuit en euros. La réponse indique le modèle servi, la prise en compte du secteur et, si disponibles, les repères des logements comparables. Une surface entre 9 et 400 m² et une paire de dates pour 1 à 30 nuits sont facultatives. En l’absence de dates, le calcul porte sur deux nuits.

Les compteurs suivent la capacité jusqu’à leur première modification manuelle. Le raccourci de l’accueil et la deuxième étape transmettent uniquement les deux champs de type de logement.

## Tableaux de bord

- `GET /api/market` accepte les filtres `zone`, `property_type` et `room_type`. La réponse porte sur les séjours de sept nuits au plus de septembre 2026. En dessous de dix annonces, le site propose d’élargir les filtres. Un filtre de zone donne aussi les huit secteurs les plus chers avec au moins 30 annonces.
- `GET /api/models` accepte `zone`. Les sept modèles visibles et le modèle retenu proviennent du rapport. Les importances sont globales. La sélection sur juin, les erreurs de septembre par territoire et la comparaison des niveaux de localisation restent distinctes.
- Le nuage affiche jusqu’à 500 couples de prix sous le plafond du graphique. L’histogramme indique le nombre d’erreurs hors de ses bornes. Les scores incluent toutes les annonces de test.

Les types se trouvent dans `src/api.ts` et `src/listing.ts`. Les commandes de test figurent dans le [guide du projet](../README.md#tests).

## Photographies

Les images de `public/images` viennent d'Unsplash, sous [licence Unsplash](https://unsplash.com/license). Auteurs et liens d'origine : `src/images.ts`.
