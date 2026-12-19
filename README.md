# Airbnb Price Prediction — Groupe 12

Projet de Machine Learning réalisé dans le cadre du Mastère Intelligence Artificielle, Développement et Data à l'IPSSI.

## Membres du groupe

- **Clément MACHADO** — Collecte et fusion des données.
- **Ayemene Marcel YAO** — Prétraitement et nettoyage des données.
- **Barakissa KONE** — Machine Learning et développement Full Stack.

## Présentation

Application permettant d'estimer le prix d'une nuit dans un logement Airbnb à Bordeaux, Lyon, Paris et au Pays basque.


## Fonctionnalités

- Estimation du prix par nuit.
- Sélection parmi 233 quartiers, arrondissements et communes.
- Analyse du marché Airbnb.
- Comparaison des performances des modèles.
- Présentation du modèle final.

## Lancement avec Docker

Avec Docker Desktop démarré, exécuter à la racine du projet :

```bash
docker compose up -d --build --wait
```

Accéder à l'application : [http://localhost:8080](http://localhost:8080)

Le frontend et le backend démarrent automatiquement.

Pour arrêter l'application :

```bash
docker compose down
```

## Données

Source : [Inside Airbnb](https://insideairbnb.com/get-the-data/).

- 4 zones géographiques.
- 16 archives.
- 397 647 observations.

Les données d'entraînement ne sont pas versionnées. Les modèles entraînés sont disponibles dans le dépôt.

## Modèle final

Le modèle retenu est **XGBoost V3**, sélectionné après comparaison de plusieurs algorithmes de Machine Learning.

| Indicateur       | Résultat |
| ---------------- | -------: |
| MAE              |  72,66 € |
| R²               |    0,224 |
| Annonces de test |    5 545 |

Les estimations concernent les prix affichés, et non les prix réels des réservations.

## Répartition des tâches

### Clément MACHADO

- Collecte et fusion des datasets.
- Vérification des données.
- Participation à la modélisation.
- Préparation des supports de présentation.

### Ayemene Marcel YAO

- Nettoyage des données.
- Traitement des valeurs manquantes.
- Suppression des doublons.
- Préparation des variables.

### Barakissa KONE

- Analyse exploratoire des données.
- Entraînement, comparaison et optimisation des modèles.
- Sélection du modèle final.
- Conception et développement du frontend React.
- Développement du backend FastAPI.
- Intégration du modèle IA.
- Tests fonctionnels.
- Configuration Docker.



## Stack technique

| Domaine          | Technologies                    |
| ---------------- | ------------------------------- |
| Data             | Python, Pandas, NumPy           |
| Machine Learning | Scikit-learn, XGBoost, CatBoost |
| Frontend         | React, TypeScript               |
| Backend          | FastAPI                         |
| Infrastructure   | Docker, Nginx                   |
| Versionnement    | Git, GitHub                     |

## Architecture

```text
Projet-IA-ML-/
├── data/
├── documents/
├── notebooks/
├── scripts/
├── models/
├── backend/
├── frontend/
├── tests/
├── slides/
├── docker-compose.yml
├── requirements.txt
└── README.md
```

