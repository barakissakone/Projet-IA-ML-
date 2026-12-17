"""Transforme les colonnes en nombres pour les modèles.

Tout ce qui est appris ici vient de l'entraînement et s'enregistre en JSON :
le fichier se relit à l'identique sous Windows, macOS ou Linux.
"""

import numpy as np
import pandas as pd

CATEGORIES = ["zone", "property_type", "room_type"]
# Un quartier peu représenté reste proche du niveau moyen de sa zone.
LISSAGE = 30
SEJOUR_LONG = 28


def cle_quartier(df: pd.DataFrame) -> pd.Series:
    return df["zone"].astype(str) + "|" + df["quartier"].astype(str)


class Preparation:
    def __init__(self, colonnes: list[str]):
        self.colonnes = list(colonnes)
        self.categories: dict[str, list[str]] = {}
        self.quartiers: dict[str, float] = {}

    def _niveaux(self, df: pd.DataFrame, prix: pd.Series) -> dict[str, float]:
        """Écart moyen (en log) entre un quartier et sa zone, à capacité égale."""
        log_prix = np.log(prix)
        groupe = [df["zone"], df["accommodates"].clip(upper=8)]
        ecart = (log_prix - log_prix.groupby(groupe).transform("mean")).groupby(cle_quartier(df))
        return (ecart.sum() / (ecart.size() + LISSAGE)).to_dict()

    def fit(self, df: pd.DataFrame, prix: pd.Series) -> "Preparation":
        self.categories = {
            c: sorted(df[c].unique().tolist()) for c in CATEGORIES if c in self.colonnes
        }
        if "quartier" in self.colonnes:
            self.quartiers = self._niveaux(df, prix)
        return self

    def transform(self, df: pd.DataFrame, niveaux: pd.Series | None = None) -> pd.DataFrame:
        sortie = {}
        for colonne in self.colonnes:
            if colonne in self.categories:
                # La première modalité sert de référence.
                for valeur in self.categories[colonne][1:]:
                    sortie[f"{colonne}={valeur}"] = (df[colonne] == valeur).astype(float)
            elif colonne == "quartier":
                if niveaux is None:
                    niveaux = cle_quartier(df).map(self.quartiers).fillna(0.0)
                sortie["quartier"] = niveaux.astype(float)
            else:
                sortie[colonne] = df[colonne].astype(float)
                if colonne == "nuits":
                    sortie["sejour_long"] = (df["nuits"] >= SEJOUR_LONG).astype(float)
        return pd.DataFrame(sortie, index=df.index)

    def fit_transform(self, df: pd.DataFrame, prix: pd.Series) -> pd.DataFrame:
        """Apprend, puis transforme l'entraînement.

        Le niveau du quartier d'une annonce est calculé sans elle (5 groupes) :
        sinon son propre prix serait caché dans ses variables.
        """
        self.fit(df, prix)
        if "quartier" not in self.colonnes:
            return self.transform(df)
        groupes = np.random.default_rng(42).integers(0, 5, len(df))
        niveaux = pd.Series(0.0, index=df.index)
        for g in range(5):
            autres, ici = groupes != g, groupes == g
            appris = self._niveaux(df[autres], prix[autres])
            niveaux[ici] = cle_quartier(df[ici]).map(appris).fillna(0.0)
        return self.transform(df, niveaux)

    def to_dict(self) -> dict:
        return {"colonnes": self.colonnes, "categories": self.categories, "quartiers": self.quartiers}

    @classmethod
    def from_dict(cls, contenu: dict) -> "Preparation":
        preparation = cls(contenu["colonnes"])
        preparation.categories = contenu["categories"]
        preparation.quartiers = contenu["quartiers"]
        return preparation
