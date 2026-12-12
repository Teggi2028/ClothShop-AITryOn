"""M4 — Xuất kết quả cho web → src/data/ml-predictions.json.   Chạy: ml/.venv/bin/python ml/predict.py (sau train.py)

- 226 áo Savani: xác suất out-of-fold từ train.py (dự đoán lúc áo đó KHÔNG nằm trong dữ liệu học → trung thực).
- Áo admin tự thêm (không có lịch sử bán): đọc prisma/dev.db, dự đoán bằng mô hình đã học, actual = null.
"""
import json
import sqlite3
from pathlib import Path

import joblib
import pandas as pd

from features import FEATURES, product_features

ROOT = Path(__file__).resolve().parent.parent


def db_products():
    """Áo trong DB (kể cả đang ẩn) cùng loại áo và số màu."""
    path = ROOT / "prisma/dev.db"
    if not path.exists():
        return pd.DataFrame()
    with sqlite3.connect(f"file:{path}?mode=ro", uri=True) as con:
        rows = con.execute("""
            SELECT p.slug, c.slug, p.fit, p.sleeve, p.price, p.compareAtPrice, p.material, p.sizes, p.isNew,
                   (SELECT COUNT(*) FROM ProductColor pc WHERE pc.productId = p.id)
            FROM Product p JOIN Category c ON c.id = p.categoryId""").fetchall()
    return pd.DataFrame([
        {"slug": slug, **product_features(cat, fit, sleeve, price, compare, material, n_colors,
                                          len([s for s in (sizes or "").split(",") if s]), is_new)}
        for slug, cat, fit, sleeve, price, compare, material, sizes, is_new, n_colors in rows
    ])


def main():
    bundle = joblib.load(ROOT / "ml/model.joblib")
    metrics = json.loads((ROOT / "ml/metrics.json").read_text(encoding="utf-8"))
    oof = pd.read_csv(ROOT / "ml/data/oof.csv")

    products = {
        r.slug: {"probability": round(float(r.probability), 3), "predicted": bool(r.predicted), "actual": bool(r.actual)}
        for r in oof.itertuples()
    }

    db = db_products()
    extra = db[~db.slug.isin(products)] if len(db) else db
    if len(extra):
        proba = bundle["model"].predict_proba(extra[FEATURES])[:, 1]
        for slug, p in zip(extra.slug, proba):
            products[slug] = {"probability": round(float(p), 3), "predicted": bool(p >= 0.5), "actual": None}

    best = metrics["models"][metrics["best"]]
    out = {
        "trainedAt": metrics["trainedAt"],
        "model": metrics["best"],
        "rows": metrics["rows"],
        "metrics": {
            "f1": best["f1"]["mean"], "f1Std": best["f1"]["std"],
            "auc": best["roc_auc"]["mean"], "aucStd": best["roc_auc"]["std"],
            "accuracy": best["accuracy"]["mean"],
            "baselineF1": metrics["models"]["Dummy"]["f1"]["mean"],
            "baselineAuc": metrics["models"]["Dummy"]["roc_auc"]["mean"],
        },
        "importance": [d for d in metrics["importance"]],
        "products": products,
    }
    path = ROOT / "src/data/ml-predictions.json"
    path.write_text(json.dumps(out, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"{len(products)} áo ({len(extra)} áo admin thêm) → {path.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
