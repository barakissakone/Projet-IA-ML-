# Collecte et fusion des annonces

Clément transmet à Marcel le fichier data/processed/listings_fusion.csv.gz. Le périmètre couvre les annonces détaillées des quatre territoires français publiées sur [Inside Airbnb](https://insideairbnb.com/get-the-data/) au 17 décembre 2026. Les fichiers de calendrier et de commentaires ont une granularité différente et ne font pas partie de cette table.

## Lire les données sans décompresser le fichier

Le CSV utilise UTF-8 et la virgule comme séparateur. Les descriptions peuvent contenir des retours à la ligne. Les identifiants longs doivent rester des chaînes de caractères. Pour une première vérification avec pandas, lire uniquement les colonnes utiles.

```python
import pandas as pd
df = pd.read_csv("data/processed/listings_fusion.csv.gz", dtype="string", keep_default_na=False,
                 usecols=["ville", "date_collecte", "id", "price"])
print(df.groupby(["ville", "date_collecte"]).size())
print(df.duplicated(["ville", "date_collecte", "id"]).sum())
```

| Territoire | Archives | Observations |
|---|---:|---:|
| Bordeaux | 4 | 43 282 |
| Lyon | 4 | 32 721 |
| Paris | 4 | 274 948 |
| Pays basque français | 4 | 46 696 |
| Total | 16 | 397 647 |

Le fichier contient 90 colonnes source et 2 colonnes de provenance. La colonne ville identifie le territoire du catalogue. date_collecte indique la date du répertoire source au format AAAA-MM-JJ. La colonne last_scraped reste disponible pour la date de collecte propre à chaque ligne. Le couple ville et date_collecte permet de retrouver le fichier dans data/inventaire.csv via ville et date.

## Points de vigilance pour le travail en équipe

- **Marcel** peut contrôler les doublons sur ville, date_collecte et id. Une même annonce suivie à plusieurs dates apporte une information temporelle. Les 115 336 lignes de décembre 2025 ont un prix vide. Les cinq champs price_quote_* absents du schéma de décembre sont laissés vides. Aucun filtrage ni remplacement des valeurs brutes n’a été appliqué.
- **L’équipe de modélisation** peut conserver id et date_collecte pour construire les partitions puis les écarter des prédicteurs. Pour simuler une nouvelle annonce, tester sur septembre avec des identifiants absents des vagues antérieures. Exclure les champs price_quote_* et les revenus estimés susceptibles de révéler le prix. Ajuster les imputations et seuils uniquement sur l’entraînement. Comparer les modèles sur les mêmes annonces avec l’erreur absolue moyenne et médiane par territoire. Conserver un test final indépendant du choix des modèles.

## Reproduire la fusion

Depuis la racine du dépôt, utiliser Python 3.12.

```sh
python -m pip install requests
python scripts/collecte.py
python scripts/fusion.py
```

La première commande Python après installation vérifie ou télécharge les fichiers d’origine. L’option --actualiser de collecte.py recherche aussi les nouvelles publications du catalogue. La fusion vérifie les empreintes SHA-256, aligne les colonnes par nom et relit le fichier produit pour contrôler les effectifs par ville et date. Les fichiers bruts et fusionnés restent hors du suivi Git. Pour le partage public, privilégier les scripts et le lien vers la source.

Les archives se trouvent dans `data/raw/<ville>/<date>/listings.csv.gz`. Pour vérifier la fusion hors ligne, exécuter `python -m unittest discover -s tests -p test_collecte.py`.

Le dépôt conserve les 16 lignes de `data/inventaire.csv` avec leurs empreintes. En son absence, la commande standard s’arrête. Pour reproduire l’expérience, restaurer le fichier versionné. Pour rechercher volontairement de nouvelles dates, lancer `python scripts/collecte.py --actualiser` et examiner les ajouts avant de refusionner. La période d’évaluation reste ensuite fixée dans `scripts/pretraitement.py`.
