# Estimer le prix affiché d’une nuit

**XGBoost obtient une erreur absolue médiane de 46,99 € sur 5 545 annonces inédites.** Son avance en erreur moyenne sur Random Forest reste faible, à 1,25 € par nuit. Le modèle permet une première estimation. Les écarts sur les biens les plus chers limitent sa précision.

## Analyse descriptive

Les statistiques portent sur les 75 468 annonces d’entraînement après [prétraitement](../Pretraitement.md). Chaque annonce compte une fois. Les prix affichés incluent les frais du séjour proposé. Ils ne permettent pas de connaître le montant réellement payé.

![Médianes, intervalles interquartiles et évolution avec la capacité](prix.png)

| Territoire | Annonces | Moyenne | Médiane | Moitié centrale |
|---|---:|---:|---:|---:|
| Bordeaux | 8 277 | 143,80 € | 111 € | 72 à 175 € |
| Lyon | 5 723 | 125,30 € | 105 € | 75 à 149 € |
| Paris | 51 839 | 278,90 € | 205,50 € | 135 à 334 € |
| Pays basque | 9 629 | 227,90 € | 157 € | 106 à 274 € |

Les moyennes arrondies au dixième dépassent les médianes dans les quatre territoires. Des prix élevés tirent la moyenne vers le haut. Cette asymétrie motive les essais sur le logarithme du prix. La capacité est aussi informative. Pour deux voyageurs, le prix médian global atteint 132 €, contre 206,43 € pour quatre.

Les logements entiers dominent avec 67 049 annonces et un prix médian de 185,20 €, contre 102,75 € pour les 7 872 chambres privées. Les 130 chambres partagées sont peu représentées. Les équipements varient aussi avec le territoire. Le stationnement gratuit apparaît dans 81 % des annonces du Pays basque et 5 % à Paris. Ces différences brutes ne mesurent pas l’effet causal de chaque équipement.

Voir les [statistiques par catégorie](descriptif.csv) et les [taux d’équipement](equipements_pct.csv).

## Comparaison temporelle

1. **Validation.** Les 52 427 annonces de mars servent à ajuster les modèles. Les 8 142 nouvelles annonces de juin servent à choisir le modèle. Le script recalcule les seuils et les médianes sur mars uniquement. Les annonces déjà vues sans prix en décembre restent exclues des nouvelles annonces.
2. **Choix.** Le critère principal est l’erreur absolue moyenne en euros (MAE), avec des prédictions strictement positives pour l’API. La régression linéaire directe produit 114 prix nuls ou négatifs en juin. XGBoost obtient la meilleure MAE de validation.
3. **Test.** Chaque candidat est réentraîné sur mars et juin. Le test porte sur les mêmes annonces de septembre, absentes de toutes les collectes antérieures. Les prix extrêmes restent dans le test. Le choix reste celui de juin.

Les 15 variables proviennent du formulaire. Trois catégories sont encodées par indicatrices. Les autres variables décrivent la capacité, les chambres, les lits, les sanitaires et huit équipements. Le modèle de référence prédit la médiane de l’entraînement. La régression linéaire est essayée sur les euros puis sur leur logarithme. Random Forest (120 arbres, 10 observations minimum par feuille) et XGBoost (300 arbres de profondeur maximale 5, taux 0,05) apprennent aussi le logarithme. Le pipeline applique l’exponentielle pour restituer des euros. Les hyperparamètres sont fixes, avec une graine de 42 pour les arbres.

![Comparaison des erreurs absolues moyennes](comparaison.png)

| Modèle | MAE juin | MAE septembre | Erreur absolue médiane septembre | RMSE septembre | R² septembre |
|---|---:|---:|---:|---:|---:|
| Médiane fixe | 130,19 € | 125,22 € | 74,00 € | 429,65 € | −0,017 |
| Régression linéaire | 111,13 € | 105,05 € | 67,01 € | 392,11 € | 0,153 |
| Régression linéaire sur log(prix) | 95,41 € | 94,27 € | 47,75 € | 392,36 € | 0,152 |
| Random Forest | 92,48 € | 92,65 € | 47,07 € | **387,10 €** | **0,175** |
| XGBoost | **91,69 €** | **91,41 €** | **46,99 €** | 389,18 € | 0,166 |

La MAE de XGBoost baisse de 13 % par rapport à la régression linéaire directe. Une partie du gain vient de la transformation logarithmique. La RMSE pénalise davantage les grandes erreurs. Random Forest obtient la meilleure RMSE et le meilleur R², qui mesure la part de variance expliquée par rapport à la moyenne du test. Le faible R² des deux modèles invite à rester prudent.

## Limites par territoire

| Territoire | Test | MAE XGBoost | Erreur absolue médiane |
|---|---:|---:|---:|
| Bordeaux | 594 | 47,51 € | 24,80 € |
| Lyon | 466 | 47,70 € | 27,39 € |
| Paris | 3 985 | 102,80 € | 57,46 € |
| Pays basque | 500 | 93,48 € | 35,69 € |

Paris représente près de 72 % du test. Le prix maximal du test atteint 21 000 € par nuit. Les 55 plus grandes erreurs de XGBoost représentent 21,4 % de la somme des écarts absolus. Seulement 36,8 % des prédictions se situent à moins de 20 % du prix affiché. Les valeurs atypiques méritent une vérification métier. Pour améliorer les estimations, le formulaire pourrait intégrer le quartier et les dates du séjour. Il faudrait ensuite évaluer cette évolution sur une nouvelle collecte.

[Scores complets par territoire et par période](scores.csv)

## Reproduction

Utiliser Python 3.12 depuis la racine du dépôt. Sur macOS, XGBoost peut nécessiter la bibliothèque OpenMP installée avec `brew install libomp`. Les fichiers fusionné et nettoyé sont nécessaires pour reproduire les deux périodes.

```sh
python -m pip install -r requirements.txt
python scripts/collecte.py
python scripts/fusion.py
python -m scripts.pretraitement
python -m scripts.entrainement
python -m scripts.analyse
python -m pytest -q
```

Le script d’entraînement remplace `models/price_model.joblib`. Pour utiliser le modèle fourni, installer les dépendances puis lancer `python -m uvicorn backend.main:app --port 8001`. Redémarrer le serveur après un nouvel entraînement pour vider le cache. L’API accepte les champs du formulaire sur `POST /api/predict`.
