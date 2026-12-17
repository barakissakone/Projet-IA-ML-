import json
import time

import numpy as np
import pandas as pd
from catboost import CatBoostRegressor
from xgboost import XGBRegressor

from backend.features_v3 import COLONNES_V3
from backend.preparation_v3 import PreparationV3
from scripts.comparaison import D, RAPPORT
from scripts.selection import Banc

REGLAGES = RAPPORT / "reglages.json"
XGB = [dict(max_depth=p, min_child_weight=m, learning_rate=a, n_estimators=n, reg_lambda=r, objective=o)
       for p, m, a, n, r, o in [
           (7, 10, .05, 400, 1, "reg:squarederror"), (8, 10, .04, 800, 5, "reg:squarederror"),
           (9, 15, .03, 1200, 5, "reg:squarederror"), (10, 20, .03, 1200, 10, "reg:squarederror"),
           (7, 10, .05, 800, 5, "reg:absoluteerror"), (9, 15, .04, 1000, 5, "reg:absoluteerror")]]
CAT = [dict(depth=p, learning_rate=a, iterations=n, l2_leaf_reg=r, loss_function=o)
       for p, a, n, r, o in [
           (8, .07, 1000, 3, "RMSE"), (8, .07, 2500, 3, "RMSE"), (10, .05, 1500, 5, "RMSE"),
           (8, .07, 2500, 3, "MAE"), (10, .07, 1500, 5, "MAE")]]


def construire(famille: str, parametres: dict):
    if famille == "XGBoost":
        return XGBRegressor(**parametres, subsample=.85, colsample_bytree=.6, tree_method="hist",
                            random_state=42, n_jobs=8)
    return CatBoostRegressor(**parametres, random_seed=42, thread_count=8, verbose=False,
                             allow_writing_files=False)


def main():
    banc = Banc("selection_descendante.csv")
    groupes = {"quartier": ["quartier"], "coordonnées": ["latitude", "longitude"], "durée": ["nuits"],
               "surface": ["surface"], "4 équipements ajoutés en v2": D[-4:], "été basque": ["ete_basque"],
               "lits": ["beds"], "type de bien": ["property_type"]}
    banc.mesurer("Descendante", "Sélection complète", COLONNES_V3)
    for nom, colonnes in groupes.items():
        banc.mesurer("Descendante", f"- {nom}", [c for c in COLONNES_V3 if c not in colonnes])

    appris, controle = banc.mars[~banc.ecart], banc.mars[banc.ecart]
    preparation = PreparationV3(COLONNES_V3)
    x = preparation.fit_transform(appris, appris.price)
    y, xc = np.log(appris.price), preparation.transform(controle)
    lignes, choix = [], {}
    for famille, essais in {"XGBoost": XGB, "CatBoost": CAT}.items():
        for parametres in essais:
            debut = time.time()
            algo = construire(famille, parametres).fit(x, y)
            mae = np.abs(np.exp(algo.predict(xc)) - controle.price).mean()
            lignes.append(dict(famille=famille, MAE_controle_mars=mae, secondes=time.time() - debut, **parametres))
            print(f"{famille:9}{mae:7.2f}  {lignes[-1]['secondes']:5.0f} s  {parametres}", flush=True)
        meilleur = min((r for r in lignes if r["famille"] == famille), key=lambda r: r["MAE_controle_mars"])
        choix[famille] = {k: meilleur[k] for k in essais[0]}
    pd.DataFrame(lignes).to_csv(RAPPORT / "reglages.csv", index=False, float_format="%.3f")
    REGLAGES.write_text(json.dumps(choix, indent=1), encoding="utf-8")
    print(choix)


if __name__ == "__main__":
    main()
