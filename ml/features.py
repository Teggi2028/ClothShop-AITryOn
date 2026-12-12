"""Đặc trưng (feature) của một mẫu áo — dùng chung cho prepare.py (dữ liệu học) và predict.py (áo trong DB).

Chỉ dùng thông tin mà trang quản trị cũng có (loại, form, tay áo, giá, chất liệu, số màu, số size, hàng mới)
để mô hình dự đoán được cả áo admin tự thêm.
"""
import re

CATEGORICAL = ["category", "fit", "sleeve"]
NUMERIC = [
    "price", "discount_pct", "n_colors", "n_sizes", "is_new",
    "cotton_pct", "polyester_pct", "spandex_pct", "viscose_pct", "modal_pct",
]
FEATURES = CATEGORICAL + NUMERIC

# Nhãn tiếng Việt cho trang admin và hình vẽ
LABELS = {
    "category": "Loại áo", "fit": "Form áo", "sleeve": "Tay áo",
    "price": "Giá bán", "discount_pct": "% giảm giá", "n_colors": "Số màu", "n_sizes": "Số size",
    "is_new": "Hàng mới", "cotton_pct": "% Cotton", "polyester_pct": "% Polyester",
    "spandex_pct": "% Spandex (co giãn)", "viscose_pct": "% Viscose", "modal_pct": "% Modal",
    "stock": "Tồn kho", "days_listed": "Số ngày đã đăng",
}

FIBERS = {"cotton": "cotton", "polyester": "polyester", "spandex": "spandex", "viscose": "viscose", "modal": "modal"}


def fiber_pcts(material: str) -> dict:
    """'48% Viscose 48% Polyester 4% Spandex' → {'viscose_pct': 48, 'polyester_pct': 48, 'spandex_pct': 4, ...}"""
    out = {f"{k}_pct": 0.0 for k in FIBERS}
    text = (material or "").lower().replace("í", "i")  # "Víscose" → "viscose"
    for pct, name in re.findall(r"(\d+(?:[.,]\d+)?)\s*%\s*([a-z]+)", text):
        key = FIBERS.get(name)
        if key:
            out[f"{key}_pct"] += float(pct.replace(",", "."))
    return out


def product_features(category, fit, sleeve, price, compare_at, material, n_colors, n_sizes, is_new) -> dict:
    discount = 1 - price / compare_at if compare_at and compare_at > price else 0.0
    return {
        "category": category, "fit": fit, "sleeve": sleeve,
        "price": float(price), "discount_pct": round(discount * 100, 1),
        "n_colors": int(n_colors), "n_sizes": int(n_sizes), "is_new": int(bool(is_new)),
        **fiber_pcts(material),
    }
