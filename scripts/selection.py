import numpy as np
import pandas as pd
from xgboost import XGBRegressor

from backend.features_v3 import RATIOS
from backend.preparation_v3 import PreparationV3
from scripts.comparaison import D, RAPPORT
from scripts.enrichissement import CANDIDATS, charger_candidats

GAIN_MINIMUM = 0.3
NOUVEAU = {
    "Coordonnées": ["latitude", "longitude"],
    "Distances": ["dist_centre", "dist_lieu", "dist_plage"],
    "Prix du voisinage": ["voisinage"],
    "Ratios": RATIOS,
    "Surface": ["surface"],
    "Équipements candidats": list(CANDIDATS),
    "Été au Pays Basque": ["ete_basque"],
    "Part de week-end": ["week_end"],
    "Séjour minimum": ["minimum_nights"],
    "Nombre d'annonces de l'hôte": ["calculated_host_listings_count"],
    "Superhost et ancienneté": ["superhost", "hosts_time_as_host_years"],
}
EXISTANT = {
    "Avis et notes": ["number_of_reviews", "review_scores_rating", "review_scores_location",
                      "review_scores_cleanliness", "review_scores_value"],
    "Disponibilité sur un an": ["availability_365"],
}
NON_RETENABLES = {
    "Mois d'arrivée": ["mois"],
    "Délai avant l'arrivée": ["delai"],
    "Nombre total d'équipements": ["nb_equipements"],
}


def arbre():
    return XGBRegressor(n_estimators=400, learning_rate=.05, max_depth=7, min_child_weight=10, subsample=.85,
                        colsample_bytree=.7, tree_method="hist", random_state=42, n_jobs=8)


class Banc:
    def __init__(self, sortie: str = "selection_variables.csv"):
        self.sortie = RAPPORT / sortie
        table = charger_candidats("validation")
        self.mars, self.juin = (table[table.partition == p] for p in ("train", "test"))
        bornes = self.mars.groupby("zone").price.agg(["min", "max"])
        self.usuel = self.juin.price.between(self.juin.zone.map(bornes["min"]), self.juin.zone.map(bornes["max"]))
        self.ecart = np.random.default_rng(0).random(len(self.mars)) < .2
        self.lignes = []

    def ajuster(self, colonnes, donnees):
        preparation = PreparationV3(colonnes)
        algo = arbre().fit(preparation.fit_transform(donnees, donnees.price), np.log(donnees.price))
        return lambda df: np.exp(algo.predict(preparation.transform(df)))

    def mesurer(self, etape, nom, colonnes):
        juin = (self.ajuster(colonnes, self.mars)(self.juin) - self.juin.price).abs()
        controle = self.mars[self.ecart]
        mars = (self.ajuster(colonnes, self.mars[~self.ecart])(controle) - controle.price).abs()
        avec_avis = self.juin.number_of_reviews > 0
        ligne = dict(etape=etape, configuration=nom, variables=len(colonnes), MAE_juin=juin.mean(),
                     MAE_juin_prix_usuels=juin[self.usuel].mean(), MAE_juin_sans_avis=juin[~avec_avis].mean(),
                     MAE_juin_avec_avis=juin[avec_avis].mean(), MAE_controle_mars=mars.mean())
        self.lignes.append(ligne)
        print(f"{etape:12}{nom:44}{len(colonnes):4}  juin {ligne['MAE_juin']:6.2f}  "
              f"usuels {ligne['MAE_juin_prix_usuels']:6.2f}  mars {ligne['MAE_controle_mars']:6.2f}", flush=True)
        pd.DataFrame(self.lignes).to_csv(self.sortie, index=False, float_format="%.2f")
        return ligne


def utile(avant, apres) -> bool:
    return (avant["MAE_juin"] - apres["MAE_juin"] >= GAIN_MINIMUM
            and apres["MAE_controle_mars"] <= avant["MAE_controle_mars"] + GAIN_MINIMUM)


def tri_equipements(banc, colonnes) -> list[str]:
    predire = banc.ajuster(colonnes, banc.mars[~banc.ecart])
    controle = banc.mars[banc.ecart]
    reference = (predire(controle) - controle.price).abs().mean()
    rng = np.random.default_rng(42)
    hausses = {}
    for nom in CANDIDATS:
        melange = controle.assign(**{nom: rng.permutation(controle[nom].to_numpy())})
        hausses[nom] = (predire(melange) - controle.price).abs().mean() - reference
    classement = pd.Series(hausses).sort_values(ascending=False)
    classement.rename("hausse_MAE").to_csv(RAPPORT / "equipements_candidats.csv", index_label="equipement",
                                           float_format="%.3f")
    print(classement.round(3).to_string(), flush=True)
    return classement.index.tolist()


def main():
    banc = Banc()
    base = banc.mesurer("Référence", "Variables du modèle v2", D)
    for nom, colonnes in (NOUVEAU | EXISTANT | NON_RETENABLES).items():
        banc.mesurer("Ajout seul", nom, D + colonnes)

    retenues, courant, restants = list(D), base, dict(NOUVEAU)
    while restants:
        essais = {nom: banc.mesurer("Ascendante", f"+ {nom}", retenues + c) for nom, c in restants.items()}
        essais = {nom: e for nom, e in essais.items() if utile(courant, e)}
        if not essais:
            break
        meilleur = min(essais, key=lambda nom: essais[nom]["MAE_juin"])
        retenues, courant = retenues + restants.pop(meilleur), essais[meilleur]
        print("Retenu :", meilleur, flush=True)

    tous = list(D) + [c for g in NOUVEAU.values() for c in g]
    banc.mesurer("Ablation", "Toutes les variables d'un nouveau logement", tous)
    for nom, colonnes in NOUVEAU.items():
        banc.mesurer("Ablation", f"- {nom}", [c for c in tous if c not in colonnes])

    sans = [c for c in retenues if c not in CANDIDATS]
    ordre = tri_equipements(banc, sans + list(CANDIDATS))
    for n in (0, 4, 8, 12, 16):
        banc.mesurer("Équipements", f"{n} équipements les plus utiles", sans + ordre[:n])
    for nom, colonnes in EXISTANT.items():
        banc.mesurer("Enrichie", f"Sélection + {nom}", retenues + colonnes)


if __name__ == "__main__":
    main()
