"""M3 — Huấn luyện & đánh giá.   Chạy: ml/.venv/bin/python ml/train.py

- So sánh 4 mô hình bằng kiểm tra chéo (cross-validation) 5 phần × lặp 5 lần.
  Mô hình có tham số chỉnh thì GridSearchCV chạy BÊN TRONG mỗi lần chia (nested CV) → điểm không bị "nhìn trộm".
- Chọn mô hình có ROC-AUC trung bình cao nhất, học lại trên cả 226 áo → ml/model.joblib.
- Xác suất "ngoài phần học" (out-of-fold) của từng áo → ml/data/oof.csv (predict.py dùng).
- Yếu tố ảnh hưởng: permutation importance đo trên phần kiểm tra của từng lần chia.
- Thử nghiệm thêm cột tồn kho (nghi rò rỉ đáp án) và kiểm tra trên số bán 6 tuần sau (bản 12/12).
"""
import json
import warnings
from datetime import datetime, timezone
from pathlib import Path

import joblib
import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.dummy import DummyClassifier
from sklearn.ensemble import RandomForestClassifier
from sklearn.inspection import permutation_importance
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import confusion_matrix, f1_score, roc_auc_score
from sklearn.model_selection import GridSearchCV, RepeatedStratifiedKFold, StratifiedKFold, cross_validate
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler
from sklearn.tree import DecisionTreeClassifier

from features import CATEGORICAL, FEATURES, LABELS, NUMERIC

warnings.filterwarnings("ignore", category=UserWarning)
ROOT = Path(__file__).resolve().parent.parent
SEED = 42
SCORING = ["f1", "roc_auc", "accuracy", "precision", "recall"]
INNER = StratifiedKFold(5, shuffle=True, random_state=SEED)
OUTER = RepeatedStratifiedKFold(n_splits=5, n_repeats=5, random_state=SEED)


def pipeline(model, numeric=NUMERIC):
    prep = ColumnTransformer([
        ("cat", OneHotEncoder(handle_unknown="ignore"), CATEGORICAL),
        ("num", StandardScaler(), numeric),
    ])
    return Pipeline([("prep", prep), ("model", model)])


def candidates(numeric=NUMERIC):
    p = lambda m: pipeline(m, numeric)  # noqa: E731
    return {
        "Dummy": p(DummyClassifier(strategy="stratified", random_state=SEED)),
        "LogisticRegression": GridSearchCV(
            p(LogisticRegression(class_weight="balanced", max_iter=2000)),
            {"model__alpha": [100, 10, 1, 0.1]}, scoring="roc_auc", cv=INNER),  # alpha = 1/C (sklearn 1.10 bỏ C)
        "DecisionTree": GridSearchCV(
            p(DecisionTreeClassifier(class_weight="balanced", random_state=SEED)),
            {"model__max_depth": [2, 3, 4, 6], "model__min_samples_leaf": [3, 5, 10]}, scoring="roc_auc", cv=INNER),
        "RandomForest": GridSearchCV(
            p(RandomForestClassifier(class_weight="balanced", n_estimators=200, random_state=SEED, n_jobs=1)),
            {"model__max_depth": [4, None], "model__min_samples_leaf": [2, 5]}, scoring="roc_auc", cv=INNER),
    }


def summary(scores):
    return {k: {"mean": round(float(np.mean(scores[f"test_{k}"])), 3), "std": round(float(np.std(scores[f"test_{k}"])), 3)}
            for k in SCORING}


def out_of_fold(make, X, y):
    """Xác suất của mỗi áo lúc nó nằm ở phần kiểm tra (5 phần, 1 lần chia) + permutation importance."""
    proba = np.zeros(len(y))
    imp = []
    for train, test in StratifiedKFold(5, shuffle=True, random_state=SEED).split(X, y):
        m = make().fit(X.iloc[train], y.iloc[train])
        proba[test] = m.predict_proba(X.iloc[test])[:, 1]
        r = permutation_importance(m, X.iloc[test], y.iloc[test], scoring="roc_auc", n_repeats=10, random_state=SEED)
        imp.append(r.importances_mean)
    return proba, np.mean(imp, axis=0)


def main():
    df = pd.read_csv(ROOT / "ml/data/ao.csv")
    X, y = df[FEATURES], df["bestseller"]
    print(f"{len(df)} áo, {y.sum()} bán chạy ({y.mean():.0%}). Kiểm tra chéo 5 phần × 5 lần:\n")

    results = {}
    for name, model in candidates().items():
        results[name] = summary(cross_validate(model, X, y, cv=OUTER, scoring=SCORING, n_jobs=-1))
        r = results[name]
        print(f"  {name:<19} F1 {r['f1']['mean']:.3f} ± {r['f1']['std']:.3f}   "
              f"ROC-AUC {r['roc_auc']['mean']:.3f} ± {r['roc_auc']['std']:.3f}   accuracy {r['accuracy']['mean']:.3f}", flush=True)

    best = max((n for n in results if n != "Dummy"), key=lambda n: results[n]["roc_auc"]["mean"])
    print(f"\nChọn: {best}")

    # Thử nghiệm: thêm tồn kho / số ngày đã đăng (không dùng ở mô hình chính, xem README)
    experiments = {}
    for extra in ["stock", "days_listed"]:
        cols = NUMERIC + [extra]
        s = summary(cross_validate(candidates(cols)[best], df[CATEGORICAL + cols], y, cv=OUTER, scoring=SCORING, n_jobs=-1))
        experiments[f"+{extra}"] = s
        print(f"  {best} + {extra:<11} ROC-AUC {s['roc_auc']['mean']:.3f} ± {s['roc_auc']['std']:.3f}   F1 {s['f1']['mean']:.3f}")

    make = lambda: candidates()[best]  # noqa: E731
    proba, imp = out_of_fold(make, X, y)
    pred = (proba >= 0.5).astype(int)
    oof = {"f1": round(f1_score(y, pred), 3), "roc_auc": round(roc_auc_score(y, proba), 3),
           "accuracy": round(float((pred == y).mean()), 3)}
    cm = confusion_matrix(y, pred).tolist()
    pd.DataFrame({"slug": df.slug, "probability": proba.round(4), "predicted": pred, "actual": y}).to_csv(
        ROOT / "ml/data/oof.csv", index=False)

    importance = sorted(
        ({"feature": f, "label": LABELS[f], "value": round(float(v), 4)} for f, v in zip(FEATURES, imp)),
        key=lambda d: -d["value"])
    print("\nYếu tố ảnh hưởng (ROC-AUC giảm khi xáo trộn cột):")
    for d in importance:
        print(f"  {d['label']:<22} {d['value']:+.4f}")

    # Kiểm tra trên dữ liệu "tương lai": số bán thêm 31/10 → 12/12 của áo còn trên savani.vn
    fut = df.assign(p=proba, pred=pred).dropna(subset=["sold_6w"])
    future = {
        "n": int(len(fut)),
        "spearman": round(float(fut.p.corr(fut.sold_6w, method="spearman")), 3),
        "median_sold_6w_predicted": float(fut.loc[fut.pred == 1, "sold_6w"].median()),
        "median_sold_6w_other": float(fut.loc[fut.pred == 0, "sold_6w"].median()),
    }
    print(f"\nKiểm tra 6 tuần sau ({future['n']} áo còn bán): Spearman(xác suất, số bán thêm) = {future['spearman']}; "
          f"trung vị bán thêm: đoán bán chạy {future['median_sold_6w_predicted']:g} vs còn lại {future['median_sold_6w_other']:g}")

    final = make().fit(X, y)
    params = {k.replace("model__", ""): v for k, v in getattr(final, "best_params_", {}).items()}
    joblib.dump({"model": final, "features": FEATURES, "name": best}, ROOT / "ml/model.joblib")

    metrics = {
        "trainedAt": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "rows": int(len(df)), "positives": int(y.sum()),
        "label": "top 25% số bán mỗi ngày (bản savani.vn 31/10/2026)",
        "cv": "RepeatedStratifiedKFold 5×5, GridSearchCV lồng bên trong",
        "models": results, "best": best, "bestParams": params,
        "outOfFold": oof, "confusionMatrix": cm,
        "experiments": experiments, "futureCheck": future, "importance": importance,
    }
    (ROOT / "ml/metrics.json").write_text(json.dumps(metrics, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"\nĐã lưu ml/model.joblib, ml/metrics.json, ml/data/oof.csv (tham số: {params})")

    fig = ROOT / "ml/figures"
    fig.mkdir(parents=True, exist_ok=True)
    names = list(results)
    plt.figure(figsize=(6, 3.2))
    x = np.arange(len(names))
    for i, k in enumerate(["f1", "roc_auc"]):
        plt.bar(x + (i - 0.5) * 0.38, [results[n][k]["mean"] for n in names], 0.38,
                yerr=[results[n][k]["std"] for n in names], capsize=3, label=k.upper().replace("_", "-"),
                color=["#999", "#c8102e"][i])
    plt.xticks(x, names, fontsize=8)
    plt.ylim(0, 1)
    plt.title("So sánh mô hình (kiểm tra chéo 5×5)")
    plt.legend()
    plt.tight_layout()
    plt.savefig(fig / "6-so-sanh-mo-hinh.png", dpi=120)
    plt.close()

    imp_sorted = importance[::-1]
    plt.figure(figsize=(6, 4))
    plt.barh([d["label"] for d in imp_sorted], [d["value"] for d in imp_sorted], color="#c8102e")
    plt.axvline(0, color="#555", lw=0.8)
    plt.xlabel("ROC-AUC giảm khi xáo trộn cột")
    plt.title(f"Yếu tố ảnh hưởng — {best}")
    plt.tight_layout()
    plt.savefig(fig / "7-yeu-to-anh-huong.png", dpi=120)
    plt.close()


if __name__ == "__main__":
    main()
