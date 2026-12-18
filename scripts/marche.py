import json
from itertools import product
from typing import get_args

import numpy as np
import pandas as pd

from backend.schemas import Listing
from scripts.modele_final import RESULTATS
from scripts.pretraitement import FIN, TEST
from scripts.variables import charger

FILTRES = ["zone", "property_type", "room_type"]
MINIMUM = 10
MINIMUM_QUARTIER, QUARTIERS = 30, 8
PAS, PLAFOND = 25, 500


def medianes(t: pd.DataFrame, colonne: str, cle: str) -> list[dict]:
    g = t.groupby(colonne).price.agg(["size", "median"])
    return [{cle: k, "median_price": round(v["median"], 2)} for k, v in g[g["size"] >= MINIMUM].iterrows()]


def quartiers_les_plus_chers(t: pd.DataFrame) -> list[dict]:
    g = t.groupby("quartier").price.agg(["size", "median"])
    g = g[g["size"] >= MINIMUM_QUARTIER].sort_values("median", ascending=False).head(QUARTIERS)
    return [{"key": k, "median_price": round(v["median"], 2), "listings": int(v["size"])} for k, v in g.iterrows()]


def statistiques(table: pd.DataFrame, choix: dict) -> dict | None:
    def selection(sauf: str | None = None):
        t = table
        for colonne, valeur in choix.items():
            if valeur and colonne != sauf:
                t = t[t[colonne] == valeur]
        return t

    t = selection()
    if len(t) < MINIMUM:
        return None
    compte, bords = np.histogram(t.price, bins=np.arange(0, PLAFOND + 1, PAS))
    tranches = [{"from": int(a), "to": int(b), "count": int(n)} for a, b, n in zip(bords[:-1], bords[1:], compte)]
    tranches.append({"from": PLAFOND, "to": None, "count": int(len(t) - compte.sum())})
    q1, mediane, q3 = t.price.quantile([.25, .5, .75])
    return {
        "listings": len(t), "updated_at": table.date_collecte.max().date().isoformat(),
        "median_price": round(mediane, 2), "price_q1": round(q1, 2), "price_q3": round(q3, 2),
        "distribution": tranches,
        "by_zone": medianes(selection("zone"), "zone", "key"),
        "by_property_type": medianes(selection("property_type"), "property_type", "key"),
        "by_accommodates": medianes(t, "accommodates", "accommodates"),
        "by_neighbourhood": quartiers_les_plus_chers(t) if choix["zone"] else [],
    }


def main():
    table = charger("final")
    table = table[table.date_collecte.between(TEST, FIN, inclusive="left") & (table.nuits <= 7)]
    valeurs = [["", *get_args(Listing.model_fields[f].annotation)] for f in FILTRES]
    resultats = {}
    for choix in product(*valeurs):
        stats = statistiques(table, dict(zip(FILTRES, choix)))
        if stats:
            resultats["|".join(choix)] = stats
    RESULTATS.mkdir(exist_ok=True)
    (RESULTATS / "marche.json").write_text(json.dumps(resultats, ensure_ascii=False), encoding="utf-8")
    s = resultats["||"]
    print(len(resultats), "sélections,", s["listings"], "annonces, médiane", s["median_price"], s["by_zone"])


if __name__ == "__main__":
    main()
