import json

from backend import quartiers
from scripts.pretraitement import DOSSIER
from scripts.variables import charger

SORTIE = DOSSIER.parents[1] / "frontend/src/quartiers.json"
ARRONDISSEMENTS = [
    "Louvre", "Bourse", "Temple", "Hôtel-de-Ville", "Panthéon", "Luxembourg", "Palais-Bourbon", "Élysée",
    "Opéra", "Entrepôt", "Popincourt", "Reuilly", "Gobelins", "Observatoire", "Vaugirard", "Passy",
    "Batignolles-Monceau", "Buttes-Montmartre", "Buttes-Chaumont", "Ménilmontant"]


def libelle(zone: str, nom: str) -> str:
    if zone == "paris" and nom in ARRONDISSEMENTS:
        rang = ARRONDISSEMENTS.index(nom) + 1
        return f"{rang}{'er' if rang == 1 else 'e'}, {nom}"
    return quartiers.libelle(nom)


def main():
    table = charger("final")
    train = table[table.partition == "train"]
    quartiers = {}
    for zone, groupe in train.groupby("zone"):
        options = [{"value": nom, "label": libelle(zone, nom)} for nom in groupe.quartier.unique()]
        rang = {nom: i for i, nom in enumerate(ARRONDISSEMENTS)}
        options.sort(key=lambda o: (rang.get(o["value"], 0) if zone == "paris" else 0, o["label"]))
        quartiers[zone] = options
    SORTIE.write_text(json.dumps(quartiers, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print({z: len(q) for z, q in quartiers.items()})


if __name__ == "__main__":
    main()
