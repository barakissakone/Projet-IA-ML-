"""Libellés publics des quartiers et clés d'origine des modèles V2 et V3."""

import unicodedata

# Certaines lettres accentuées ont disparu des libellés de la métropole bordelaise.
LIBELLES = {
    "Ambars-et-Lagrave": "Ambarès-et-Lagrave", "Ambs": "Ambès",
    "Artigues-Prs-Bordeaux": "Artigues-près-Bordeaux", "Beaudsert": "Beaudésert",
    "Bgles": "Bègles", "Caudran": "Caudéran", "Centre ville (Merignac)": "Centre ville (Mérignac)",
    "La Glacire": "La Glacière", "La Paillre-Compostelle": "La Paillère-Compostelle",
    "Le Taillan-Mdoc": "Le Taillan-Médoc", "Nansouty - Saint Gens": "Nansouty - Saint Genès",
    "Palmer-Gravires-Cavailles": "Palmer-Gravières-Cavaillès", "Nos": "Noès",
    "Saint-Aubin-de-Mdoc": "Saint-Aubin-de-Médoc", "Saint-Mdard-en-Jalles": "Saint-Médard-en-Jalles",
}


def libelle(nom: str) -> str:
    if "Ã" in nom:
        try:
            nom = nom.encode("latin-1").decode("utf-8")
        except UnicodeError:
            pass
    nom = unicodedata.normalize("NFC", nom.strip())
    return LIBELLES.get(nom, nom)


def catalogue(zone: str, fiche: dict) -> dict[str, str]:
    """Dans chaque zone, relier les libellés lisibles aux valeurs apprises.

    En V3, certains secteurs rares ont un centre mais aucun effet de quartier
    estimé après le masquage des positions. Leur centre reste utilisable.
    """
    cles = fiche.get("centres") or fiche["preparation"]["quartiers"]
    return {libelle(nom): nom for cle in cles
            for territoire, _, nom in [cle.partition("|")]
            if territoire == zone and nom and nom not in {"nan", "None", "<NA>"}}


def resoudre(nom: str | None, options: dict[str, str]) -> str | None:
    if not nom:
        return None
    recherche = libelle(nom).casefold()
    return next((brut for label, brut in options.items() if label.casefold() == recherche), None)
