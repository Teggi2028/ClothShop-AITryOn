"""M1 — Làm sạch dữ liệu: mỗi mẫu áo Savani 1 dòng → ml/data/ao.csv.   Chạy: ml/.venv/bin/python ml/prepare.py

Nguồn:
  src/data/products.json                                   loại áo, form, tay áo, giá, chất liệu, màu, size (giống DB)
  Cloth/savani-ao-nam/savani-products.json                 bản 31/10/2026: số đã bán (sole_quantity), ngày đăng, tồn kho
  Cloth/savani-ao-nam/savani-products-2026-12-12.json      bản 12/12/2026: chỉ để tính số bán thêm trong 6 tuần (sold_6w)

Nhãn bestseller = 1 nếu số bán/ngày thuộc 25% cao nhất. Không dùng tổng số bán (áo đăng lâu tự nhiên bán nhiều).
"""
import json
from datetime import datetime, timezone
from pathlib import Path

import pandas as pd

from features import product_features

ROOT = Path(__file__).resolve().parent.parent
SNAPSHOT = datetime(2026, 10, 31, tzinfo=timezone.utc)  # ngày tải bản dữ liệu 31/10
TOP_SHARE = 0.25


def load(path):
    return {p["handle"]: p for p in json.loads(Path(path).read_text(encoding="utf-8"))}


def main():
    shop = json.loads((ROOT / "src/data/products.json").read_text(encoding="utf-8"))
    old = load(ROOT / "Cloth/savani-ao-nam/savani-products.json")
    new_path = ROOT / "Cloth/savani-ao-nam/savani-products-2026-12-12.json"
    new = load(new_path) if new_path.exists() else {}

    rows = []
    for p in shop:
        s = old[p["slug"]]  # handle Savani = slug cửa hàng (khớp 226/226)
        created = datetime.fromisoformat(s["created_at"])
        days = max((SNAPSHOT - created).days, 1)
        sold = int(s["sole_quantity"] or 0)
        later = new.get(p["slug"])
        rows.append({
            "slug": p["slug"],
            **product_features(
                p["category"], p["fit"], p["sleeve"], p["price"], p.get("compareAtPrice"),
                p["material"], len(p["colors"]), len(p["sizes"]), p["isNew"],
            ),
            "stock": sum(max(v.get("inventory_quantity") or 0, 0) for v in s["variants"]),
            "days_listed": days,
            "sold": sold,
            "sold_per_day": round(sold / days, 4),
            # số bán thêm 31/10 → 12/12 (trống nếu Savani đã gỡ áo) — chỉ để kiểm tra, không dùng để học
            "sold_6w": (int(later["sole_quantity"] or 0) - sold) if later else None,
        })

    df = pd.DataFrame(rows)
    cut = df["sold_per_day"].quantile(1 - TOP_SHARE)
    df["bestseller"] = (df["sold_per_day"] > cut).astype(int)
    df["sold_6w"] = df["sold_6w"].astype("Int64")

    out = ROOT / "ml/data/ao.csv"
    out.parent.mkdir(parents=True, exist_ok=True)
    df.to_csv(out, index=False)
    print(f"{len(df)} áo → {out.relative_to(ROOT)}")
    print(f"Ngưỡng bán chạy: > {cut:.3f} cái/ngày → {df.bestseller.sum()} áo bán chạy ({df.bestseller.mean():.0%})")
    print(f"Có số bán 6 tuần: {df.sold_6w.notna().sum()} áo")


if __name__ == "__main__":
    main()
