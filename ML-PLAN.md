# ML-PLAN — Dự đoán áo bán chạy (phần học máy của đồ án)

> Lập 12/12/2026. Giai đoạn 9 của dự án. Làm theo thứ tự M0 → M6, mỗi bước xong thì commit.

## 1. Mục tiêu
- Mô hình học máy đoán **một mẫu áo có "bán chạy" hay không** từ thông tin sản phẩm (giá, giảm giá, loại, form, chất liệu, số màu…).
- Kết quả hiện trong trang quản trị: trang **`/admin/predictions`** + nhãn nhỏ ở trang sửa sản phẩm.
- Báo cáo trả lời được: mô hình đúng bao nhiêu? **yếu tố nào làm áo bán chạy?** hạn chế là gì?

## 2. Dữ liệu (đã kiểm tra 12/12)
- Nguồn: `Cloth/savani-ao-nam/savani-products.json` (gitignore, tải từ savani.vn ngày 31/10/2026), 226 mẫu áo nam.
- **Nhãn thật:** trường `sole_quantity` = số đã bán (196/226 áo > 0, cao nhất 1.560).
- Nối với DB: `handle` (Savani) = `Product.slug` — khớp cả 226 áo.
- Ngày đăng (`created_at`): 22/05/2025 → 29/10/2026.
- Không dùng đơn hàng trong DB (chỉ là đơn test). Không tự bịa dữ liệu.

## 3. Các bước

### M0 — Môi trường Python (≈ 15 phút)
- Thư mục `ml/` + `ml/requirements.txt`: `pandas`, `scikit-learn`, `matplotlib`, `joblib` (thêm `jupyter` nếu môn yêu cầu notebook).
- Môi trường ảo (virtualenv = thư viện Python riêng cho project, không đụng Python hệ thống): `python3 -m venv ml/.venv` → `ml/.venv/bin/pip install -r ml/requirements.txt`. Đã thử: máy tạo được venv có pip, **không cần sudo**.
- `.gitignore` thêm `/ml/.venv/`.

### M1 — Làm sạch dữ liệu → `ml/data/ao.csv` (≈ 1 buổi)
`ml/prepare.py` đọc JSON, mỗi áo 1 dòng:
| Cột | Cách tính |
|---|---|
| `slug`, `category` | `handle`; loại áo lấy từ `src/data/products.json` (so-mi, polo, thun, ao-ni, ao-khoac) |
| `price`, `discount_pct` | giá nhỏ nhất của các biến thể; `1 − price / compare_at_price` (không có giá gốc = 0) |
| `fit` | tag `kieudang_…` → body / slim / smart / regular / relaxed |
| `cotton_pct`, `polyester_pct`, `spandex_pct` | tách số từ tag `chatlieu_…` |
| `n_colors`, `n_sizes`, `stock` | đếm `options`; tổng `inventory_quantity` |
| `sleeve`, `is_new` | từ products.json / tag `promotag_hangmoive` |
| `days_listed` | 31/10/2026 − `created_at` |
| `sold`, `sold_per_day` | `sole_quantity`; `sold / days_listed` |
| **`bestseller`** (nhãn) | 1 nếu `sold_per_day` thuộc 25% cao nhất, còn lại 0 |

- **Bẫy cần tránh:** áo đăng lâu tự nhiên bán nhiều → gắn nhãn theo `sold_per_day`, KHÔNG theo `sold`. Không đưa `sold`, `sold_per_day` vào đặc trưng (rò rỉ đáp án, *data leakage*). `stock` cũng nghi rò rỉ (bán nhiều → tồn ít) → thử có/không, ghi vào báo cáo.
- Có thể commit `ao.csv` (dữ liệu tổng hợp, giống `products.json`).

### M2 — Khám phá dữ liệu (EDA) (≈ 1 buổi)
`ml/explore.py` (hoặc notebook) → hình trong `ml/figures/`: phân bố `sold_per_day`, bán chạy theo loại áo / form, giá vs bán chạy, ma trận tương quan. Dùng cho báo cáo.

### M3 — Huấn luyện & đánh giá (≈ 1–2 buổi)
`ml/train.py`:
- `Pipeline` + `ColumnTransformer` (`OneHotEncoder` cho cột chữ, `StandardScaler` cho cột số).
- So sánh: `DummyClassifier` (mốc "đoán bừa") · `LogisticRegression` · `DecisionTreeClassifier` · `RandomForestClassifier`.
- 226 dòng → `StratifiedKFold(5)` + `cross_validate` (F1, ROC-AUC, accuracy); chỉnh tham số nhỏ bằng `GridSearchCV`; `class_weight="balanced"` vì lớp 1 chỉ 25%.
- Giải thích: `feature_importances_` / `permutation_importance` → "yếu tố ảnh hưởng".
- Lưu: `ml/model.joblib` (gitignore) + `ml/metrics.json` (điểm từng mô hình).

### M4 — Xuất kết quả cho web (≈ 0.5 buổi)
`ml/predict.py` → **`src/data/ml-predictions.json`** (commit):
```json
{ "trainedAt": "…", "model": "RandomForest", "metrics": { "f1": 0.0, "auc": 0.0 },
  "importance": [{ "feature": "discount_pct", "label": "% giảm giá", "value": 0.0 }],
  "products": { "<slug>": { "probability": 0.72, "predicted": true, "actual": true } } }
```
- Xác suất của 226 áo Savani lấy bằng `cross_val_predict` (dự đoán lúc áo đó **không** nằm trong dữ liệu học → trung thực).
- Áo admin tự thêm (không có lịch sử bán): `predict.py` đọc thẳng `prisma/dev.db` (thư viện `sqlite3` có sẵn của Python), dự đoán bằng mô hình đã học, `actual: null`.
- `package.json`: `"ml:train": "ml/.venv/bin/python ml/train.py && ml/.venv/bin/python ml/predict.py"`.
- Web **không chạy Python** — chỉ đọc file JSON (đơn giản, không phải dựng server Python).

### M5 — Gắn vào trang admin (≈ 1–2 buổi)
- `src/lib/admin/predictions.ts` (server): đọc JSON + nối với `Product` trong DB theo slug.
- Menu `AdminNav.tsx`: thêm mục **"Dự đoán"** (icon `TrendingUp` của lucide-react) — điện thoại thành 5 ô (`grid-cols-5`).
- `/admin/predictions` (gọi `requireAdmin()`):
  - 3 ô số: mô hình đang dùng · F1 · ROC-AUC (kèm ngày huấn luyện).
  - "Yếu tố ảnh hưởng": cột ngang bằng div thuần (giống biểu đồ ở Tổng quan), nhãn tiếng Việt.
  - Bảng áo: ảnh nhỏ, tên + mã, thanh % khả năng bán chạy, Dự đoán vs Thực tế (✓/✗); lọc Tất cả / Đoán bán chạy / Đoán sai / Áo mới thêm; xếp theo %; 20/trang.
- Trang sửa sản phẩm: dòng nhỏ "Khả năng bán chạy: 72%" (không có trong JSON → "Chưa dự đoán — chạy `npm run ml:train`").
- Giữ phong cách admin: ít chữ, nhìn là hiểu.

### M6 — Kiểm tra + báo cáo (≈ 1 buổi)
- `npm run lint` + `npm run build`; xem trang ở 1366 và 375 px.
- `ml/README.md`: cách chạy, bảng điểm các mô hình, hình EDA, hạn chế.

## 4. Còn chờ người dùng quyết (hỏi đầu phiên mới)
1. Môn học yêu cầu gì: bắt buộc Jupyter notebook? thuật toán cụ thể? nộp code riêng hay chỉ báo cáo?
2. Có **tải lại dữ liệu savani.vn hôm nay** không? Trừ với bản 31/10 → số bán trong ~6 tuần, mọi áo cùng khoảng thời gian (nhãn tốt hơn `sold_per_day`). Nếu có: thêm bước M1b, lưu bản mới thành file khác, không ghi đè bản cũ.
3. Ngưỡng "bán chạy": top 25% (đề xuất) hay trên trung vị (50%)?
4. Người dùng tự viết code (trợ lý gợi ý hàm) hay trợ lý viết luôn?

## 5. Hạn chế (ghi vào báo cáo)
- Chỉ 226 dòng → điểm dao động; dùng kiểm tra chéo, nêu độ lệch chuẩn.
- `sole_quantity` là số Savani công bố, không rõ cách họ đếm (có thể gồm cả cửa hàng offline).
- Chỉ có thông tin sản phẩm — không có lượt xem, quảng cáo, mùa vụ → mô hình không thể đúng tuyệt đối.
- Dữ liệu Savani chỉ dùng cho đồ án.
