# Airbnb Price Prediction

## Présentation du projet

Ce projet académique de Machine Learning vise à estimer le prix d'un nouveau logement Airbnb.

Nous nous appuyons sur le document de référence fourni par le professeur, tout en approfondissant la démarche et en expérimentant des modèles plus performants que la régression linéaire.

## Objectif

Estimer avec précision le juste prix d'un nouveau logement Airbnb en fonction de ses caractéristiques et de sa localisation.

## Source des données

Les données proviennent d'[Inside Airbnb](https://insideairbnb.com/get-the-data/) et portent sur quatre zones géographiques :

- Bordeaux
- Lyon
- Paris
- Pays Basque

Les 16 archives publiques disponibles au 17 décembre 2026 regroupent 397 647 observations sur quatre dates par territoire. La [procédure de collecte et de fusion](documents/Collecte.md) explique comment reproduire le fichier brut localement depuis la racine du dépôt.

```sh
python -m pip install requests
python scripts/collecte.py
python scripts/fusion.py
```

Le fichier obtenu se trouve dans `data/processed/listings_fusion.csv.gz`. Git ignore les archives et le fichier fusionné.

## Membres du groupe et répartition des tâches

### Clément MACHADO — Collecte et fusion des données

- Téléchargement de tous les datasets disponibles pour les quatre zones géographiques.
- Récupération des fichiers pour toutes les dates disponibles.
- Vérification des données collectées.
- Fusion des fichiers en un dataset global.

### Ayemene Marcel YAO — Prétraitement et nettoyage des données

- Sélection des colonnes pertinentes.
- Suppression des doublons.
- Traitement des valeurs manquantes.
- Conversion des types de données.
- Détection et traitement des valeurs aberrantes.

### Barakissa Kone — Analyse, modélisation IA et développement Web

**Analyse et Machine Learning**

- Analyse descriptive et exploratoire des données.
- Recodage des variables.
- Préparation des données pour la modélisation.
- Entraînement des modèles de Machine Learning.
- Expérimentation de modèles plus performants que la régression linéaire, notamment Random Forest et XGBoost.
- Évaluation et comparaison des performances.
- Sélection du meilleur modèle.


### Toute l'équipe

**Développement Web**

- Conception de l'interface utilisateur.
- Développement du frontend avec React et TypeScript.
- Développement du backend avec FastAPI.
- Création de l'API de prédiction.
- Intégration du modèle IA dans l'application web.
- Affichage des estimations de prix.
- Tests fonctionnels de l'application.

## Collaboration

Chaque membre est responsable de ses tâches, mais tous participent au suivi et à la compréhension des différentes étapes du projet.

En cas de difficulté, les membres s'entraident pour assurer la cohérence du travail collectif.

## Stack technique

| Domaine | Technologies |
|---------|--------------|
| Langage principal | Python |
| Manipulation des données | Pandas, NumPy |
| Exploration | Jupyter Notebook |
| Machine Learning | Scikit-learn, XGBoost |
| Backend | FastAPI |
| Frontend | React, TypeScript |
| Gestion de versions | Git, GitHub |

## Architecture du projet

```text
Projet-IA-ML-/
├── data/
│   ├── raw/
│   └── processed/
├── notebooks/
├── scripts/
├── models/
├── backend/
├── frontend/
├── tests/
├── slides/
├── .gitignore
├── requirements.txt
└── README.md
```

| Élément | Rôle |
|---------|------|
| `data/raw/` | Données brutes issues d'Inside Airbnb, non versionnées |
| `data/processed/` | Données fusionnées, nettoyées et préparées, non versionnées |
| `notebooks/` | Analyse exploratoire et expérimentations |
| `scripts/` | Scripts de collecte, de fusion, de nettoyage et d'entraînement |
| `models/` | Modèles de Machine Learning entraînés |
| `backend/` | API de prédiction développée avec FastAPI |
| `frontend/` | Interface utilisateur développée avec React et TypeScript |
| `tests/` | Tests du projet |
| `slides/` | Support de présentation |
| `.gitignore` | Fichiers et dossiers exclus du versionnement |
| `requirements.txt` | Dépendances Python, à compléter au cours du projet |

## Livrables attendus

- Repository GitHub.
- Code source.
- Modèle de Machine Learning.
- Application web fonctionnelle.
- Slides.
- Présentation de la démarche et du code.
- Enregistrement vidéo de la présentation.

## État d'avancement

Collecte et fusion vérifiées sur les quatre territoires. Le fichier fusionné conserve les valeurs brutes pour le prétraitement.

## Prétraitement

Après la fusion et l’installation des dépendances, lancer `python -m scripts.pretraitement`. Le [guide de préparation](documents/Pretraitement.md) détaille les contrôles, les choix de nettoyage et la sélection des 15 variables de l’API. Utiliser uniquement les partitions `train` et `test` de `data/processed/listings_nettoyes.csv.gz` pour la modélisation.

## Analyse et modèle de prix

Le [rapport IA](documents/ia/README.md) présente les distributions, les résultats par territoire et la comparaison temporelle des modèles. XGBoost a été sélectionné sur juin 2026. Le pipeline entraîné dans `models/price_model.joblib` est directement utilisable par [l’API](backend/README.md) après installation des dépendances. Les données individuelles restent locales.

## Soutenance

Retrouver les [slides PDF](slides/Soutenance.pdf), la [vidéo commentée](slides/Soutenance.mp4) et les [instructions de démonstration](slides/README.md). La capture de l’estimateur commence à 03:53.
