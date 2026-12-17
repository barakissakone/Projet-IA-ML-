"""Statistiques descriptives et figures du rapport IA."""
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import pandas as pd

from scripts.entrainement import RAPPORT, DOSSIER, selection
from backend.features import AMENITY_COLUMNS

NOMS = {"bordeaux": "Bordeaux", "lyon": "Lyon", "paris": "Paris", "pays-basque": "Pays basque"}


def main():
    df = pd.read_csv(DOSSIER / "listings_nettoyes.csv.gz", dtype={"id": str})
    train = df.loc[df.partition == "train"]
    RAPPORT.mkdir(exist_ok=True, parents=True)
    stats = []
    for variable in ["zone", "room_type", "property_type", "accommodates", "bedrooms"]:
        t = train.groupby(variable).price.describe()
        t.index.name = "modalite"
        stats.append(t.reset_index().assign(variable=variable))
    pd.concat(stats).round(2).to_csv(RAPPORT / "descriptif.csv", index=False)
    train.groupby("zone")[AMENITY_COLUMNS].mean().mul(100).round(2).to_csv(
        RAPPORT / "equipements_pct.csv")

    plt.rcParams.update({"axes.spines.top": False, "axes.spines.right": False,
                         "axes.spines.left": False, "font.size": 11,
                         "axes.titleweight": "bold", "axes.titlepad": 18})
    fig, (a, b) = plt.subplots(1, 2, figsize=(12, 4.7), layout="constrained")
    groupes = train.groupby("zone").price
    q = groupes.quantile([.25, .5, .75]).unstack().sort_values(.5)
    for i, (_, ligne) in enumerate(q.iterrows()):
        a.plot([ligne[.25], ligne[.75]], [i, i], lw=7, color="#a8d7ce")
        a.scatter(ligne[.5], i, s=70, color="#085c59", zorder=3)
        a.text(ligne[.5], i+.17, f"{ligne[.5]:.1f} €".replace(".", ","), ha="center")
    a.set(yticks=range(4), yticklabels=[NOMS[k] for k in q.index], ylim=(-.45,3.55),
          xlim=(0,365), title="Médiane et moitié centrale des prix", xlabel="Prix par nuit (€)")
    for zone, groupe in train.loc[train.accommodates <= 8].groupby("zone"):
        t = groupe.groupby("accommodates").price.median()
        b.plot(t.index, t, marker="o", label=NOMS[zone])
    b.legend(frameon=False, fontsize=9)
    b.set(title="Prix médian selon la capacité", xlabel="Voyageurs", ylabel="Prix par nuit (€)")
    fig.suptitle(f"Annonces d’entraînement après filtrage · n = {len(train):,}".replace(",", " "))
    fig.savefig(RAPPORT / "prix.png", dpi=150)
    plt.close(fig)

    scores = pd.read_csv(RAPPORT / "scores.csv")
    choix = selection(scores)
    t = scores.query("zone == 'Ensemble'").pivot(index="modele", columns="phase", values="MAE")
    t = t.sort_values("validation", ascending=False)
    fig, axes = plt.subplots(1, 2, figsize=(11, 4.3), layout="constrained", sharex=True)
    for ax, phase, titre in zip(axes, ["validation","test"], ["Validation de juin", "Test de septembre"]):
        couleurs = ["#08655e" if n == choix else "#9aafbf" for n in t.index]
        barres = ax.barh(t.index, t[phase], color=couleurs, height=.63)
        ax.bar_label(barres, labels=[f"{v:.2f} €".replace(".", ",") for v in t[phase]], padding=5)
        ax.set(title=titre, xlim=(0, t.max().max()*1.34), xlabel="Erreur absolue moyenne (€)")
    fig.suptitle(f"Le modèle retenu en juin apparaît en vert • {choix}")
    fig.savefig(RAPPORT / "comparaison.png", dpi=150)
    plt.close(fig)


if __name__ == "__main__":
    main()
