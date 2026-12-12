# CONTEXT — Ghi chú để làm tiếp ở phiên sau

> Cập nhật: 12/12/2026. Đọc file này đầu tiên khi bắt đầu phiên làm việc mới.
> Tài liệu liên quan: [PLAN.md](PLAN.md) (lộ trình), [BRAND.md](BRAND.md) (giao diện), [README.md](README.md) (cách chạy).

## 1. Người dùng & cách làm việc
- Người mới dùng Linux Mint, nói tiếng Việt → giải thích ngắn gọn, dễ hiểu, giải thích lệnh trước khi chạy.
- Dự án là **đồ án** (không kinh doanh thật). Người dùng nhờ **viết code trực tiếp**.
- **Quy ước commit:** commit đứng tên người dùng (`Teggi2028`), **không** thêm dòng `Co-Authored-By` hay "Generated with ..." vào commit/PR.
- GitHub: repo riêng tư **Teggi2028/ClothShop-AITryOn**, nhánh `main`.

## 2. Dự án hiện có gì
**AURA Fashion** (tên tạm, đổi ở `src/lib/brand.ts`) — web bán **áo nam**, có phòng thử đồ bằng AI.

| Phần | Trạng thái |
|---|---|
| Giao diện | Phong cách bán lẻ giống bố cục **savani.vn** (nền trắng, giá đỏ, voucher, bộ lọc trái, font Mulish). Không dùng tên/logo Savani. |
| Trang | Trang chủ · Cửa hàng (lọc danh mục/màu/giá, sắp xếp, tìm kiếm không dấu) · Chi tiết · Giỏ hàng · Đặt hàng COD · Đặt hàng thành công · 404 |
| Mã giảm giá | Bảng `Voucher` trong DB (từ A7, 24/11), admin sửa ở `/admin/vouchers`; mặc định `AURA30K/50K/100K/200K` (`db:seed`). Server kiểm tra lại khi đặt hàng |
| Dữ liệu | 226 mẫu áo thật từ savani.vn (`src/data/products.json`, ảnh trong `public/products/savani/` — xem mục 3) |
| Phòng thử | `/try-on` — **AI tạo ảnh**: chụp webcam (đếm ngược 3s, khung 3:4) hoặc tải ảnh → `POST /api/try-on` → server (`src/features/try-on/virtual-try-on.ts`) dùng `sharp` chuẩn bị ảnh rồi gọi **Gemini `gemini-nano-banana-2.1`** qua `@google/genai` (đổi 24/11/2026, trước đó là IDM-VTON trên Hugging Face) → trả JPEG. So sánh ảnh gốc/ảnh AI, tải về, giữ 8 ảnh trong phiên. Không lưu ảnh trên server. |
| Kiểm tra | `npm run lint` + `npm run build` đều qua. Luồng đặt hàng + voucher đã test. Phòng thử AI đã test bằng ảnh mẫu (tải ảnh lên → ảnh AI ~20–30 giây). **Nút chụp webcam chưa test với camera thật** (trình duyệt của trợ lý bị chặn camera). |

**Công nghệ:** Next.js **16.4.6** (24/11: nâng từ 16.4.3 vì lỗ hổng bảo mật — `npm run build` từ chối chạy với bản lỗi) (App Router, `cacheComponents` bật → hàm đọc DB dùng `"use cache"` + `cacheTag("products")`, trang dùng `searchParams`/`params` có `loading.tsx`), React 19, Tailwind 4 (token trong `src/app/globals.css`), Prisma **6.19** + SQLite (`prisma/dev.db`, không commit), Zustand (giỏ hàng localStorage), Zod 4, lucide-react.
`npm audit` còn báo lỗ hổng ở Prisma CLI 6.19 (chỉ sửa được bằng lên Prisma 7 — đổi lớn, chưa làm; Prisma chỉ chạy trên máy khi seed/migrate nên rủi ro thấp với đồ án).

**Chạy:** `npm install` → `npm run db:setup` → `npm run dev` → http://localhost:3000
Cập nhật sản phẩm: `npm run import:savani && npm run db:seed`.

## 3. Ảnh sản phẩm
- 6 ảnh người dùng đưa vào `Cloth/` (được `.gitignore`), đã chép sang `public/products/`.
- Đây là **ảnh cận cổ áo** tải từ savani.vn (có logo SAVANI) → chỉ hợp làm ảnh cửa hàng; nên ghi nguồn trong báo cáo, thay ảnh tự chụp nếu repo công khai.
- **31/10: đã tải 624 ảnh toàn thân áo** từ savani.vn/collections/nam vào `Cloth/savani-ao-nam/<loai-ao>/` (226 mẫu áo, mỗi màu 1 ảnh, 800×1038 nền trắng). `danh-sach.csv` ghi nguồn; `savani-products.json` = dữ liệu gốc (giá, size, màu, tag).
  Cách chọn ảnh: ảnh đại diện của từng biến thể màu (`variants[].image_id`). KHÔNG dựa vào tên file `__1__` hay thứ tự ảnh (~50% là ảnh chi tiết).
- **ĐÃ ÁP DỤNG (31/10):** cửa hàng dùng 226 mẫu áo Savani thay 16 sản phẩm giả lập. `npm run import:savani` (scripts/import-savani.ts) → `src/data/products.json` (commit) + `public/products/savani/` (gitignore) → `npm run db:seed`.
  610 màu; bỏ 36 màu không có ảnh + 14 màu mà ảnh là người mẫu/áo treo (lọc tự động bằng điểm viền ảnh, ngưỡng 50). Mô tả tự ghép từ kiểu dáng + chất liệu (không chép văn của Savani). Trang chi tiết có dòng ghi nguồn savani.vn.
  Danh mục: so-mi, polo, thun, **ao-ni** (đổi từ ao-len), ao-khoac. Bộ lọc màu theo **họ màu** (`ProductColor.family`, `COLOR_FAMILIES`). Trang cửa hàng chia trang 24 SP. Phòng thử có nút lọc danh mục.
  Đã xoá: script vẽ SVG, `public/garments/`, 6 ảnh cận cổ cũ, cột AR trong DB (garmentStyle, fitWidth/OffsetY, photo, torso/sleeve assets). Thêm cột `family`, `Product.source`.
  Người dùng đồng ý: ảnh chỉ dùng cho đồ án, không đưa web công khai.
- (đã xong nhờ ảnh Savani) ~~Cần xin ảnh **toàn thân áo, chụp chính diện**~~ (ảnh chính trên trang sản phẩm, tên file không có `__2__`) để phòng thử dùng ảnh thật.

## 4. Phòng thử AI — ghi chú kỹ thuật

- **24/11/2026 — ĐỔI SANG GEMINI** (người dùng thấy bắt đứng đúng tư thế quá phiền, muốn bỏ gần hết điều kiện chụp):
  - Mô hình `gemini-nano-banana-2.1` ("Nano Banana 2.1"), $0.0336/ảnh 1K + ~$0.003 ảnh vào ≈ **$0.037/lượt**. Không có gói miễn phí cho API tạo ảnh; $300 dùng thử Google Cloud KHÔNG dùng được cho Gemini API (từ 03/2026).
  - Người dùng đã tạo key (Default Gemini Project, Tier 1), **nạp trước 150.000đ, auto-reload TẮT** → hết tiền key tự dừng (lỗi 402). Key ở `GEMINI_API_KEY` trong `.env.local`. Key đầu tiên lỡ dán vào chat → đã xoá, tạo key mới.
  - Gọi bằng `ai.interactions.create` (API mới; tài liệu Google không còn dùng `generateContent`). **Bẫy:** ví dụ trong tài liệu đưa thẳng `{type:"image"}`/`{type:"text"}` vào `input` → bản v1 báo 400; phải gói trong `{ type: "user_input", content: [...] }`. `response_format: { type:"image", mime_type:"image/jpeg", image_size:"1K" }` ("1K" viết HOA), không đặt `aspect_ratio` để ảnh ra cùng tỉ lệ ảnh gốc. Ảnh ra ở `interaction.output_image.data` (base64).
  - Câu lệnh tiếng Anh trong `buildPrompt()`: ảnh 1 = người, ảnh 2 = áo; chỉ thay áo trên; giữ mặt, tư thế, quần, phông, ánh sáng; ảnh chỉ thấy một phần người thì chỉ mặc phần thấy được.
  - Lỗi: `e.status` 400/401/403 → "đang bảo trì", 402 → "tạm hết lượt", 429 → "đợi một lát", ≥500 → "máy chủ bận"; không có ảnh (bộ lọc an toàn) → 422, lý do ở `output_text`. Timeout 90 s, `maxDuration` 120.
  - **Đã test (24/11):** ảnh người mẫu cắt chỉ còn đầu + ngực (đúng kiểu ảnh làm IDM-VTON ra áo trắng) + polo đen `mpsa022s6/den-001` → đúng áo đen, cổ/viền xám, khoá kéo, logo; giữ mặt + phông; 16 giây.
  - Điều kiện chụp còn lại: `framingIssue` chỉ báo "Không thấy người trong ảnh" và **không khoá nút** (chỉ nhắc nhở, nút "Ẩn nhắc nhở"). Bỏ `MIN_TORSO`, vạch "bụng" trên khung camera; đếm ngược 3 s. Gợi ý theo dáng người vẫn cần thấy tới eo (không thấy thì khách tự chọn dáng) — không đổi.
  - Đã gỡ `@gradio/client`. `.env.example` chỉ còn `GEMINI_API_KEY`. Các ghi chú IDM-VTON bên dưới giữ lại làm lịch sử (cho báo cáo).
  - Đã cân nhắc Qwen-Image-Edit-2511 (miễn phí, Space `linoyts/Qwen-Image-Edit-2511-Fast`, API `/infer`, Apache 2.0) làm phương án dự phòng nếu không muốn trả phí — chưa thử.
  - Báo cáo nên ghi: ảnh có dấu ẩn SynthID; gói trả phí không dùng ảnh để huấn luyện AI.
- **24/11 — Tab "Gợi ý cho bạn" làm gọn** (người dùng: khách vào vì không biết mặc gì, tab cũ rườm rà): áo gợi ý lên đầu, lưới 2 cột (ảnh, tên, giá, 1 lý do mạnh nhất, nút "Mặc thử"); hồ sơ (dáng, tông da, chiều cao/cân nặng) gập trong nút "Chỉnh"/"Tự chọn", trên cùng chỉ còn 1 dòng "Chọn theo: …". Chưa có ảnh / chưa đo được → `everydayPicks()` trong `recommend.ts` (mỗi loại áo xen kẽ, màu trung tính đen/xanh than/trắng/xám) nên tab không bao giờ trống. Tab mặc định = gợi ý, trừ khi vào từ trang sản phẩm (`?product=`).
- **24/11 — AI gợi ý áo bằng Claude Haiku 5.5** (người dùng muốn "khách chụp hình, bot gợi ý áo đang có trong shop"; chọn chia việc: Gemini chỉ vẽ ảnh, Claude lo gợi ý; DeepSeek đọc ảnh mới ở bản thử nghiệm → không dùng).
  - `src/features/stylist/ai-stylist.ts` (server): ảnh (qua `preparePerson`, ≤1024px, xoá EXIF) + danh sách 226 áo đánh số (~8.000 token, ở `system`, có `cache_control` → lượt sau rẻ hơn) → `client.messages.parse` + `zodOutputFormat` (structured outputs) → `{ person_found, summary, picks[{product, color, reason}] }` → server đổi số → slug/màu thật, bỏ số sai/trùng tên, tối đa 6. Xét `stop_reason === "refusal"` trước khi đọc. `effort: "medium"`. SDK `@anthropic-ai/sdk` **1.8.0** (ghim cố định).
  - `POST /api/stylist` (photo, occasion, note ≤200 ký tự) → JSON; truyền `request.signal` để huỷ lời gọi Claude khi khách đổi ảnh/dịp.
  - Tab gợi ý: có ảnh → chọn dịp (`occasions.ts`: Hằng ngày/Đi làm/Đi chơi/Hẹn hò/Thể thao) + ô "mong muốn thêm" + nút "Gợi ý lại"; tự hỏi AI khi có ảnh, nhớ kết quả theo (ảnh+dịp+mong muốn). AI lỗi → báo + nút "Thử lại" + gợi ý theo luật bên dưới. Chưa có ảnh → gợi ý theo luật như cũ.
  - **Đã test với Claude thật (24/11, key đã có trong `.env.local`):** ảnh chụp gần + "Đi làm" → 6 áo (sơ mi xanh/trắng, polo be/xám, nỉ nâu, khoác xám) kèm lý do tiếng Việt, 12 s. "Hẹn hò" + "thích màu tối, dưới 400k" → cả 6 áo tối màu, đều < 400k, 15 s. Trên trình duyệt: tải ảnh → ~10 s ra gợi ý.
  - **Token đo thật:** danh sách áo + câu lệnh = **18.020 token** (nhiều hơn ước tính 8.000 vì tiếng Việt tốn token). Lượt đầu ghi cache (≈ $0.0033), các lượt sau trong 5 phút đọc cache (≈ $0.0012–0.0019); câu trả lời 2.000–3.400 token (gồm phần AI suy nghĩ, effort "medium"). Muốn nhanh/rẻ hơn có thể hạ effort xuống "low" — chưa làm, chờ người dùng quyết.
  - Thiếu key → API trả 503 "chưa được cấu hình", tab hiện gợi ý theo luật (đã test).
- Lịch sử: AR 2D (MediaPipe, "giống dán sticker") → người dùng chọn **ảnh tĩnh do AI tạo** thay vì video. Đã cân nhắc Decart (video realtime, trả phí ~$0.02/giây) — không dùng.
- IDM-VTON chạy trên **ZeroGPU miễn phí** của Hugging Face: có hàng chờ + **hạn mức GPU theo ngày**. Không token vẫn chạy (đã test). Thêm `HF_TOKEN` (token Read) vào `.env.local` để có hạn mức riêng — mẫu ở `.env.example`.
- Giấy phép IDM-VTON: CC BY-NC-SA 4.0 (phi thương mại) → ổn cho đồ án, ghi trong báo cáo.
- Tham số gửi đi: `is_checked` (tự khoanh vùng áo) = true, `is_checked_crop` = true, 30 bước, seed 42; mô tả áo tiếng Anh theo danh mục (`GARMENT_DESCRIPTIONS`).
- **Lỗi đã gặp (31/10):** người dùng chụp webcam quá gần (chỉ thấy mặt + cổ) → AI trả áo TRẮNG dù chọn áo đen. Ảnh áo gửi đi vẫn đúng màu đen (đã kiểm tra) → nguyên nhân: mô hình không thấy thân/hông nên khoanh sai vùng áo.
  Cách xử lý: `src/features/try-on/photo-check.ts` (MediaPipe Pose trên trình duyệt) kiểm tra ảnh phải thấy rõ **hai vai** và **vị trí hông nằm trong khung** (y ≤ 1; không xét độ tin cậy của hông vì áo rộng che hông → chỉ ~0.4 dù hông vẫn trong ảnh — đo trên ảnh thật của người dùng), nếu không thì khoá nút "Mặc thử" và hướng dẫn chụp lại (có nút "Vẫn thử"). Khi bật camera: khung dáng người + lời nhắc trực tiếp ~3 lần/giây, đếm ngược 5 giây.
  **Nới lỏng (14/11, người dùng thấy bắt thấy hông quá bất tiện):** chỉ cần thấy tới ngang bụng (`MIN_TORSO = 0.5` trong `photo-check.ts` — nửa đoạn vai → hông). Đo dáng chỉ chạy khi ảnh thấy tới eo, không thấy thì mời khách tự chọn dáng. Lời nhắc: ngả màn hình laptop, đừng ngồi ngược sáng, nhờ người chụp bằng điện thoại. **Chưa thử AI mặc áo với ảnh chỉ tới bụng** (cần vài lượt GPU) — nếu sai màu/sai áo thì tăng `MIN_TORSO`.
  **Lỗi MediaPipe sập (14/11):** Pose Landmarker bản có mask bị `Check failed: 1 == ChannelSize()` → `Aborted()` với ảnh webcam chụp gần (thân tràn khung) → hỏng cả bước kiểm tra khung hình. Sửa: `src/features/stylist/analyze-photo.ts` (`createPhotoAnalyzer`) dùng 3 mô hình riêng (khung xương không mask / có mask / khuôn mặt), mask chỉ chạy khi thấy tới eo, phần nào lỗi thì null phần đó, mô hình sập thì bỏ và tạo lại.
  **Ngược sáng / ám màu (14/11):** ảnh webcam người dùng (tường xanh ngọc, cửa sổ sau lưng) cho ITA −101° (b* < 0). Giờ: độ sáng má / cả ảnh < 0.8 (`BACKLIT_RATIO`) hoặc b* ≤ 0 → không đoán tông da (`tone: null`), báo lý do, mời khách tự chọn. Ảnh người dùng 0.72, ảnh người mẫu 1.07–2.27.
  Tiết kiệm lượt: bấm lại đúng ảnh + áo + màu đã tạo thì dùng lại ảnh cũ; lỗi hết lượt báo giờ mở lại ("thử lại sau khoảng X giờ Y phút").
  Đã test: ảnh của người dùng → bị chặn "Chưa thấy hông"; ảnh người mẫu → qua. Chưa chạy lại AI để xác nhận màu (hết lượt GPU).
- **Hạn mức:** không đăng nhập thì mỗi máy chỉ được vài lượt/ngày (đã gặp "exceeded your ZeroGPU quota… Try again in 23:46"). Tài khoản free có ~5 phút GPU/ngày, mỗi lượt IDM-VTON giữ 60 giây → ~3–5 lượt/ngày. PRO: 40 phút/ngày.
- Space **Kolors Virtual Try-On** tắt API (`api_open=False`, `show_api=False`) → KHÔNG dùng.
- Ảnh áo gửi cho AI = hình minh hoạ SVG (`color.image`) đã đổi sang JPEG nền trắng 768×1024. Ảnh thật hiện chỉ là cận cổ áo.
- Còn sót từ AR: cột `fitWidth`/`fitOffsetY` và các file `*-torso/-sleeve-*.svg` (bộ sinh hình vẫn tạo) — không còn dùng ở phòng thử, có thể dọn sau.
- Phương án dự phòng nếu Space hỏng/hết lượt: đổi sang Space khác (Kolors Virtual Try-On, CatVTON) hoặc API trả phí — chỉ cần sửa `virtual-try-on.ts`.

## 5. Việc tiếp theo (theo thứ tự)
1. ~~(31/10) giữ IDM-VTON miễn phí + HF_TOKEN~~ → **24/11: đã chuyển sang Gemini trả phí** (xem mục 4). Còn lại: thử camera thật (ngồi gần laptop) ở `/try-on` và xem tiền còn lại ở AI Studio → Billing.
1b. ~~Test lại camera đứng xa ~1,5 m~~ — không còn cần với Gemini.
2. ~~Xin ảnh toàn thân áo, chính diện, nền trắng~~ — **xong 31/10**: 624 ảnh toàn thân 800×1038 nền trắng (mục 3), cửa hàng và phòng thử AI đều dùng ảnh này.
3. ~~(Tuỳ chọn) HF_TOKEN~~ — không còn dùng.
4. **Đang làm (chốt 14/11):** Gợi ý áo theo dáng người — PLAN.md Giai đoạn 6c + mục 12. Đã xong B0–B5 (14/11): cột `Product.fit`; `src/features/stylist/`: `body-shape.ts` (tỉ lệ vai/eo → dáng), `skin-tone.ts` (vùng má → ITA° → tông da), `rules.ts` + `recommend.ts` (chấm điểm, top 8 + lý do), `StylistPanel.tsx` (tab "Gợi ý cho bạn" ở phòng thử); xem số đo ở `/try-on?debug=1`. B6: đã có trang hiệu chỉnh `/try-on/calibrate` (thả nhiều ảnh, gắn nhãn, ngưỡng đề xuất, CSV); **còn chờ người dùng gom 15–20 ảnh thật** (đủ 3 dáng, 3 tông da) rồi chỉnh `SHAPE_THRESHOLDS` / `ITA_THRESHOLDS`. Đã commit B0–B6. **Lưu ý:** dự án không dùng prettier — đừng chạy `prettier --write` lên file cũ (định dạng lại cả file).
5. **Đang làm (chốt 24/11): trang quản trị `/admin`** — PLAN.md Giai đoạn 7 (A0–A7). Người dùng chọn: tài khoản admin trong DB, làm đủ A1–A7, trợ lý viết code; giao diện cùng phong cách web, **ít chữ, nhìn là hiểu**.
   - **Xong A0 + A1 (24/11):**
     - Trang cửa hàng chuyển vào route group `src/app/(shop)/` (layout riêng có Header/Footer; URL không đổi). Layout gốc chỉ còn `<html><body>`; `not-found.tsx` tự thêm Header/Footer. Admin ở `src/app/admin/` có khung riêng.
     - `Product.active` (ẩn/hiện): mọi hàm ở `src/lib/products.ts` lọc `VISIBLE`; đặt hàng từ chối áo đã ẩn; AI gợi ý đọc áo từ **database** (`getProducts()`), không còn đọc `products.json`.
     - `db:seed` chỉ đổ khi DB trống; `db:reseed` = xoá + đổ lại. Đã sao lưu DB trước khi đổi: `prisma/dev.db.bak-2026-11-24` (gitignore).
     - Đăng nhập: bảng `AdminUser` (mật khẩu băm `scrypt`, `src/lib/admin/password.ts`) + `AdminSession` (cookie `aura_admin` = chuỗi ngẫu nhiên, DB lưu SHA-256; httpOnly, sameSite lax, 7 ngày). `src/proxy.ts` chặn `/admin/*` khi chưa có cookie (lớp ngoài); `requireAdmin()` trong `src/lib/admin/session.ts` là lớp kiểm tra thật — **mọi trang/server action admin phải gọi**. Đọc phiên nằm trong `<Suspense>` (Cache Components).
     - Sai mật khẩu 5 lần / 15 phút (IP + email) → khoá 15 phút (bộ nhớ server). Email không tồn tại vẫn chạy scrypt giả để thời gian như nhau. `?next=` chỉ nhận đường dẫn `/admin…`.
     - `npm run admin:create` (hỏi email/tên/mật khẩu, mật khẩu ẩn; chạy lại với email cũ = đổi mật khẩu + đăng xuất mọi phiên; `-- --delete email` để xoá). **Chưa có admin thật** — người dùng tự tạo.
     - Đã test: chưa đăng nhập → chuyển login; cookie giả → không lộ dữ liệu; sai mật khẩu; đúng mật khẩu → /admin; login khi đã đăng nhập → /admin; đăng xuất xoá phiên; khoá sau 5 lần sai; cửa hàng vẫn đủ header/footer; AI gợi ý chạy với DB. Tài khoản thử đã xoá.
     - **Lưu ý khi phát triển:** sau `prisma db push` phải khởi động lại `npm run dev` (web giữ Prisma cũ → lỗi "Unknown argument"). Đừng chạy `npm run build` khi dev đang chạy — từng gây vòng lặp tự tải lại; xử lý: tắt dev, xoá `.next`, chạy lại.
   - **Xong A2 (24/11):** khung ở `src/app/admin/(panel)/` (route group — trang login không dùng khung này): thanh bên trái (Logo, "Xem cửa hàng" mở tab mới, menu `AdminNav.tsx` tô đen mục đang mở, chấm đỏ số đơn PENDING cạnh "Đơn hàng", tên admin + nút đăng xuất ở đáy). Điện thoại: menu thành 4 ô đều nhau. `ui.tsx`: `PageTitle`, `ComingSoon` (ô "Sắp có" cho mục chưa làm). Trang /admin/orders, /products, /vouchers đang là "Sắp có".
   - **Tài khoản admin thật đã tạo (24/11, người dùng nhờ trợ lý tạo):** email `admin@aura.local`, mật khẩu ngẫu nhiên ghi ở cuối `.env.local` (dòng ghi chú `# ADMIN_LOGIN_PASSWORD=…`, gitignore). Đổi mật khẩu: `npm run admin:create` với cùng email.
   - **Xong A3 (24/11):** `src/lib/order-status.ts` (nhãn + màu trạng thái, `NEXT_STEP`, `canChangeStatus`: chỉ đi tới 1 bước, huỷ khi chưa xong, mở lại đơn huỷ). `/admin/orders`: nút lọc trạng thái kèm số đơn, ô tìm (mã / tên / SĐT — chỉ tìm SĐT khi từ khoá toàn số), bảng cả dòng bấm được, 20 đơn/trang. `/admin/orders/[code]`: thanh tiến trình 4 bước (mờ khi huỷ), sản phẩm + tiền, khách (bấm gọi SĐT), nút bước tiếp + Huỷ (hỏi xác nhận) / Mở lại. Server action `updateOrderStatus` (`orders/actions.ts`): `requireAdmin` + kiểm tra luật + `updateMany` kèm trạng thái cũ (hai admin bấm cùng lúc chỉ một người đổi được) + `refresh()`.
     - **Bẫy Next 16 đã gặp:** `usePathname()` trong menu phải nằm trong `<Suspense>` (trang có tham số động) → layout bọc `<Suspense fallback={<AdminNavLinks />}>`.
     - Đã test bằng 7 đơn `TEST-xx` (đã xoá): lọc, tìm, đi đủ 3 bước, huỷ + mở lại, chấm đỏ cập nhật, điện thoại; 8 trường hợp luật chuyển trạng thái đúng; chưa đăng nhập → chuyển login. Build qua.
   - **Xong A4 (24/11):** `src/lib/admin/products.ts` (đọc SP cho admin: thấy cả SP ẩn, KHÔNG "use cache"; tìm không dấu theo tên / mã AU0012 / slug, lọc trong bộ nhớ; 20/trang). `/admin/products`: nút lọc Tất cả/Đang bán/Đã ẩn (kèm số), lọc loại, ô tìm, bảng có ảnh nhỏ + mã + số màu + giá (-%), công tắc `ActiveToggle` (useOptimistic). `/admin/products/[id]`: `ProductForm` (tên, giá, giá gốc, loại, form, tay áo, cỡ dạng viên tick, chất liệu, mô tả, công tắc Đang bán/Mới/Nổi bật; màu + ảnh chỉ xem — sửa ở A5). Server action `products/actions.ts`: zod (giá gõ "440.000" vẫn hiểu; giá gốc phải > giá bán), `updateTag("products")` + `refresh()` sau mỗi lần sửa → cửa hàng/AI gợi ý thấy ngay. Thêm `SLEEVES`, `SIZE_OPTIONS` vào `taxonomy.ts`; `normalize()` ở `lib/products.ts` export ra.
     - **Bẫy React 19 đã tránh:** `<form action={…}>` tự xoá trắng form sau khi gửi → gõ sai là mất chữ. Form sửa SP dùng `onSubmit` + `startTransition(() => action(formData))`.
     - **Bẫy bundle:** file client đừng import `@/data/catalog` (kéo theo products.json) — dùng `@/data/taxonomy`.
     - Trang SP bị ẩn hiện nội dung 404 nhưng mã HTTP vẫn 200 (Next 16 stream trang — mã gửi trước khi biết) — bình thường.
     - Đã test: ẩn → biến mất khỏi /shop, trang SP thành 404; sửa sai → báo lỗi + giữ chữ; sửa đúng → cửa hàng đổi tên/giá ngay; trả lại như cũ qua form; tìm/lọc/chia trang; build qua.
   - **Xong A5 (24/11):** `/admin/products/new` (dùng chung `ProductForm` với `mode="create"`, server action truyền xuống qua prop `save`) → `createProduct` tạo SP **đang ẩn** (slug = tên không dấu + đuôi ngẫu nhiên 6 ký tự) → chuyển sang trang sửa. `ColorManager` ở trang sửa: thêm màu (chọn ảnh có xem trước, tên, nhóm màu), xoá màu (hỏi lại), ngôi sao "Đặt làm ảnh chính" (đánh số lại `position` trong transaction). Luật: SP chỉ bật bán khi có ≥1 màu; không xoá được màu cuối của SP đang bán.
     - **Ảnh tải lên lưu ở `uploads/products/<16 hex>.jpg` (gitignore), KHÔNG ở public/** (Next coi public/ là file có sẵn lúc build). Phục vụ qua route `src/app/uploads/products/[file]/route.ts` (chỉ nhận tên đúng mẫu, cache 1 năm). `src/lib/admin/uploads.ts`: chỉ JPG/PNG/WebP ≤ 8MB, sharp xoay theo EXIF + xoá EXIF + nền trắng + khung 800×1038, đo màu chủ đạo vùng giữa áo; xoá màu thì xoá luôn file (chỉ file trong uploads/). `src/lib/image-file.ts` `imageFilePath()` đổi URL ảnh → file (public/ hoặc uploads/, chặn "../") — phòng thử (`prepareGarment`) dùng hàm này nên mặc thử được cả áo admin thêm.
     - `next.config.ts`: `experimental.serverActions.bodySizeLimit = "9mb"` (mặc định 1MB không đủ cho ảnh). **Đổi next.config phải khởi động lại dev.**
     - Không có nút xoá hẳn sản phẩm (cố ý — đơn cũ còn tham chiếu `productId`; dùng Ẩn).
     - Đã test: tạo SP → ẩn; bật bán khi chưa có màu bị chặn; thêm màu JPG + PNG nền trong suốt; đổi ảnh chính; SP lên /shop + trang chi tiết dùng ảnh mới; xoá màu (file mất theo); chặn xoá màu cuối khi đang bán; file .txt và file > 8MB bị chặn; `../` bị chặn. SP thử AU1131 đã xoá. Build qua.
   - **Xong A6 (24/11):** `/admin` = Tổng quan. Số liệu ở `src/lib/admin/dashboard.ts` (`getDashboard()`): 3 ô số — Đơn hôm nay (kèm ▲/▼ so với hôm qua), Doanh thu 7 ngày (kèm số đơn), Chờ xác nhận (tô đỏ + bấm vào → `/admin/orders?status=PENDING`); biểu đồ cột doanh thu 7 ngày (div thuần, cột hôm nay màu đỏ, di chuột xem số); top 5 áo bán chạy 30 ngày (ảnh + tên + mã SP vì Savani nhiều áo trùng tên); 5 đơn mới nhất.
     - Quy ước: "ngày" tính theo **giờ Việt Nam** (UTC+7, `startOfVNDay`) dù máy chủ ở múi giờ nào; **doanh thu + bán chạy bỏ đơn Đã huỷ** (đơn COD chưa giao vẫn tính); "Đơn hôm nay" đếm cả đơn huỷ.
     - **Bẫy:** `Intl` vi-VN với ngày + tháng (không năm) ra "18-11" → ghép tay thành "18/11".
     - Đã test bằng 10 đơn `TEST-xx` (đã xoá) + tài khoản admin tạm (đã xoá): số khớp tính tay, đơn huỷ/đơn 40 ngày trước không bị tính, trạng thái trống, điện thoại. Lint + build qua.
   - **Xong A7 (24/11) — Giai đoạn 7 hoàn tất.** Bảng `Voucher` (`code` IN HOA duy nhất, `amount`, `minOrder`, `active`, `showOnSite`). `db:seed` đổ 4 mã cũ khi bảng trống (tách riêng với phần sản phẩm). Không còn danh sách mã trong code.
     - `src/lib/vouchers.ts` = phần dùng chung (kiểu `Voucher`, `normalizeVoucherCode`, `voucherMinOrderError`); `src/lib/voucher-data.ts` (server): `getSiteVouchers()` ("use cache" + tag `"vouchers"`, chỉ mã bật + hiện trên web, xếp theo tiền giảm) và `findActiveVoucher()` (KHÔNG cache — đặt hàng phải thấy mã vừa tắt).
     - Cửa hàng: thẻ voucher trang chủ / cửa hàng, ô khuyến mãi trang sản phẩm, **dòng chữ trên cùng Header** (mã giảm ít nhất) đều đọc DB; tắt hết mã thì các khối đó tự ẩn.
     - Đặt hàng: nút "Áp dụng" gọi server action `lookupVoucher` → trình duyệt không biết sẵn danh sách mã → **mã riêng (`showOnSite` tắt) không bị lộ**. Điều kiện "đơn từ" trình duyệt tự tính theo giỏ; `placeOrder` đọc lại DB + kiểm tra lần cuối, giảm tối đa bằng tiền hàng. Server từ chối mã → bỏ giảm giá khỏi tổng tiền. Enter trong ô mã = Áp dụng (trước đây Enter gửi luôn đơn).
     - Admin `/admin/vouchers`: bảng (mã đỏ, biểu tượng mắt gạch = mã riêng, giảm, đơn từ, số đơn đã dùng — không tính đơn huỷ, công tắc bật/tắt); thứ tự cố định theo tiền giảm. `/new` + `/[id]`: `VoucherForm` có thẻ xem trước đổi theo khi gõ; **mã không sửa được sau khi tạo** (đơn cũ tham chiếu theo mã); luật: mã 3–20 chữ/số, giảm 1.000₫–10 triệu, "đơn từ" > tiền giảm, không trùng. Nút "Xoá mã" chỉ hiện khi chưa có đơn nào dùng (kể cả đơn huỷ); mã đã dùng thì tắt.
     - Gộp code dùng chung: `ActiveToggle` chuyển lên `admin/(panel)/` (nhận server action đã `.bind(id)`), `Field`/`Switch` vào `ui.tsx`, `money` (đọc ô tiền) vào `src/lib/admin/money.ts`. Bỏ `ComingSoon` (không còn mục "Sắp có").
     - **Sửa lỗi A1:** `getCurrentAdmin()` gọi `await connection()` trước khi so hạn phiên bằng `new Date()` — thiếu nó, Next 16 có lúc báo "encountered the unstable value `new Date()` while prerendering" khi tải trước trang admin.
     - Đã test (admin tạm + đơn thử, đã xoá hết, 4 mã trở về như ban đầu): báo lỗi form, mã trùng; tạo mã riêng → không hiện trên web; tắt mã → trang chủ + Header đổi ngay; trang đặt hàng: mã tắt / chưa đủ điều kiện / admin tắt mã đúng lúc khách bấm đặt → báo lỗi + bỏ giảm; đặt đơn với mã riêng → đúng tiền, admin đếm "1 đơn", không cho xoá; xoá mã chưa dùng; công tắc Sản phẩm vẫn chạy. Lint + build qua.
   - Đã commit A0–A7 (`1d63e9b`).
6. **Giai đoạn 8 — kiểm tra + tối ưu (12/12/2026, xong phần trên máy).** Deploy để sau (ảnh Savani chỉ dùng cho đồ án, chưa đưa web công khai).
   - **Ảnh:** bỏ `unoptimized` ở cả 13 chỗ dùng `next/image` (10 file) → Next tự nén sang WebP đúng cỡ khung (`/_next/image?url=…&w=384`). Mỗi ảnh có `sizes` theo khung hiển thị (thẻ áo: `(min-width: 1280px) 290px, (min-width: 768px) 33vw, 50vw`; ảnh lớn trang áo: `620px` / `100vw`; ảnh nhỏ: `44–96px`). Ảnh đầu banner trang chủ + ảnh lớn trang áo có `preload` (Next 16 bỏ `priority`, thay bằng `preload`). Ảnh blob của phòng thử dùng `<img>` thường nên không đổi.
   - `next.config.ts` → `images.localPatterns` chỉ cho tối ưu `/products/**` và `/uploads/products/**` (không query string), `minimumCacheTTL` 31 ngày. Ảnh admin tải lên (route `/uploads/products/[file]`) đã thử: 24 KB JPEG → 4 KB WebP; tên lạ bị chặn 400/404.
   - **Kết quả đo** (bản production, 1366×768, trình duyệt Chromium có sẵn trong app; dung lượng thực tải về khi mở trang lần đầu, chưa cuộn):

     | Trang | Ảnh trước → sau | Tổng tải trước → sau | LCP localhost trước → sau |
     |---|---|---|---|
     | Trang chủ | 789 KB → 156 KB (−80%) | ~1 039 KB → ~410 KB (−61%) | 316–472 ms → 180–216 ms |
     | `/shop` | 1 107 KB → 173 KB (−84%) | ~1 381 KB → ~461 KB (−67%) | 416–688 ms → 520–636 ms |
     | Trang áo | 325 KB → 62 KB (−81%) | ~594 KB → ~318 KB (−46%) | ~430 ms → 440–472 ms |

     JS ~150–160 KB/trang (không đổi). LCP đo trên localhost không giới hạn mạng nên gần như không đổi — con số chính là dung lượng (mạng 4G chậm sẽ thấy rõ). **Chưa có điểm Lighthouse:** máy chưa có Chrome/Chromium (chờ người dùng đồng ý cài, vd Flatpak `org.chromium.Chromium`).
   - **MediaPipe** (163 KB) chỉ nằm trong chunk của `/try-on` và `/try-on/calibrate` — đã kiểm tra trong `.next`.
   - **Luồng đã đi lại trên bản production:** trang chủ → `/shop` (lọc danh mục + màu, tìm, chia trang, `page=999` về trang cuối) → trang áo (đổi màu, size, số lượng) → giỏ → đặt hàng với `AURA50K` → trang thành công; admin: tổng quan, đơn hàng + chi tiết, sản phẩm + sửa, mã giảm giá. Không có lỗi server. Admin tạm + đơn thử đã xoá.
   - **Đã sửa:** (1) tìm kiếm so cả **tên màu** ("sơ mi trắng" trước ra 0 kết quả); (2) giỏ hàng hỏi server (`cart/actions.ts` → `findUnavailableItems`) và đánh dấu **"Ngừng bán"** món admin đã ẩn / màu, size đã xoá, khoá nút đặt hàng tới khi xoá món đó (trước: giỏ hiện bình thường, tới lúc đặt mới báo lỗi chung); (3) **điện thoại:** thanh chữ trên cùng còn 1 dòng, header không dính dưới 768px, thêm ô tìm kiếm (trước không có) + hàng danh mục cuộn ngang dưới 1024px; `/shop` bộ lọc thành hàng "viên" cuộn ngang, ẩn thẻ voucher → áo đầu tiên từ 1 509px lên 674px.
   - **Cỡ màn hình:** 1920, 1366×768, 768 (tablet), 375 (điện thoại) — script đo phần tử tràn ngang, chữ đè chữ, nút bị che trên 12 trang: không còn lỗi. Bẫy đã gặp: hàng cuộn ngang trong lưới làm cột phình ra → cần `grid-cols-1` + `min-w-0`.
   - Ghi nhận, chưa sửa: trang admin với id lạ dùng chung trang 404 của cửa hàng (có header cửa hàng); trang áo bị ẩn trả nội dung 404 với mã 200 (đã biết từ A4).
   - **Tiếp theo:** đo Lighthouse khi có Chromium; thử trên Firefox/Edge thật; DB online + deploy (để sau). Hoặc B6 khi có ảnh.
7. **Giai đoạn 9 — Học máy: dự đoán áo bán chạy (12/12/2026, xong M0–M6).** Chi tiết + kết quả: [ml/README.md](ml/README.md); kế hoạch: [ML-PLAN.md](ML-PLAN.md).
   - Người dùng chốt: không bắt buộc notebook; tải lại dữ liệu savani.vn; nhãn top 25% số bán/ngày; trợ lý viết code.
   - Bản tải 12/12 (`Cloth/savani-ao-nam/savani-products-2026-12-12.json`, trang gốc thô ở `Cloth/savani-2026-12-12-raw/`): chỉ còn 114/226 áo cũ → người dùng chọn giữ nhãn số bán/ngày trên 226 áo, bản mới chỉ để kiểm tra "6 tuần sau" (Spearman 0,57).
   - Random Forest: ROC-AUC 0,88 ± 0,06, F1 0,66 (đoán bừa 0,50 / 0,22). Yếu tố mạnh nhất: giá, loại áo, số màu, % giảm giá.
   - Web: `src/lib/admin/predictions.ts` đọc `src/data/ml-predictions.json`; `/admin/predictions`; menu "Dự đoán" (điện thoại 5 ô); dòng "Khả năng bán chạy" ở trang sửa áo. Áo admin thêm → chạy lại `ml/predict.py`.
   - **Bẫy:** mạng tới PyPI rất chậm (~30 KB/s, cài mất ~40 phút); ESLint quét cả `ml/.venv` → đã thêm vào `globalIgnores`; scikit-learn 1.10 bỏ `C` của LogisticRegression → dùng `alpha = 1/C`; RandomForest `n_jobs=-1` lồng trong `cross_validate(n_jobs=-1)` làm treo máy → để `n_jobs=1`.
   - Đã xem trên trình duyệt (1366 + 375 px): 3 ô số, biểu đồ yếu tố, bảng + lọc (Đoán sai = 44 = 32 + 12 khớp ma trận nhầm lẫn), chia trang, dòng % ở trang sửa áo; không tràn ngang. Admin tạm đã xoá.
   - `npm run lint` + `npm run build` qua (12/12); `/admin/predictions` là trang Partial Prerender.
