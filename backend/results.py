"""Résultats calculés à l'avance par scripts/marche.py et scripts/modele_final.py."""

import json
from functools import lru_cache
from pathlib import Path

DOSSIER = Path(__file__).resolve().parent / "resultats"


@lru_cache(maxsize=4)
def load_results(name: str) -> dict:
    """Lit un fichier de résultats une seule fois, puis le garde en mémoire."""
    return json.loads((DOSSIER / f"{name}.json").read_text(encoding="utf-8"))
