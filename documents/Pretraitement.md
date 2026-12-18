# Préparer les annonces pour le modèle de prix

Depuis la racine du dépôt, après la [fusion](Collecte.md), lancer les commandes suivantes.

```sh
python -m pip install -r requirements.txt
python -m scripts.pretraitement
python -m pytest -q
```

Le script écrit `listings_nettoyes.csv.gz` et `bilan_nettoyage.json` dans `data/processed/`. Les fichiers restent locaux. Les chiffres ci-dessous correspondent aux 16 archives de décembre 2025 à septembre 2026.

## Du fichier brut à la table nettoyée

| Étape | Lignes retirées | Lignes restantes |
|---|---:|---:|
| Fusion | 0 | 397 647 |
| Doublons sur territoire, date et identifiant | 0 | 397 647 |
| Prix absent, illisible ou non positif | 205 475 | 192 172 |
| Catégorie non prise en charge par le formulaire | 6 818 | 185 354 |
| Capacités incompatibles avec les bornes de l’API | 85 | 185 269 |
| Équipements illisibles | 0 | 185 269 |

Le script sélectionne 12 champs bruts. Il conserve les identifiants en texte, convertit les dates, retire le symbole dollar et le séparateur de milliers des prix en euros. Il ne remplace jamais un prix absent. La table de base contient 15 prédicteurs, le prix et 3 colonnes de suivi. Les revenus estimés, montants de devis et informations sur les hôtes sont exclus.

Le formulaire regroupe les appartements en copropriété et les appartements avec services sous `rental unit`, les maisons de ville et de vacances sous `home` et les appart’hôtels et hôtels de charme sous `hotel`. Les autres catégories sans correspondance, par exemple les bateaux, sont écartées. Les équipements reposent sur des motifs textuels anglais. Certains synonymes peuvent donc échapper au recodage. Chaque logement passe par le schéma Listing et la fonction listing_to_row de l’API.

Le texte des sanitaires fournit 70 911 valeurs numériques, avec 0,5 pour « Half-bath ». Un zéro lit est considéré comme inconnu car le formulaire exige au moins un lit. Les médianes par type de chambre et capacité viennent exclusivement de la partition train, avec repli sur la médiane globale de cette partition. Les valeurs sont arrondies au pas du formulaire. Sur toutes les lignes conservées, 9 829 nombres de lits, 11 497 nombres de chambres et 100 nombres de salles de bains sont imputés.

## Construire les jeux de modélisation

| Territoire | train | test | suivi | atypique |
|---|---:|---:|---:|---:|
| Bordeaux | 8 277 | 594 | 11 774 | 168 |
| Lyon | 5 723 | 466 | 8 038 | 116 |
| Paris | 51 839 | 3 985 | 68 916 | 1 057 |
| Pays basque | 9 629 | 500 | 13 991 | 196 |
| Total | 75 468 | 5 545 | 102 719 | 1 537 |

La partition train retient la dernière observation admissible de chaque annonce avant septembre. Par territoire, les prix strictement hors des centiles 1 et 99 calculés sur ces observations passent dans atypique. Ce choix limite le poids des extrêmes mais peut réduire la précision sur les biens rares ou de luxe.

Le test conserve les prix extrêmes et ne comprend que des identifiants absents de tout l’historique brut avant septembre, même des collectes sans prix. La partition suivi regroupe les observations antérieures remplacées et les annonces déjà connues réobservées en septembre. Réserver suivi et atypique à l’analyse. Les prix de décembre manquent intégralement, ce qui empêche une comparaison sur quatre saisons.

```python
import pandas as pd
from backend.features import FEATURE_COLUMNS

df = pd.read_csv("data/processed/listings_nettoyes.csv.gz", dtype={"id": "string"})
train = df.loc[df.partition == "train"]
test = df.loc[df.partition == "test"]
assert set(train.id).isdisjoint(test.id)
X_train, y_train = train[FEATURE_COLUMNS], train.price
X_test, y_test = test[FEATURE_COLUMNS], test.price
```

Choisir les hyperparamètres par validation interne sur train. Pour une validation stricte, recalculer les médianes et les seuils dans chaque pli à partir des données avant imputation. Encoder les trois catégories dans le pipeline du modèle. Réserver test à l’évaluation finale et comparer les erreurs par territoire, car Paris représente près de 72 % du test.


## Enrichissement pour le modèle V3

Le nettoyage commun fixe la période du 1er décembre 2025 inclus au 1er octobre 2026 exclu. La validation coupe la série au 1er juin et s’arrête avant septembre. Le test commence le 1er septembre. Une collecte ultérieure ne change donc pas la période de référence.

Les scripts `variables.py` et `enrichissement.py` complètent la base de 15 variables pour fournir les 25 entrées de V3. Ils ajoutent le quartier, la durée du séjour, quatre équipements, la latitude, la longitude, la surface et l’indicateur d’été au Pays basque. Les essais de recodage par fréquence et de filtrage interquartile du notebook restent séparés de cette préparation. Les statistiques de quartier sont apprises hors du groupe de chaque annonce.
