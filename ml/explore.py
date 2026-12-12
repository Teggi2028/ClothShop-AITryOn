"""M2 — Khám phá dữ liệu (EDA): vẽ hình cho báo cáo → ml/figures/.   Chạy: ml/.venv/bin/python ml/explore.py"""
from pathlib import Path

import matplotlib

matplotlib.use("Agg")  # vẽ ra file, không mở cửa sổ
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd

from features import LABELS, NUMERIC

ROOT = Path(__file__).resolve().parent.parent
FIG = ROOT / "ml/figures"
CATEGORY_VI = {"so-mi": "Sơ mi", "polo": "Polo", "thun": "Áo thun", "ao-ni": "Áo nỉ", "ao-khoac": "Áo khoác"}


def save(name):
    plt.tight_layout()
    plt.savefig(FIG / name, dpi=120)
    plt.close()
    print("  ", name)


def rate_bar(df, col, title, names=None):
    g = df.groupby(col)["bestseller"].agg(["mean", "size"]).sort_values("mean")
    labels = [f"{(names or {}).get(i, i)} ({n})" for i, n in zip(g.index, g["size"])]
    plt.figure(figsize=(6, 3.2))
    plt.barh(labels, g["mean"] * 100, color="#c8102e")
    plt.axvline(df.bestseller.mean() * 100, color="#555", ls="--", lw=1, label="trung bình")
    plt.xlabel("% áo bán chạy")
    plt.title(title)
    plt.legend(loc="lower right")


def main():
    df = pd.read_csv(ROOT / "ml/data/ao.csv")
    FIG.mkdir(parents=True, exist_ok=True)
    print(f"{len(df)} áo, {df.bestseller.sum()} bán chạy. Hình:")

    cut = df.loc[df.bestseller == 1, "sold_per_day"].min()
    plt.figure(figsize=(6, 3.2))
    plt.hist(np.log10(df.sold_per_day + 0.01), bins=30, color="#888")
    plt.axvline(np.log10(cut + 0.01), color="#c8102e", lw=2, label=f"ngưỡng top 25% ({cut:.2f}/ngày)")
    plt.xlabel("log10(số bán mỗi ngày + 0,01)")
    plt.ylabel("số áo")
    plt.title("Phân bố số bán mỗi ngày")
    plt.legend()
    save("1-phan-bo-ban-moi-ngay.png")

    rate_bar(df, "category", "Tỉ lệ bán chạy theo loại áo", CATEGORY_VI)
    save("2-ban-chay-theo-loai.png")
    rate_bar(df, "fit", "Tỉ lệ bán chạy theo form áo")
    save("3-ban-chay-theo-form.png")

    plt.figure(figsize=(6, 3.6))
    for v, c, lab in [(0, "#999", "bình thường"), (1, "#c8102e", "bán chạy")]:
        d = df[df.bestseller == v]
        plt.scatter(d.price / 1000, d.discount_pct, s=18, c=c, alpha=0.7, label=lab)
    plt.xlabel("Giá bán (nghìn đồng)")
    plt.ylabel("% giảm giá")
    plt.title("Giá, giảm giá và áo bán chạy")
    plt.legend()
    save("4-gia-va-giam-gia.png")

    cols = NUMERIC + ["stock", "days_listed", "sold_per_day"]
    corr = df[cols].corr(method="spearman")
    plt.figure(figsize=(7.5, 6.5))
    plt.imshow(corr, cmap="RdBu_r", vmin=-1, vmax=1)
    names = [LABELS.get(c, "Bán/ngày") for c in cols]
    plt.xticks(range(len(cols)), names, rotation=60, ha="right", fontsize=8)
    plt.yticks(range(len(cols)), names, fontsize=8)
    for i in range(len(cols)):
        for j in range(len(cols)):
            plt.text(j, i, f"{corr.iloc[i, j]:.1f}", ha="center", va="center", fontsize=6)
    plt.colorbar(shrink=0.8)
    plt.title("Tương quan (Spearman)")
    save("5-tuong-quan.png")

    print("\nTương quan Spearman với số bán/ngày:")
    print(corr["sold_per_day"].drop("sold_per_day").sort_values().round(2).to_string())


if __name__ == "__main__":
    main()
