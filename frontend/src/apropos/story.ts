// Résultats montrés sur la page. Ils viennent de documents/modelisation et sont vérifiés par tests/apropos.test.mjs.

/** Le modèle retenu, sur les annonces inédites de septembre. */
export const FINAL = { test: 5_545, median: 32.31, mae: 72.66, r2: 0.224, r2Usual: 0.651, extremes: 41 }

/** Erreur moyenne de chaque modèle sur les mêmes 8 142 annonces de juin, dans sa meilleure version. */
export const MODELS = [
  { name: 'Prix médian', note: 'Simple repère', mae: 130.19 },
  { name: 'Régression simple', note: 'Voyageurs seuls', mae: 119.43 },
  { name: 'Régression multiple', note: '25 variables', mae: 92.22 },
  { name: 'Arbre de décision', note: 'Un seul arbre', mae: 90.67 },
  { name: 'Random Forest', note: "Moyenne d'arbres", mae: 84.46 },
  { name: 'Régression log', note: 'Prix en logarithme', mae: 72.92 },
  { name: 'CatBoost', note: 'Réglé', mae: 68.17 },
  { name: 'XGBoost', note: 'Réglé, retenu', mae: 66.56 },
]

/** Les deux meilleurs, sur juin. Plus petit vaut mieux. */
export const DUEL = [
  { label: 'Écart moyen', unit: '€', xgboost: 66.56, catboost: 68.17 },
  { label: 'Entraînement', unit: 's', xgboost: 5.56, catboost: 29.73 },
  { label: '1 000 estimations', unit: 'ms', xgboost: 11.13, catboost: 9.25 },
]
export const LEAD = { low: 1.02, mean: 1.6, high: 2.15 }
export const SEPTEMBER = { xgboost: 72.66, catboost: 73.47 }
export const SAMPLES = { march: 52_427, june: 8_142, september: 5_545 }
