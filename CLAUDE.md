# CLAUDE.md — AURA Fashion (ClothShop-AITryOn)

Đồ án: web bán **áo nam** (226 mẫu áo thật lấy từ savani.vn, chỉ dùng cho đồ án), có phòng thử đồ bằng AI,
AI gợi ý áo, trang quản trị. Không kinh doanh thật. Người dùng mới dùng Linux → giải thích lệnh trước khi chạy.

**Đọc trước khi làm:** [CONTEXT.md](CONTEXT.md) (tiến độ, bẫy đã gặp) · [ML-PLAN.md](ML-PLAN.md) + [ml/README.md](ml/README.md) (học máy)
· [PLAN.md](PLAN.md) (lộ trình) · [BRAND.md](BRAND.md) (giao diện).
Next.js 16 khác bản cũ: đọc `node_modules/next/dist/docs/` trước khi viết code Next (xem AGENTS.md).

## Công nghệ
Next.js 16.4.6 (App Router, `cacheComponents` bật) · React 19 · Tailwind 4 · Prisma 6.19 + SQLite (`prisma/dev.db`)
· Zustand · Zod 4 · lucide-react · Gemini (ảnh thử đồ) · Claude Haiku 5.5 (gợi ý áo) · Python + scikit-learn (học máy, `ml/`).

## Thư mục chính
- `src/app/(shop)/` — cửa hàng · `src/app/admin/` — quản trị (`(panel)/` = khung có menu, `AdminNav.tsx`)
- `src/features/try-on/` — phòng thử AI · `src/features/stylist/` — gợi ý áo
- `src/lib/` — đọc DB, voucher; `src/lib/admin/` — phiên đăng nhập, số liệu admin
- `src/data/` — `products.json`, `taxonomy.ts` (file client chỉ import taxonomy, không import catalog)
- `prisma/` — schema, seed · `scripts/` — import Savani, tạo admin
- `Cloth/` — dữ liệu gốc Savani (gitignore), có `savani-ao-nam/savani-products.json`
- `ml/` — phần học máy (Python, môi trường ảo `ml/.venv`), kết quả ra `src/data/ml-predictions.json`

## Lệnh
- Cài + chạy: `npm install` → `npm run db:setup` → `npm run dev` → http://localhost:3000
- Kiểm tra: `npm run lint` + `npm run build` (tắt `dev` trước khi build)
- DB: `npm run db:reseed` (xoá + đổ lại) · `npm run admin:create` · sau `prisma db push` phải chạy lại dev
- Sản phẩm: `npm run import:savani && npm run db:seed`
- Học máy: `python3 -m venv ml/.venv` → `ml/.venv/bin/pip install -r ml/requirements.txt` → `npm run ml:train` (~2 phút)

## Quyết định đã chốt
- Commit đứng tên người dùng, **không** thêm dòng `Co-Authored-By` / "Generated with…". Repo riêng tư, nhánh `main`.
- **Không chạy prettier** lên file cũ (repo định dạng tay).
- Mọi trang/server action admin phải gọi `requireAdmin()`. Giao diện admin: ít chữ, nhìn là hiểu.
- Không commit `.env.local` (chứa `GEMINI_API_KEY`, `ANTHROPIC_API_KEY`, mật khẩu admin), `Cloth/`, ảnh Savani, `uploads/`, DB.
- Học máy: nhãn "bán chạy" = top 25% theo **số bán/ngày** (`sole_quantity` / số ngày đăng), không theo tổng số bán.
  Web chỉ đọc JSON kết quả, không chạy Python trên server. Mô hình chính: Random Forest, 13 đặc trưng sản phẩm
  (không dùng tồn kho, số ngày đăng). Bản tải 12/12 chỉ để kiểm tra 6 tuần sau, không làm nhãn.
- Ảnh Savani chỉ dùng cho đồ án, chưa đưa web công khai (deploy để sau).
