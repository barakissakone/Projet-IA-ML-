"""Fusion brute des listings Inside Airbnb. Python 3.10+ sans dépendance."""
import csv
import gzip
import hashlib
from collections import Counter
from pathlib import Path

BASE = Path(__file__).resolve().parents[1]
DEST = BASE / "data/processed/listings_fusion.csv.gz"
META = ["ville", "date_collecte"]
csv.field_size_limit(16 * 1024 * 1024)


def lire(path):
    return gzip.open(path, 'rt', encoding='utf-8-sig', newline='')


def fusion():
    with (BASE / "data/inventaire.csv").open(encoding="utf-8", newline="") as stream:
        fichiers = sorted(csv.DictReader(stream), key=lambda r: (r['ville'], r['date']))
    attendus = {(r['ville'], r['date']): int(r['lignes']) for r in fichiers}
    if not fichiers or len(attendus) != len(fichiers):
        raise ValueError("Inventaire vide ou couple ville-date en double")
    # Union ordonnée des schémas, sans inférence de type.
    colonnes = []
    for r in fichiers:
        path = BASE / r['fichier']
        if hashlib.sha256(path.read_bytes()).hexdigest() != r['sha256']:
            raise ValueError(f"Empreinte incorrecte pour {path}")
        with lire(path) as src:
            champs = next(csv.reader(src))
        if set(META).intersection(champs) or len(champs) != len(set(champs)):
            raise ValueError(f"Collision de colonnes pour {path}")
        colonnes.extend(k for k in champs if k not in colonnes)
    DEST.parent.mkdir(parents=True, exist_ok=True)
    tmp = DEST.with_suffix(".part")
    with tmp.open("wb") as raw, gzip.GzipFile(filename="", fileobj=raw, mode="wb",
                                             compresslevel=2, mtime=0) as compressed:
        import io
        with io.TextIOWrapper(compressed, encoding='utf-8', newline='') as out:
            writer = csv.writer(out)
            writer.writerow(META + colonnes)
            for r in fichiers:
                with lire(BASE / r["fichier"]) as src:
                    reader = csv.reader(src, strict=True)
                    header = next(reader)
                    mapping = [header.index(k) if k in header else -1 for k in colonnes]
                    for row in reader:
                        if len(row) != len(header):
                            raise ValueError((r["fichier"], reader.line_num))
                        row.append("")
                        writer.writerow([r["ville"], r["date"]] + [row[i] for i in mapping])
    # Relire entièrement le gzip et comparer chaque effectif à la source.
    compte = Counter()
    with lire(tmp) as src:
        reader = csv.reader(src, strict=True)
        if next(reader) != META + colonnes:
            raise ValueError("En-tête incorrect")
        for row in reader:
            if len(row) != len(META + colonnes):
                raise ValueError(reader.line_num)
            compte[row[0], row[1]] += 1
    if compte != attendus:
        raise ValueError(compte)
    tmp.replace(DEST)
    print(DEST.name, sum(compte.values()), "lignes,", len(META + colonnes), "colonnes")
    print(hashlib.sha256(DEST.read_bytes()).hexdigest())


if __name__ == '__main__':
    fusion()
