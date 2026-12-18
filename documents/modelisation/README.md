# Modélisation

Le [notebook du groupe](../../notebooks/Projet_Air_Airbnb_Groupe12.ipynb) relie les statistiques descriptives au protocole et aux résultats des modèles.

## Reproduire

Utiliser Python 3.12 depuis la racine avec `data/processed/listings_fusion.csv.gz` issu de la [fusion](../Collecte.md).

```sh
python -m scripts.variables         # tables de base
python -m scripts.enrichissement    # variables candidates (1 min)
python -m scripts.selection         # choix des variables (5 min)
python -m scripts.reglage           # hyperparamètres (4 min)
python -m scripts.comparaison_v3    # comparaison sur juin (2 min)
python -m scripts.modele_final_v3   # modèle livré et test de septembre (2 min)
python -m scripts.marche            # page Marché
```

## Protocole

| Étape | Apprentissage | Évaluation |
|---|---|---|
| Réglage des modèles | 80 % de mars | 20 % de mars |
| Choix des variables et du modèle | mars, 52 427 annonces | annonces inédites de juin, 8 142 |
| Mesure finale | mars et juin, 75 468 annonces | annonces inédites de septembre, 5 545 |

Aucune annonce n'est des deux côtés. Décembre 2025 n'a aucun prix : il sert seulement à reconnaître les annonces déjà connues.

## Variables retenues (25)

| Variable | Pourquoi |
|---|---|
| Ville, type de bien, espace loué | structure du marché |
| Voyageurs, chambres, lits, salles de bain | taille du logement |
| 12 équipements | ceux du formulaire |
| Durée du séjour | la plus utile : sans elle, la MAE passe de 70,0 à 85,3 € |
| Quartier, latitude, longitude | −2,0 € ; sans adresse, l'API utilise le centre du quartier |
| Surface | −0,9 € ; lue dans la description (30 % des annonces), facultative |
| Été au Pays Basque | −0,9 € ; seule saison confirmée sur les mêmes annonces (+15 % en juillet, +11 % en août) |

Une fois les coordonnées connues, le quartier et les lits n'apportent presque rien aux arbres. Ils restent : le quartier sert aux régressions et les deux sont déjà demandés au visiteur.

## Variables testées et écartées

Règle fixée avant les essais : au moins 0,30 € de gain sur juin, sans dégrader le contrôle de mars.

| Variable | Raison |
|---|---|
| Distances (centre, lieux touristiques, plages), prix du voisinage | redondants avec les coordonnées |
| 31 autres équipements | 0,24 € de gain au mieux |
| Ratios, part de week-end, séjour minimum, Superhost | gain trop faible ou instable |
| Nombre d'annonces de l'hôte | dégrade juin |
| Avis et notes | gain pour une annonce établie (74,7 → 70,2 €), perte pour une nouvelle (73,9 → 81,9 €) |
| Disponibilité annuelle | utile (−1,9 €), mais inconnue avant la mise en ligne |
| Mois, délai avant l'arrivée | reflètent surtout la première date libre de l'annonce |
| Montants du devis, revenu estimé | **fuite de données** : ils contiennent le prix |

Les détails sont dans `selection_variables.csv`, `selection_descendante.csv` et `equipements_candidats.csv`. Les coordonnées de référence et leurs sources sont dans `backend/reference/lieux.json`.

## Comparaison des modèles

| Modèle | MAE juin | MAE sept. | RMSE sept. | R² sept. |
|---|---:|---:|---:|---:|
| Régression linéaire simple | 119,43 | 117,75 | 406,0 | 0,092 |
| Régression linéaire multiple | 92,22 | 95,26 | 387,1 | 0,175 |
| Régression linéaire multiple (log) | 72,92 | 77,77 | 375,2 | 0,225 |
| Arbre de décision | 90,67 | 81,53 | 381,6 | 0,198 |
| Random Forest | 84,46 | 75,25 | 377,9 | 0,213 |
| XGBoost | 69,44 | 74,12 | 376,4 | 0,219 |
| **XGBoost optimisé, retenu** | **66,56** | 72,66 | 375,3 | 0,224 |
| CatBoost | 68,88 | 74,49 | 376,9 | 0,218 |
| CatBoost optimisé | 68,17 | 73,47 | 375,3 | 0,224 |

Le choix est fait sur juin. L'avance sur CatBoost optimisé est de 1,6 € (intervalle à 95 % : 1,0 à 2,2).

## Avant et après

| | Modèle v2 (CatBoost) | Modèle v3 (XGBoost optimisé) |
|---|---:|---:|
| MAE juin | 72,50 € | **66,56 €** |
| MAE septembre | 77,59 € | **72,66 €** |
| R² septembre | 0,210 | **0,224** |
| MAE septembre, sans 41 prix extrêmes | 63,31 € | **58,53 €** |
| R² septembre, sans 41 prix extrêmes | 0,604 | **0,651** |

## Position inconnue

Pendant l'apprentissage, 15 % des annonces sont placées au centre de leur quartier et 10 % n'ont aucune position. Sur juin, la MAE est de 66,56 € avec l'adresse, 67,78 € avec le quartier seul et 72,77 € sans rien.

### Comparaison sur la même population en septembre

Avec `python -m scripts.evaluation_quartiers`, on recharge le modèle V3 livré et on conserve les caractéristiques de chaque annonce, notamment la durée et les équipements. Seule la localisation change. La valeur de quartier utilise les coordonnées médianes de l’entraînement pour le secteur sélectionné. Une destination sans quartier est évaluée sans position. Les données de la [comparaison agrégée](quartiers_v3.csv) alimentent aussi la page Performances.

| Territoire | Annonces | Destination seule | Quartier ou commune | Coordonnées |
|---|---:|---:|---:|---:|
| Bordeaux | 594 | 46,01 € | 42,18 € | 41,79 € |
| Lyon | 466 | 42,52 € | 39,60 € | 38,77 € |
| Paris | 3 985 | 90,23 € | 81,86 € | 79,66 € |
| Pays basque | 500 | 91,84 € | 85,36 € | 85,11 € |
| Ensemble | 5 545 | 81,63 € | 74,38 € | 72,66 € |

Les colonnes mesurent l’erreur absolue moyenne par nuit. Le gain de 8,89 % se rapporte à la destination seule. Un nouvel entraînement de contrôle sur macOS ARM avec Python 3.12.16 conserve le même choix mais donne une MAE de 66,76 € en juin et de 72,56 € en septembre avec coordonnées. Les scores du site et de la soutenance correspondent au fichier modèle versionné, dont la MAE de septembre a été recalculée à 72,6596 €. Les versions de l’entraînement d’origine figurent dans `models/v3/fiche.json`.

## Couverture

Une annonce semblable a la même ville, le même type, le même espace, les mêmes capacité et nombre de chambres, et une durée proche. Couverture bonne : 100 annonces ou plus ; moyenne : 10 à 99 ; faible : moins de 10. L'écart relatif médian était de 20, 23 et 34 % en juin, mais de 20, 23 et 21 % en septembre : c'est un repère, pas une garantie.

## Limites

- Septembre avait déjà été consulté lors des essais précédents. Aucun choix de la v3 n'en dépend, mais ce n'est plus un test vierge.
- Trois collectes avec prix, de mars à septembre 2026 : aucune saison ne peut être vérifiée sur une année complète. L'été au Pays Basque n'est pas contrôlable sur septembre.
- Au-delà de 600 € la nuit, l'erreur reste forte : le standing n'est pas dans les données.
- Le prix appris est celui affiché, pas celui d'une réservation payée. L'estimation n'est ni garantie ni « optimale ».

## Fichiers du modèle

`models/v3/` contient le modèle (`modele.ubj`), `fiche.json` (préparation, versions, prix de contrôle revérifiés par `tests/test_modele_v3.py`) et `annonces.npz` (annonces comparables). Si ce dossier est absent, l'API revient au modèle v2.

## Annexe : modèle v2, conservé en secours

### Reproduire

Python 3.12, depuis la racine du dépôt, avec `data/listings_fusion.csv` (ou `data/processed/listings_fusion.csv.gz`) :

```sh
python -m scripts.variables      # tables de modélisation
python -m scripts.comparaison    # comparaison sur juin
python -m scripts.modele_final   # test de septembre et enregistrement du modèle
python -m scripts.marche         # statistiques de la page Marché
```

### Séparation des données

| Étape | Apprentissage | Évaluation |
|-------|---------------|------------|
| Validation, pour choisir | mars, 52 427 annonces | nouvelles annonces de juin, 8 142 |
| Test, pour mesurer | mars et juin, 75 468 annonces | nouvelles annonces de septembre, 5 545 |

Aucune annonce n'est des deux côtés. Le script s'arrête si c'est le cas.

### Apport des variables (XGBoost, juin)

| Variables | MAE | MAE, séjours ≤ 7 nuits | R² |
|-----------|----:|----:|---:|
| 15 variables de départ | 91,73 | 83,92 | 0,311 |
| + quartier | 88,91 | 77,39 | 0,333 |
| + durée du séjour | 73,53 | 77,21 | 0,371 |
| + 4 équipements | 72,81 | 76,68 | 0,371 |

- **Quartier** : écart moyen à la zone, à capacité égale, ramené vers zéro quand le quartier a peu d'annonces. Pour une annonce d'entraînement, il est calculé sans elle.
- **Durée** : elle vient des dates du devis, jamais de ses montants. Le gain porte surtout sur les longs séjours, très remisés : sur 7 nuits ou moins, il est presque nul. Le site la calcule avec les dates choisies (30 nuits au plus), ou estime pour 2 nuits sans dates. 
- **Équipements** : lave-vaisselle, jacuzzi, accès à la mer, cheminée. L'apport est faible.

### Choix du modèle (juin) et test (septembre)

| Modèle | MAE juin | MAE sept. | RMSE sept. | R² sept. |
|--------|---------:|----------:|-----------:|---------:|
| Régression linéaire simple (voyageurs) | 119,43 | 117,75 | 406,0 | 0,092 |
| Régression linéaire multiple | 92,97 | 95,64 | 387,1 | 0,175 |
| Régression linéaire multiple (log) | 73,67 | 78,36 | 373,6 | 0,231 |
| Random Forest | 87,69 | 78,62 | 379,8 | 0,205 |
| XGBoost | 72,81 | 77,23 | 377,7 | 0,214 |
| **CatBoost, retenu** | **72,50** | 77,59 | 378,7 | 0,210 |

CatBoost a la plus petite MAE sur juin. En septembre, XGBoost fait 0,4 € de mieux, mais changer de modèle après coup reviendrait à choisir sur le test. Les deux sont pratiquement équivalents.

Sans les prix extrêmes (41 annonces hors des bornes de l'entraînement), CatBoost obtient une MAE de 63,31 € et un R² de 0,604.

| Zone (CatBoost, septembre) | MAE |
|------|----:|
| Lyon | 40,5 |
| Bordeaux | 43,0 |
| Paris | 85,6 |
| Pays Basque | 89,8 |

Détail par modèle et par zone : `validation_juin.csv` et `test_septembre.csv`.

### Régression simple à Lyon et à Paris

Une droite par ville, apprise sur mars et évaluée sur juin :

| Ville | Droite | MAE | R² |
|-------|--------|----:|---:|
| Lyon | prix = 47,5 + 26,7 × voyageurs | 50,60 € | 0,311 |
| Paris | prix = 50,3 + 70,8 × voyageurs | 129,86 € | 0,182 |

Un voyageur de plus va avec environ 27 € de plus à Lyon et 71 € à Paris. Le nombre de voyageurs seul ne suffit pas à prédire le prix, d'où la régression multiple.

### Limites

- Les logements de luxe sont nettement sous-estimés : rien dans les variables ne les distingue.
- Le prix est celui affiché par l'annonce, pas celui d'une réservation payée.
- L'importance d'une variable mesure son utilité pour le modèle, pas un effet de cause.
- Les nouvelles annonces de septembre avaient déjà servi à mesurer les modèles de `scripts/entrainement.py`.

### Fichiers du modèle

`models/v2/` contient le modèle au format natif de CatBoost et `fiche.json` : préparation, versions et dix prix de contrôle, revérifiés par `tests/test_modele_v2.py` sur chaque machine.
