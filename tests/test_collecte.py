"""Contrôles hors ligne avec deux instantanés synthétiques."""
import csv
import gzip
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from scripts import collecte, fusion


class TestCollecte(unittest.TestCase):
    def setUp(self):
        dossier = tempfile.TemporaryDirectory()
        self.addCleanup(dossier.cleanup)
        self.base = Path(dossier.name)
        self.dest = self.base / "data/processed/listings_fusion.csv.gz"
        (self.base / "data/raw").mkdir(parents=True)
        self.lignes = []
        for i, extrait in enumerate([
            'id,price,accommodates,name\n001,,2,"Appartement,\ncentre"\n',
            'price,id,name,accommodates,price_quote_raw\n$90,001,Studio,2,texte\n',
        ]):
            path = self.base / f"data/raw/{i}.gz"
            with gzip.open(path, "wt", encoding="utf-8", newline="") as out:
                out.write(extrait)
            stats = collecte.verifier(path, None)
            self.lignes.append(["lyon", f"2026-0{i+1}-01", "", path.relative_to(self.base), *stats])
        with (self.base / "data/inventaire.csv").open("w", newline="") as f:
            csv.writer(f).writerows([collecte.CHAMPS, *self.lignes])

    def lancer(self):
        with patch.multiple(fusion, BASE=self.base, DEST=self.dest):
            fusion.fusion()

    def test_alignment_et_historique(self):
        self.lancer()
        with fusion.lire(self.dest) as src:
            rows = list(csv.DictReader(src))
        self.assertEqual([r["id"] for r in rows], ["001", "001"])
        self.assertEqual(rows[0]["name"], "Appartement,\ncentre")
        self.assertEqual(rows[0]["price_quote_raw"], "")
        self.assertEqual(rows[1]["price"], "$90")
        self.assertEqual(rows[1]["date_collecte"], "2026-02-01")
        self.assertEqual(rows[1]["ville"], "lyon")

    def test_archive_modifiee(self):
        (self.base / "data/raw/0.gz").write_bytes(b"erreur")
        with self.assertRaisesRegex(ValueError, "Empreinte"):
            self.lancer()
        self.assertFalse(self.dest.exists())

    def test_inventaire_absent_sans_actualisation(self):
        with patch.object(collecte, "INVENTAIRE", self.base / "absent.csv"):
            with self.assertRaisesRegex(ValueError, "Inventaire absent"):
                collecte.collecte(None, actualiser=False)
