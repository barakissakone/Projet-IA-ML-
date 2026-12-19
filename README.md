# Airbnb Price Prediction

**Combien proposer pour une nuit dans un nouveau logement ?** Le groupe 12 estime le prix affiché à Bordeaux, Lyon, Paris et au Pays basque. Le formulaire propose 233 quartiers, arrondissements ou communes. Aucun avis ni aucune adresse ne sont nécessaires.

[Notebook du groupe](notebooks/Projet_Air_Airbnb_Groupe12.ipynb) · [Analyse des modèles](documents/modelisation/README.md) · [Diaporama](slides/Soutenance.pdf) · [Vidéo](slides/Soutenance.mp4) · [Transcription](slides/Oral.md)

## Fonctionnalités

- Estimation du prix par nuit, avec quartier, adresse, dates du séjour et surface facultatifs.
- Analyse du marché par destination, type de bien et espace loué.
- Comparaison des modèles et de leurs performances.
- Présentation de notre modèle final et de notre démarche.

## Essayer la Web App

Le dépôt inclut XGBoost V3, le modèle de secours CatBoost V2 et les résultats nécessaires au site. La démo fonctionne sans télécharger les archives. Utiliser Python 3.12 et Node.js 22. Sur macOS, installer OpenMP avec `brew install libomp` si XGBoost le demande.

Dans un premier terminal à la racine du dépôt, démarrer FastAPI.

```sh
python3.12 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python -m uvicorn backend.main:app --port 8001
```

Sous Windows, créer l’environnement avec `py -3.12 -m venv .venv` et l’activer avec `.venv\Scripts\Activate.ps1`. Dans un deuxième terminal, lancer le site.

```sh
cd frontend
npm ci
npm run dev
```

Ouvrir [le site](http://localhost:5173) et vérifier [la disponibilité du modèle](http://127.0.0.1:8001/api/health). La [documentation interactive de l’API](http://127.0.0.1:8001/docs) décrit les champs acceptés.

**Exemple vérifié.** Choisir Bordeaux, Appartement, Bordeaux Sud, deux voyageurs, une chambre, un lit, une salle de bain, logement entier, Wifi et Cuisine. Laisser les dates et la surface vides. L’API renvoie **91,14 €** et le site arrondit à **91 € par nuit**. Sans quartier, le même exemple donne **84,21 €**.

### Avec Docker

Une seule commande suffit : inutile de lancer FastAPI ou `npm run dev` à part, ni d'installer Python et Node.js. Avec Docker Desktop démarré, à la racine du dépôt :

```sh
docker compose up -d --build --wait
```

La commande construit les deux images, démarre l'API puis le site, et rend la main quand les deux sont prêts. Ouvrir alors [le site](http://localhost:8080). nginx sert le site et transmet les appels `/api/*` au conteneur de l'API, qui n'est pas exposé directement. La mémoire est plafonnée à 512 Mo pour l'API et 64 Mo pour le site. Les images contiennent seulement `backend/`, `models/` et le site compilé : les données d'entraînement n'y entrent pas. Arrêter avec `docker compose down`.

## Mise en ligne

Le fichier [render.yaml](render.yaml) déploie gratuitement l'API et le site sur Render. Le site transmet les appels `/api/*` à l'API. Seuls le code, `models/v3/` et `backend/resultats/` sont utilisés : le CSV d'entraînement n'est pas versionné. Sans visite pendant 15 minutes, l'API gratuite s'endort et met environ une minute à redémarrer. Le site la réveille dès l'ouverture d'une page et patiente jusqu'à 90 secondes.

## Ce que le quartier apporte

Les résultats ci-dessous portent sur les mêmes 5 545 annonces inédites de septembre 2026. Pour isoler l’effet de la localisation, on conserve toutes les autres variables observées, dont la durée du séjour et la surface lorsqu’elle est connue.

| Précision de la localisation | Erreur absolue moyenne par nuit |
|---|---:|
| Destination seule | 81,63 € |
| Quartier ou commune | **74,38 €** |
| Coordonnées du logement | 72,66 € |

Le quartier réduit l’erreur moyenne de 8,89 % par rapport à la destination seule. La dernière ligne sert de référence pour l’évaluation avec coordonnées. Le formulaire ne demande aucune position GPS. Ces mesures concernent les prix affichés et ne garantissent pas le prix d’une réservation. Paris représente près de 72 % du test. Une nouvelle collecte permettra de vérifier la stabilité du gain.

## Source des données

Les données proviennent d'[Inside Airbnb](https://insideairbnb.com/get-the-data/) et portent sur quatre zones géographiques :

- Bordeaux
- Lyon
- Paris
- Pays Basque

Les 16 archives publiques disponibles au 17 décembre 2026 regroupent 397 647 observations sur quatre dates par territoire. La [procédure de collecte et de fusion](documents/Collecte.md) explique comment reproduire le fichier brut localement depuis la racine du dépôt.

```sh
python -m pip install -r requirements.txt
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
| Machine Learning | Scikit-learn, XGBoost, CatBoost |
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
├── docker-compose.yml
├── render.yaml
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
| `docker-compose.yml` | Lancement local de l'API et du site avec Docker |
| `render.yaml` | Déploiement gratuit de l'API et du site sur Render |
| `requirements.txt` | Dépendances Python du service et des modèles |

## Reproduire les analyses

Après la fusion des 16 archives, exécuter les commandes suivantes à la racine, dans l’environnement Python activé.

```sh
python -m pip install -r requirements-notebook.txt
python -m scripts.pretraitement
python -m scripts.variables
python -m scripts.enrichissement
python -m scripts.evaluation_quartiers
python -m jupyter nbconvert --to notebook --execute notebooks/Projet_Air_Airbnb_Groupe12.ipynb --output-dir=data/processed --ExecutePreprocessor.timeout=300
```

Le [guide du prétraitement](documents/Pretraitement.md) explique les partitions. Le notebook présente les analyses exploratoires, applique le nettoyage commun, compare les résultats enregistrés et interroge l’API en mémoire. La commande écrit sa copie exécutée dans le répertoire local ignoré par Git.

La [première comparaison sur 15 variables](documents/ia/README.md) et les [expériences V2 et V3](documents/modelisation/README.md) restent disponibles. Pour reproduire la sélection des variables et le réglage des hyperparamètres, suivre le guide V3. Pour réentraîner les candidats avec les réglages fournis, exécuter les commandes ci-dessous après l’enrichissement. Elles remplacent le modèle V3 et les résultats locaux. Redémarrer l’API après régénération.

```sh
python -m scripts.comparaison_v3
python -m scripts.modele_final_v3
python -m scripts.marche
```

## Tests

Depuis la racine, dans un environnement Python activé, lancer la même suite que [GitHub Actions](.github/workflows/verification.yml). Le notebook de test utilise uniquement des données synthétiques. Les tests navigateur lancent puis arrêtent les deux serveurs sur les ports 18401 et 18402. Ils vérifient aussi, avec une seconde compilation temporaire, que le site ne sollicite aucune API lorsque les trois services sont désactivés.

```sh
python -m pip install -r requirements-tests.txt
python -m pytest -q
python tests/verifier_notebook.py
npm --prefix frontend ci
npm --prefix frontend run build
python -m playwright install chromium
python tests/parcours_web.py
```

Sur Linux, utiliser `python -m playwright install --with-deps chromium` si les bibliothèques système du navigateur manquent. Voir aussi les guides du [site](frontend/README.md), de [FastAPI](backend/README.md) et de la [soutenance](slides/README.md).
