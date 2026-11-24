# CONTEXT — Ghi chú để làm tiếp ở phiên sau

> Cập nhật: 24/11/2026. Đọc file này đầu tiên khi bắt đầu phiên làm việc mới.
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
| Mã giảm giá | `AURA30K/50K/100K/200K` (`src/lib/vouchers.ts`), kiểm tra cả ở trình duyệt và server |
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
2. Xin ảnh **toàn thân áo, chính diện, nền trắng** → dùng làm ảnh gửi cho AI (kết quả giống áo thật hơn hình minh hoạ).
3. ~~(Tuỳ chọn) HF_TOKEN~~ — không còn dùng.
4. **Đang làm (chốt 14/11):** Gợi ý áo theo dáng người — PLAN.md Giai đoạn 6c + mục 12. Đã xong B0–B5 (14/11): cột `Product.fit`; `src/features/stylist/`: `body-shape.ts` (tỉ lệ vai/eo → dáng), `skin-tone.ts` (vùng má → ITA° → tông da), `rules.ts` + `recommend.ts` (chấm điểm, top 8 + lý do), `StylistPanel.tsx` (tab "Gợi ý cho bạn" ở phòng thử); xem số đo ở `/try-on?debug=1`. B6: đã có trang hiệu chỉnh `/try-on/calibrate` (thả nhiều ảnh, gắn nhãn, ngưỡng đề xuất, CSV); **còn chờ người dùng gom 15–20 ảnh thật** (đủ 3 dáng, 3 tông da) rồi chỉnh `SHAPE_THRESHOLDS` / `ITA_THRESHOLDS`. Chưa commit B0–B6. **Lưu ý:** dự án không dùng prettier — đừng chạy `prettier --write` lên file cũ (định dạng lại cả file).
5. Sau đó: trang quản trị (admin) — PLAN.md Giai đoạn 7.
