"""Préparation des colonnes du modèle v3.

Reprend la préparation du modèle v2 et ajoute le niveau de prix du voisinage et
la gestion des informations facultatives (surface inconnue, par exemple).
"""

import numpy as np
import pandas as pd
from sklearn.neighbors import BallTree

from backend.preparation import CATEGORIES, Preparation

VOISINS = 30
PLIS = 5


class PreparationV3(Preparation):
    def __init__(self, colonnes: list[str], completer: bool = False):
        super().__init__(colonnes)
        # Une régression linéaire refuse les cases vides : on met la médiane et un témoin.
        self.completer = completer
        self.medianes: dict[str, float] = {}
        self.references: dict[str, list[float]] = {}
        self.voisinage: dict[str, dict[str, list[float]]] = {}
        self._arbres: dict[str, BallTree] = {}

    @staticmethod
    def _ecarts(df: pd.DataFrame, prix: pd.Series) -> pd.Series:
        """Écart en log entre le prix d'une annonce et celui de sa zone, à capacité et type égaux."""
        log_prix = np.log(prix)
        groupe = [df["zone"], df["room_type"], df["accommodates"].clip(upper=8)]
        return log_prix - log_prix.groupby(groupe).transform("mean")

    @staticmethod
    def _points(df: pd.DataFrame, prix: pd.Series) -> dict:
        ecarts = PreparationV3._ecarts(df, prix)
        return {zone: {"lat": df.loc[i, "latitude"].round(5).tolist(),
                       "lon": df.loc[i, "longitude"].round(5).tolist(),
                       "ecart": ecarts[i].round(4).tolist()}
                for zone, i in df.groupby("zone").groups.items()}

    @staticmethod
    def _arbre(points: dict) -> BallTree:
        return BallTree(np.radians(np.column_stack([points["lat"], points["lon"]])), metric="haversine")

    @staticmethod
    def _niveau_local(df: pd.DataFrame, voisinage: dict, arbres: dict) -> pd.Series:
        """Écart moyen des annonces d'entraînement les plus proches."""
        sortie = pd.Series(0.0, index=df.index)
        for zone, i in df.groupby("zone").groups.items():
            if zone in voisinage:
                ecarts = np.asarray(voisinage[zone]["ecart"])
                k = min(VOISINS, len(ecarts))
                proches = arbres[zone].query(np.radians(df.loc[i, ["latitude", "longitude"]]),
                                             k=k, return_distance=False)
                sortie[i] = ecarts[proches].mean(axis=1)
        return sortie

    def _relier(self) -> None:
        self._arbres = {zone: self._arbre(points) for zone, points in self.voisinage.items()}

    def fit(self, df: pd.DataFrame, prix: pd.Series) -> "PreparationV3":
        super().fit(df, prix)
        numeriques = [c for c in self.colonnes if c in df and c not in (*CATEGORIES, "quartier")]
        vides = df[numeriques].isna().any()
        self.medianes = {c: float(df[c].median()) for c in numeriques if vides[c]}
        if "voisinage" in self.colonnes:
            self.voisinage = self._points(df, prix)
            self._relier()
        return self

    def transform(self, df: pd.DataFrame, niveaux: pd.Series | None = None,
                  voisinage: pd.Series | None = None) -> pd.DataFrame:
        if "voisinage" in self.colonnes:
            if voisinage is None:
                voisinage = self._niveau_local(df, self.voisinage, self._arbres)
            df = df.assign(voisinage=voisinage)
        sortie = super().transform(df, niveaux)
        if self.completer:
            for colonne, mediane in self.medianes.items():
                sortie[f"{colonne}_inconnu"] = sortie[colonne].isna().astype(float)
                sortie[colonne] = sortie[colonne].fillna(mediane)
        return sortie

    def fit_transform(self, df: pd.DataFrame, prix: pd.Series) -> pd.DataFrame:
        """Apprend, puis transforme l'entraînement sans jamais montrer à une annonce son propre prix."""
        self.fit(df, prix)
        plis = np.random.default_rng(42).integers(0, PLIS, len(df))
        niveaux = pd.Series(0.0, index=df.index)
        voisinage = pd.Series(0.0, index=df.index)
        for pli in range(PLIS):
            autres, ici = plis != pli, plis == pli
            if "quartier" in self.colonnes:
                appris = self._niveaux(df[autres], prix[autres])
                cle = df.loc[ici, "zone"].astype(str) + "|" + df.loc[ici, "quartier"].astype(str)
                niveaux[ici] = cle.map(appris).fillna(0.0)
            if "voisinage" in self.colonnes:
                points = self._points(df[autres], prix[autres])
                arbres = {zone: self._arbre(p) for zone, p in points.items()}
                voisinage[ici] = self._niveau_local(df[ici], points, arbres)
        return self.transform(df, niveaux, voisinage)

    def to_dict(self) -> dict:
        return super().to_dict() | {"completer": self.completer, "medianes": self.medianes,
                                    "voisinage": self.voisinage}

    @classmethod
    def from_dict(cls, contenu: dict) -> "PreparationV3":
        preparation = super().from_dict(contenu)
        preparation.completer = contenu["completer"]
        preparation.medianes = contenu["medianes"]
        preparation.voisinage = contenu["voisinage"]
        preparation._relier()
        return preparation
