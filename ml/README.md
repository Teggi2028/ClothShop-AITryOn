# Học máy: dự đoán áo bán chạy

Mô hình đoán **một mẫu áo nam có "bán chạy" hay không** chỉ từ thông tin sản phẩm (giá, giảm giá, loại, form, chất liệu,
số màu…). Kết quả hiện ở trang quản trị `/admin/predictions` và trang sửa sản phẩm. Kế hoạch đầy đủ: [../ML-PLAN.md](../ML-PLAN.md).

## Cách chạy
```bash
python3 -m venv ml/.venv                         # môi trường ảo: thư viện riêng cho project, không cần sudo
ml/.venv/bin/pip install -r ml/requirements.txt  # pandas, scikit-learn, matplotlib, joblib (đã ghim phiên bản)
npm run ml:train                                 # prepare → explore → train → predict (~2 phút, máy 12 nhân)
```
Cần thư mục `Cloth/savani-ao-nam/` (dữ liệu gốc, không có trong git). Web chỉ đọc `src/data/ml-predictions.json`, không chạy Python.
Áo admin thêm sau đó: chạy lại `ml/.venv/bin/python ml/predict.py` (vài giây) để có dự đoán.

| File | Việc |
|---|---|
| `features.py` | Đặc trưng dùng chung (dữ liệu học và áo trong DB tính giống nhau) |
| `prepare.py` | JSON Savani + `products.json` → `data/ao.csv` (226 dòng) |
| `explore.py` | Hình 1–5 trong `figures/` |
| `train.py` | So sánh 4 mô hình, chọn mô hình tốt nhất → `model.joblib` (gitignore), `metrics.json`, `data/oof.csv`, hình 6–7 |
| `predict.py` | → `src/data/ml-predictions.json` |

## Dữ liệu và nhãn
- 226 mẫu áo nam savani.vn, tải ngày 31/10/2026. Trường `sole_quantity` = số đã bán.
- Áo đăng lâu tự nhiên bán nhiều → nhãn tính theo **số bán mỗi ngày** = `sole_quantity / số ngày đã đăng`.
  **Bán chạy = top 25%** (> 0,138 cái/ngày → 57 áo).
- Đặc trưng (13): loại áo, form, tay áo, giá, % giảm giá, số màu, số size, hàng mới, % cotton / polyester / spandex / viscose / modal.
  Không dùng số bán (rò rỉ đáp án, *data leakage*).
- Bản tải lại 12/12/2026 (`savani-products-2026-12-12.json`): chỉ còn 114/226 áo cũ (Savani gỡ 112 áo), nên chỉ dùng để
  **kiểm tra trên dữ liệu tương lai**, không dùng làm nhãn.

## Kết quả
Kiểm tra chéo 5 phần × lặp 5 lần (`RepeatedStratifiedKFold`). GridSearchCV chạy **bên trong** mỗi lần chia (nested CV),
nên điểm không bị "nhìn trộm". `class_weight="balanced"` vì lớp bán chạy chỉ 25%.

| Mô hình | F1 | ROC-AUC | Accuracy | Precision | Recall |
|---|---|---|---|---|---|
| Dummy (đoán bừa theo tỉ lệ) | 0,22 ± 0,11 | 0,50 ± 0,07 | 0,65 | 0,25 | 0,20 |
| Logistic Regression | 0,63 ± 0,09 | 0,83 ± 0,07 | 0,78 | 0,54 | 0,77 |
| Decision Tree | 0,62 ± 0,11 | 0,82 ± 0,09 | 0,76 | 0,53 | 0,78 |
| **Random Forest** (chọn) | **0,66 ± 0,09** | **0,88 ± 0,06** | 0,80 | 0,59 | 0,78 |

- Chọn theo ROC-AUC cao nhất (trang admin xếp áo theo xác suất, nên khả năng xếp hạng quan trọng nhất).
  Tham số: 200 cây, `max_depth=None`, `min_samples_leaf=2`.
- Ma trận nhầm lẫn (out-of-fold, ngưỡng 0,5): 45/57 áo bán chạy đoán đúng; 32/169 áo thường bị đoán nhầm là bán chạy.
- **Kiểm tra 6 tuần sau** (114 áo còn bán tới 12/12): tương quan Spearman giữa xác suất và số bán thêm = **0,57**;
  áo được đoán bán chạy bán thêm trung vị **10 cái**, còn lại **2 cái**. Vậy mô hình vẫn đúng hướng trên dữ liệu nó chưa thấy.

### Yếu tố ảnh hưởng (permutation importance: ROC-AUC giảm bao nhiêu khi xáo trộn cột)
1. **Giá bán** (0,072): áo bán chạy rẻ hơn (trung vị 214.500đ so với 347.500đ).
2. **Loại áo** (0,031): polo và áo thun ~46% bán chạy; sơ mi và áo nỉ < 10%.
3. **Số màu** (0,022): áo bán chạy có trung vị 4 màu, áo thường 2 màu.
4. **% giảm giá** (0,017): trung vị giảm 50% so với 30%.
5. Chất liệu và hàng mới ảnh hưởng nhẹ; form áo, % modal gần như không giúp gì.

Lưu ý: đây là **tương quan, không phải nhân quả**. Ví dụ áo bán chạy có thể được Savani làm thêm màu *vì* bán chạy.

### Thử nghiệm thêm
| Thêm cột | ROC-AUC | F1 | Kết luận |
|---|---|---|---|
| (mô hình chính) | 0,876 | 0,66 | |
| + tồn kho | 0,874 | 0,66 | Không giúp; còn nghi rò rỉ (bán nhiều → tồn ít). Không dùng. |
| + số ngày đã đăng | 0,889 | 0,69 | Tốt hơn một chút, nhưng áo admin vừa thêm có số ngày ≈ 0 (khác hẳn dữ liệu học). Không dùng. |

## Hạn chế
- Chỉ 226 dòng nên điểm dao động (độ lệch chuẩn ở bảng trên).
- `sole_quantity` là số Savani công bố, không rõ cách đếm (có thể gồm cả cửa hàng offline).
- Không có lượt xem, quảng cáo, mùa vụ. Số bán 6 tuần gần đây gần như toàn áo giữ nhiệt (mùa đông), mô hình không biết mùa.
- Áo admin thêm được dự đoán bằng mô hình học từ áo Savani, nên chỉ mang tính tham khảo.
- Dữ liệu và ảnh Savani chỉ dùng cho đồ án.
