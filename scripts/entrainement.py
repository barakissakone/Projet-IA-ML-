"""Depuis la racine du dépôt, lancer python -m scripts.entrainement."""
import joblib
import numpy as np
import pandas as pd
from sklearn.compose import ColumnTransformer, TransformedTargetRegressor
from sklearn.dummy import DummyRegressor
from sklearn.ensemble import RandomForestRegressor
from sklearn.linear_model import LinearRegression
from sklearn.metrics import (mean_absolute_error, median_absolute_error, r2_score,
                             root_mean_squared_error)
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import OneHotEncoder
from xgboost import XGBRegressor

from backend.features import FEATURE_COLUMNS
from scripts.pretraitement import COLONNES, DOSSIER, TEST, VALIDATION, nettoyer

RACINE = DOSSIER.parents[1]
RAPPORT = RACINE / "documents/ia"
MODELE = RACINE / "models/price_model.joblib"
CATEGORIES = ["zone", "property_type", "room_type"]


def candidats():
    """Même encodage pour tous. Le logarithme limite le poids des prix élevés."""
    algos = {
        "Médiane": DummyRegressor(strategy="median"),
        "Linéaire": LinearRegression(),
        "Linéaire log": LinearRegression(),
        "Random Forest": RandomForestRegressor(
            n_estimators=120, min_samples_leaf=10, max_features=.8,
            random_state=42, n_jobs=4),
        "XGBoost": XGBRegressor(
            n_estimators=300, learning_rate=.05, max_depth=5, min_child_weight=10,
            subsample=.85, colsample_bytree=.9, tree_method="hist",
            random_state=42, n_jobs=4),
    }
    for nom, algo in algos.items():
        enc = ColumnTransformer([
            ("categories", OneHotEncoder(drop="first", handle_unknown="ignore",
                                         sparse_output=False), CATEGORIES)
        ], remainder="passthrough")
        if nom not in ("Médiane", "Linéaire"):
            algo = TransformedTargetRegressor(regressor=algo, func=np.log, inverse_func=np.exp)
        yield nom, make_pipeline(enc, algo)


def separer(df):
    train = df.loc[df.partition == "train"]
    test = df.loc[df.partition == "test"]
    if train.empty or test.empty or pd.concat([train.id, test.id]).duplicated().any():
        raise ValueError("Partitions vides ou identifiants répétés")
    if train.date_collecte.max() >= test.date_collecte.min():
        raise ValueError("Ordre temporel invalide")
    return train, test


def scores(y, pred):
    return dict(n=len(y), MAE=mean_absolute_error(y, pred),
                MedAE=median_absolute_error(y, pred),
                RMSE=root_mean_squared_error(y, pred), R2=r2_score(y, pred),
                non_positifs=int((pred <= 0).sum()))


def comparer(df, phase, choix=None):
    train, test = separer(df)
    print(phase, len(train), len(test), flush=True)
    lignes = []
    for nom, modele in candidats():
        modele.fit(train[FEATURE_COLUMNS], train.price)
        pred = pd.Series(modele.predict(test[FEATURE_COLUMNS]), index=test.index)
        for zone, groupe in [("Ensemble", test), *test.groupby("zone")]:
            lignes.append(dict(phase=phase, modele=nom, zone=zone, apprentissage=len(train),
                               **scores(groupe.price, pred.loc[groupe.index])))
        if nom == choix:
            if not np.isfinite(pred).all() or (pred <= 0).any():
                raise ValueError("Prédictions incompatibles avec l’API")
            MODELE.parent.mkdir(exist_ok=True)
            joblib.dump(modele, MODELE, compress=3)
            np.testing.assert_allclose(joblib.load(MODELE).predict(test[FEATURE_COLUMNS]), pred)
    return pd.DataFrame(lignes)


def selection(resultats):
    admissibles = resultats.query(
        "phase == 'validation' and zone == 'Ensemble' and non_positifs == 0")
    return admissibles.nsmallest(1, "MAE").iloc[0].modele


def main():
    RAPPORT.mkdir(parents=True, exist_ok=True)
    # Recalculer les imputations et centiles sans aucune donnée de juin ou septembre
    # dans l'apprentissage de validation.
    brut = pd.read_csv(DOSSIER / "listings_fusion.csv.gz", dtype="string", usecols=COLONNES)
    avant = brut[brut.date_collecte < TEST]
    validation, _ = nettoyer(avant, debut_test=VALIDATION, fin=TEST)
    juin = comparer(validation, "validation")
    choix = selection(juin)
    print("Sélection avant le test", choix, flush=True)
    final = pd.read_csv(DOSSIER / "listings_nettoyes.csv.gz", dtype={"id": str},
                        parse_dates=["date_collecte"])
    septembre = comparer(final, "test", choix)
    resultats = pd.concat([juin, septembre], ignore_index=True)
    resultats.to_csv(RAPPORT / "scores.csv", index=False, float_format="%.6f")
    (RAPPORT / "modele.txt").write_text(choix + "\n", encoding="utf-8")
    print(resultats.query("zone == 'Ensemble'").round(3).to_string(index=False))


if __name__ == "__main__":
    main()
