import pandas as pd

from backend.features import FEATURE_COLUMNS
from scripts.pretraitement import nettoyer, equipements


def annonce(ident, date="2026-03-25", **valeurs):
    base = dict(id=ident, date_collecte=date, ville="lyon", room_type="Entire home/apt",
                property_type="Entire condo", accommodates=2, bedrooms=1, beds=2,
                bathrooms=None, bathrooms_text="Shared half-bath", price="$1,234.50",
                amenities='["Central air conditioning","Wifi","Kitchen","Free washer – In unit"]')
    return {**base, **valeurs}


def test_types_et_doublons():
    a = annonce("001")
    d, bilan = nettoyer(pd.DataFrame([a, a, annonce("001", "2026-06-22")]))
    assert bilan["doublons"] == 1
    assert list(d.partition) == ["suivi", "train"]
    assert d.columns[4:].tolist() == FEATURE_COLUMNS
    r = d.iloc[0]
    assert r.id == "001" and r.price == 1234.5 and r.bathrooms == .5
    assert r.property_type == "rental unit"
    assert r["Air conditioning"] == r.Kitchen == r.Washer == 1


def test_separation_et_imputation():
    d, bilan = nettoyer(pd.DataFrame([
        annonce("ancien", price=None), annonce("ancien", "2026-09-17"),
        annonce("train"), annonce("nouveau", "2026-09-17", beds=0, bedrooms=None),
        annonce("cher", "2026-09-17", beds=12, price="$90,000"),
        annonce("invalide", accommodates=17), annonce("autre", property_type="Boat")
    ]))
    r = d.set_index("id")
    assert bilan["prix_absent_ou_invalide"] == 1
    assert bilan["capacites_hors_limites"] == bilan["categories_hors_application"] == 1
    assert r.loc["ancien", "partition"] == "suivi"
    assert r.loc["nouveau", "beds"] == 2 and r.loc["nouveau", "bedrooms"] == 1
    assert r.loc["cher", "price"] == 90000 and r.loc["cher", "partition"] == "test"


def test_extremes_entrainement():
    d, _ = nettoyer(pd.DataFrame([annonce(str(i), price=str(i)) for i in range(1, 102)]))
    assert set(d.loc[d.partition.eq("atypique"), "price"]) == {1, 101}


def test_equipements():
    assert equipements('["Dishwasher","Pool table","Paid parking"]') == []
    assert equipements("incorrect") is None


def test_periodes_figees():
    historique = pd.DataFrame([
        annonce("ancien", "2025-11-30"), annonce("mars"), annonce("juin", "2026-06-22"),
        annonce("sept", "2026-09-20"), annonce("sept", "2026-12-03", price="50"),
        annonce("futur", "2026-10-01")
    ])
    d, bilan = nettoyer(historique)
    assert bilan["hors_periode"] == 3
    assert list(d.id) == ["mars", "juin", "sept"]
    assert d.query("partition == 'test'").price.iloc[0] == 1234.5
    juin, _ = nettoyer(historique, debut_test="2026-06-01", fin="2026-09-01")
    assert list(juin.id) == ["mars", "juin"]
    assert list(juin.partition) == ["train", "test"]
