import json
from pathlib import Path

import numpy as np
import pandas as pd

from backend import comparables

SORTIE = Path("frontend/src/apropos/carte.json")
COLONNES = 74
MINIMUM = 3


def carte() -> dict:
    table = comparables.annonces()
    table = table[table.latitude.notna() & (table.nuits <= 7)]
    sortie = {}
    for zone, groupe in table.groupby("zone"):
        echelle = np.cos(np.radians(groupe.latitude.median()))
        x, y = groupe.longitude * echelle, -groupe.latitude
        (gauche, droite), (haut, bas) = x.quantile([.004, .996]), y.quantile([.004, .996])
        garde = x.between(gauche, droite) & y.between(haut, bas)
        pas = max(droite - gauche, bas - haut) / COLONNES
        ligne = ((y[garde] - haut) / (pas * .866)).round().astype(int)
        colonne = ((x[garde] - gauche) / pas - (ligne % 2) / 2).round().astype(int)
        cases = groupe[garde].groupby([ligne.rename("l"), colonne.rename("c")]).price.agg(["size", "median"])
        cases = cases[cases["size"] >= MINIMUM].reset_index()
        cx, cy = cases.c + (cases.l % 2) / 2, cases.l * .866
        largeur, hauteur = cx.max() - cx.min(), cy.max() - cy.min()
        cote = max(largeur, hauteur)
        rang = cases["median"].rank(pct=True)
        points = np.column_stack([
            ((cx - cx.min() + (cote - largeur) / 2) / cote * 1000).round(),
            ((cy - cy.min() + (cote - hauteur) / 2) / cote * 1000).round(),
            (rang * 9).round(),
            np.clip(np.log2(cases["size"]), 1, 7).round(),
        ]).astype(int)
        sortie[zone] = {"annonces": int(cases["size"].sum()), "points": points.ravel().tolist()}
        print(zone, len(cases), "points", sortie[zone]["annonces"], "annonces")
    return sortie


if __name__ == "__main__":
    texte = json.dumps(carte(), separators=(",", ":"))
    SORTIE.write_text(texte + "\n", encoding="utf-8")
    print(len(texte) // 1024, "Ko")
