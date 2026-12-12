# PLAN — Website bán quần áo + Thử đồ bằng camera (AI Try-On)

> **Cập nhật 31/10/2026:** phòng thử đã chuyển từ Cách A (AR 2D) sang **Cách B — AI tạo ảnh** (IDM-VTON trên Hugging Face). Chi tiết hiện tại xem [CONTEXT.md](CONTEXT.md) mục 4.

> **Trạng thái:** v0.2 (31/10/2026) — đã chốt yêu cầu (mục 11), đã code xong Giai đoạn 0–5. Cách chạy: xem [README.md](README.md).
> **Đi kèm:** [BRAND.md](BRAND.md) — quy chuẩn giao diện / phong cách.
> **Cách dùng file này:** làm lần lượt từng giai đoạn, tick `[x]` khi xong. Mục **"Cần học"** / **"API then chốt"** giúp bạn hiểu code để thuyết trình đồ án.

---

## 1. Mục tiêu

Một website bán quần áo, trong đó ở trang chi tiết sản phẩm có nút **"Thử ngay"**:
người dùng bật camera → thấy mình "mặc" món đồ đó trên màn hình → chụp ảnh lại / thêm vào giỏ.

**Tiêu chí thành công của bản đầu tiên (MVP — sản phẩm tối thiểu chạy được):**
- Xem danh sách & chi tiết sản phẩm, lọc theo loại.
- Thử **áo** (phần thân trên) trực tiếp qua camera, hình áo bám theo vai khi người dùng di chuyển.
- Chụp lại ảnh đang thử.
- Thêm vào giỏ, đặt hàng (thanh toán khi nhận hàng — COD).

---

## 2. Hai cách làm "thử đồ" — và lựa chọn đề xuất

Đây là quyết định quan trọng nhất của dự án, nên giải thích kỹ:

| | **Cách A — AR 2D trực tiếp** | **Cách B — AI tạo ảnh** |
|---|---|---|
| Ý tưởng | Máy tính nhận diện **khung xương** (vai, hông…) từ camera, rồi "dán" ảnh áo (PNG nền trong suốt) lên đúng vị trí, xoay/co giãn theo người | Chụp 1 ảnh người + ảnh áo → gửi lên một **mô hình AI** → nhận lại ảnh người mặc áo, rất chân thực |
| Tốc độ | Thời gian thực (~30 khung hình/giây) | Chờ khoảng 5–30 giây mỗi ảnh |
| Độ chân thật | Trung bình (giống "sticker" bám theo người) | Cao (có nếp vải, ánh sáng) |
| Chi phí | **Miễn phí** — chạy ngay trên trình duyệt của khách | **Tốn phí** theo lượt gọi API (cần kiểm tra bảng giá nhà cung cấp) |
| Riêng tư | Ảnh **không rời khỏi máy** khách | Ảnh phải gửi lên server bên thứ ba |
| Độ khó | Vừa — học được nhiều về toán hình học | Dễ phần code, khó phần server/chi phí/bảo mật key |

**✅ Đã chốt: chỉ dùng Cách A** (miễn phí cho người dùng, không tốn phí API). Cách B để dành làm hướng phát triển trong báo cáo đồ án.

---

## 3. Công nghệ đề xuất (Tech stack)

| Phần | Công cụ | Giải thích ngắn |
|---|---|---|
| Ngôn ngữ | **TypeScript** | JavaScript có thêm "kiểu dữ liệu" → báo lỗi sớm khi gõ sai |
| Framework | **Next.js 16** (dùng React 19) | Làm cả giao diện lẫn API server trong 1 dự án |
| Giao diện | **Tailwind CSS** | Viết style bằng class ngắn; các màu/font trong BRAND.md sẽ khai báo thành "token" ở đây |
| Giỏ hàng | **Zustand** + localStorage | Lưu giỏ hàng ngay trên trình duyệt |
| Kiểm tra form | **Zod** | Kiểm tra dữ liệu đặt hàng ở server |
| Nhận diện cơ thể | **MediaPipe Pose Landmarker** (`@mediapipe/tasks-vision`) của Google | Trả về 33 điểm trên cơ thể, chạy ngay trên trình duyệt |
| Cơ sở dữ liệu | **SQLite + Prisma 6** (khoá phiên bản 6.19 — bản 8 còn đang thử nghiệm) | SQLite = database nằm trong 1 file, không cần cài server. Prisma = công cụ đọc/ghi DB bằng code TypeScript |
| Ảnh sản phẩm | Lưu trong `public/` lúc đầu → sau chuyển sang dịch vụ lưu ảnh (Cloudinary/S3) | |
| Triển khai (deploy) | **Vercel** | Gói miễn phí, có sẵn HTTPS (camera **bắt buộc** HTTPS khi lên mạng) |

> 💡 **Vì sao camera cần HTTPS?** Trình duyệt chỉ cho phép trang web mở camera khi trang đó chạy qua kết nối bảo mật (`https://`) hoặc trên máy bạn (`localhost`). Nên lúc code ở máy thì thoải mái, khi đưa lên mạng phải có HTTPS (Vercel lo sẵn).

**Môi trường trên máy bạn (đã kiểm tra):** Node.js v22 ✅, Python 3.12 ✅.

---

## 4. Thiết kế tính năng thử đồ (Cách A) — tư duy thuật toán

### 4.1. Luồng hoạt động
```
[Bấm "Thử ngay"] → Hỏi quyền camera → Bật video
      ↓
Mỗi khung hình (requestAnimationFrame):
   1. Đưa khung hình vào PoseLandmarker → nhận 33 điểm (toạ độ 0..1)
   2. Lấy điểm vai trái (11), vai phải (12), hông trái (23), hông phải (24)
   3. Tính vị trí, kích thước, góc xoay của áo
   4. Làm mượt (giảm rung)
   5. Vẽ video + áo lên <canvas>
      ↓
[Chụp ảnh] → canvas → file ảnh → tải về / dùng cho Cách B
```

### 4.2. Phần toán (bạn sẽ tự cài đặt)
- **Đổi toạ độ:** điểm MediaPipe trả về nằm trong khoảng 0..1 → nhân với chiều rộng/cao của canvas để ra pixel.
- **Độ rộng vai** = khoảng cách giữa 2 điểm vai (`Math.hypot(dx, dy)`).
- **Độ rộng áo** = độ rộng vai × hệ số (thử khoảng 1.4–1.7, mỗi sản phẩm có thể khác).
- **Góc nghiêng** = `Math.atan2(dy, dx)` giữa 2 vai → để xoay áo khi người nghiêng.
- **Điểm neo** = trung điểm 2 vai, dịch lên một chút (phần cổ áo).
- **Chiều dài áo** = khoảng cách vai → hông (giúp áo không bị quá ngắn/dài).
- **Làm mượt:** dùng *trung bình trượt mũ* (EMA): `giáTrịMới = cũ * 0.7 + đo_được * 0.3` → áo không bị giật.
- **Hiệu ứng gương:** lật ngang video (người dùng quen nhìn như soi gương) — nhớ lật cả toạ độ x.
- **Khi không thấy người / thiếu vai:** ẩn áo + hiện hướng dẫn "Hãy lùi lại để thấy rõ vai".

### 4.3. Yêu cầu với ảnh sản phẩm dùng để thử (rất quan trọng)
Mỗi sản phẩm cần 1 ảnh **"try-on asset"** riêng:
- Tách làm 3 phần nền trong suốt: **thân áo** (khung 400×400, hai vai ở (112,78) và (288,78)), **tay áo trên** và **tay áo dưới** (khung 100×300, dựng đứng). Tay áo được vẽ dọc theo cánh tay nên áo "đi theo" khi người dùng cử động tay.
- Quy ước nằm trong `src/features/try-on/garment-geometry.ts`.
- Hiện dùng **hình minh hoạ SVG tự vẽ** (`npm run garments`) vì chưa có ảnh thật.
- Chỉ hỗ trợ **áo**. Quần/váy làm sau vì khó hơn (chân chuyển động nhiều).

### 4.4. API then chốt
- `navigator.mediaDevices.getUserMedia({ video: true })` — mở camera
- `FilesetResolver.forVisionTasks()`, `PoseLandmarker.createFromOptions()`, `poseLandmarker.detectForVideo()` — nhận diện khung xương
- `requestAnimationFrame()` — vòng lặp vẽ mỗi khung hình
- Canvas 2D: `ctx.save()`, `ctx.translate()`, `ctx.rotate()`, `ctx.scale(-1, 1)`, `ctx.drawImage()`, `ctx.restore()`
- `canvas.toBlob()` — chụp ảnh
- `MediaStreamTrack.stop()` — **tắt camera** khi rời trang (rất hay bị quên!)

---

## 5. Thử đồ bằng AI (Cách B) — sau MVP

```
Ảnh chụp (Cách A) + ảnh sản phẩm
   → POST /api/try-on (server của mình, giữ API key bí mật)
   → gọi nhà cung cấp AI → chờ kết quả (polling)
   → trả ảnh về cho trình duyệt
```
- **API key** (chìa khoá để dùng dịch vụ trả phí) chỉ để trong file `.env.local` trên server, **không bao giờ** đưa vào code phía trình duyệt hay lên GitHub.
- Giới hạn số lượt/người/ngày (rate limit) để không bị "đốt" tiền.
- Mặc định **không lưu** ảnh người dùng; nếu lưu phải hỏi ý kiến và tự xoá sau X ngày.

---

## 6. Cấu trúc thư mục dự kiến

```
ClothShop-AITryOn/
├── PLAN.md, BRAND.md
├── prisma/
│   ├── schema.prisma        # định nghĩa bảng dữ liệu
│   └── seed.ts              # dữ liệu mẫu
├── public/
│   ├── products/            # ảnh sản phẩm
│   └── tryon/               # ảnh PNG trong suốt để thử
└── src/
    ├── app/                 # các trang (Next.js App Router)
    │   ├── page.tsx                 # Trang chủ
    │   ├── shop/page.tsx            # Danh sách sản phẩm
    │   ├── product/[slug]/page.tsx  # Chi tiết sản phẩm
    │   ├── try-on/page.tsx          # Phòng thử đồ
    │   ├── cart/page.tsx            # Giỏ hàng
    │   ├── checkout/page.tsx        # Đặt hàng
    │   └── api/                     # API server (try-on AI, đơn hàng)
    ├── components/          # Nút, thẻ sản phẩm, header...
    ├── features/try-on/     # Toàn bộ logic thử đồ: camera, pose, vẽ
    ├── lib/                 # Hàm dùng chung (format tiền, db...)
    └── styles/              # Token màu/font từ BRAND.md
```

## 7. Dữ liệu (bảng chính)

- **Product**: id, tên, slug (đường dẫn đẹp, vd `ao-thun-basic-trang`), mô tả, giá, danh mục, ảnh, `tryOnType` (`top` | `outerwear` | `none`), `tryOnAsset` (đường dẫn PNG), `tryOnAnchors` (điểm neo vai), `widthFactor`.
- **Variant**: productId, size (S/M/L/XL), màu, tồn kho.
- **Order**: id, tên khách, SĐT, địa chỉ, tổng tiền, trạng thái, ngày tạo.
- **OrderItem**: orderId, variantId, số lượng, giá lúc mua.
- Giỏ hàng lúc đầu lưu ở trình duyệt (`localStorage`), chưa cần đăng nhập.

---

## 8. Lộ trình theo giai đoạn

### Giai đoạn 0 — Chuẩn bị (≈ 1 buổi)
- [ ] Sao lưu hệ thống bằng **Timeshift** trước khi cài thêm công cụ *(bạn tự làm)*
- [x] `git init` — bật quản lý phiên bản (lưu lại lịch sử thay đổi code, quay lại được khi lỡ hỏng)
- [ ] Cài VS Code + extension: ESLint, Prettier, Tailwind CSS IntelliSense, Prisma *(bạn tự làm)*
- [x] Tạo dự án Next.js (TypeScript + Tailwind + App Router)
- **Cần học:** lệnh `cd`, `ls`, `npm install`, `npm run dev`; git cơ bản (`add`, `commit`)

### Giai đoạn 1 — Thử nghiệm camera riêng lẻ (Prototype) (≈ 2–4 buổi)
> Làm phần khó nhất **trước** để chắc chắn ý tưởng khả thi, rồi mới làm phần shop.
- [x] Bật camera, hiện video lật gương (làm thẳng trong `/try-on`)
- [x] Gắn MediaPipe, vẽ chấm đỏ lên vai/hông để kiểm tra
- [x] Dán 1 ảnh áo PNG lên theo vai (vị trí → kích thước → góc xoay)
- [x] Làm mượt + xử lý khi mất dấu người
- [x] Nút chụp ảnh, nút tắt camera
- **Cần học:** React `useRef`, `useEffect` (dọn dẹp khi rời trang), Canvas 2D, toán vector cơ bản

### Giai đoạn 2 — Khung website + áp dụng Brand (≈ 2–3 buổi)
- [x] Khai báo token màu/font/khoảng cách từ BRAND.md vào Tailwind
- [x] Layout chung: Header (logo, menu, giỏ hàng), Footer
- [x] Component cơ bản: Button, Badge, Input, ProductCard
- [x] Trang chủ: banner, sản phẩm nổi bật, khối giới thiệu "Thử đồ bằng camera"
- **Cần học:** Tailwind, component React & `props`, responsive (giao diện tự co giãn theo màn hình)

### Giai đoạn 3 — Sản phẩm (Catalog) (≈ 3–4 buổi)
- [x] Prisma + SQLite, viết `schema.prisma`, file seed 10 sản phẩm mẫu
- [x] Trang danh sách: lưới sản phẩm, lọc theo danh mục, sắp xếp theo giá
- [x] Trang chi tiết: ảnh, chọn size/màu, nút **"Thử ngay"** (mọi sản phẩm đều thử được)
- **Cần học:** Server Components của Next.js, route động `[slug]`, Prisma `findMany`/`findUnique`

### Giai đoạn 4 — Gắn phòng thử đồ vào shop (≈ 2–3 buổi)
- [x] Module `features/try-on`, nhận dữ liệu sản phẩm qua props
- [x] Trang `/try-on?product=…&color=…`: hướng dẫn tư thế, thông báo quyền riêng tư, đổi màu/mẫu, tinh chỉnh độ rộng/vị trí, bật khung xương
- [ ] **Kiểm tra với camera thật trên laptop** *(bạn chạy thử và báo lại)*
- [x] Nút "Thêm vào giỏ" ngay trong phòng thử
- [x] Xử lý lỗi: từ chối quyền camera, không có camera, camera bận; phương án "Tải ảnh lên"

### Giai đoạn 5 — Giỏ hàng & Đặt hàng (≈ 3 buổi)
- [x] Giỏ hàng lưu `localStorage` (thêm/xoá/sửa số lượng)
- [x] Form đặt hàng + kiểm tra dữ liệu (thư viện **Zod**)
- [x] Lưu đơn vào DB, trang "Đặt hàng thành công"
- **Cần học:** React Context hoặc **Zustand** (quản lý trạng thái giỏ hàng), Server Actions / Route Handlers

### Giai đoạn 6 — ~~Thử đồ AI (Cách B)~~ → bỏ, thay bằng: Ảnh thật & giao diện bán lẻ
- [x] Đổi giao diện sang phong cách bán lẻ (header tìm kiếm, voucher, bộ lọc màu/giá, trang chi tiết kiểu khuyến mãi)
- [x] Mã giảm giá AURA30K/50K/100K/200K (kiểm tra ở cả trình duyệt và server)
- [x] Ảnh thật cho 6 sản phẩm (`public/products/`)
- [x] Nhận ảnh **toàn thân áo chính diện** — 31/10: 624 ảnh 800×1038 nền trắng từ savani.vn; cửa hàng và phòng thử AI (Gemini) dùng thẳng ảnh này, không cần cắt thân/tay áo nữa (AR đã bỏ)

### Giai đoạn 6c — Gợi ý áo theo dáng người (AI Stylist) (≈ 8–10 buổi) — thiết kế ở mục 12
- [x] **B0. Sửa lỗi nhỏ phòng thử:** `GARMENT_DESCRIPTIONS` còn khoá `ao-len` (danh mục đã đổi thành `ao-ni`) → áo nỉ đang gửi mô tả chung "a men's top"; khung báo "ảnh chưa đạt" và báo lỗi camera hiện chồng lên nhau
- [x] **B1. Dữ liệu form áo** (1 buổi): thêm cột `Product.fit`, lấy từ tag `kieudang_` trong `scripts/import-savani.ts` (đã đọc sẵn để ghép mô tả), seed lại, truyền `fit` + `family` xuống phòng thử
- [x] **B2. Đo dáng từ ảnh** (2 buổi): mặt nạ người (segmentation mask) → bề rộng vai/eo → tỉ lệ → 3 dáng. Kèm **lớp vẽ đo đạc** (debug overlay) để hiệu chỉnh và trình chiếu
- [x] **B3. Đo tông da** (1–2 buổi): Face Landmarker → vùng má → CIELAB → góc ITA° → sáng / trung bình / ngăm; khách sửa được nếu sai (nút "Chọn lại" làm ở B5)
- [x] **B4. Luật gợi ý + chấm điểm** (1 buổi): hàm thuần `recommend(products, profile)` trả về điểm + lý do
- [x] **B5. Giao diện** (2 buổi): tab "Gợi ý cho bạn" trong phòng thử, nhập chiều cao/cân nặng (tuỳ chọn), thẻ kết quả, nút "Mặc thử" dùng lại ảnh đã chụp
- [ ] **B6. Hiệu chỉnh & đánh giá** (1 buổi): chạy trên 15–20 ảnh thật, chỉnh ngưỡng, ghi bảng kết quả vào báo cáo
  - [x] Công cụ (14/11): trang `/try-on/calibrate` (không có trên menu) — thả nhiều ảnh, AI đo từng ảnh bằng đúng code của phòng thử (`analyze-photo.ts`), gắn nhãn đúng, xem tỉ lệ đúng + **ngưỡng đề xuất** (`calibrate.ts`: thử mọi cặp điểm cắt; ngưỡng chỉ dời khi cả 2 nhóm hai bên có ảnh), tải CSV cho báo cáo. Mặc định bỏ ảnh có cảnh báo.
  - [ ] **Bạn làm:** gom 15–20 ảnh thật (webcam, từ đầu đến hông, dang tay nhẹ; đủ 3 dáng và 3 tông da) → chạy trang hiệu chỉnh → gửi CSV / ngưỡng đề xuất để sửa `SHAPE_THRESHOLDS`, `ITA_THRESHOLDS`.
- [ ] (Sau) Gợi ý size — cần bảng size thật (chiều cao/cân nặng → S/M/L, cỡ cổ 38–44)

### Giai đoạn 7 — Trang quản trị `/admin` (≈ 5–6 buổi) — chốt 24/11/2026
**Đã chốt với người dùng:** đăng nhập bằng bảng tài khoản trong DB; làm đủ A1–A7; trợ lý viết code + giải thích.
**Giao diện:** cùng phong cách web hiện tại (nền trắng, giá đỏ, font Mulish, token trong `globals.css`).
**Ít chữ** — nhìn là hiểu: nhãn ngắn, icon + số, trạng thái bằng màu; không cần đoạn hướng dẫn.
Bỏ mục cũ "công cụ đặt điểm neo vai" (AR đã bỏ từ 31/10).

- [x] **A0. Chuẩn bị dữ liệu** — DB là nguồn chính từ đây:
  - `db:seed` hiện XOÁ SẠCH rồi đổ lại → đổi thành chỉ đổ khi DB trống (hoặc phải thêm cờ `--reset`)
  - AI gợi ý (`ai-stylist.ts`) đang đọc `products.json` → chuyển sang đọc DB, chỉ lấy áo đang hiện
  - Thêm cột `Product.active` (ẩn/hiện), bảng `AdminUser`, bảng `Voucher`
- [x] **A1. Đăng nhập** — `/admin/login`; `AdminUser` (email + mật khẩu băm bằng `scrypt` có sẵn của Node);
  cookie phiên mã hoá, `httpOnly`; `proxy.ts` chặn `/admin/*` (lớp ngoài) + mọi server action kiểm tra lại
  phiên (lớp trong — theo hướng dẫn Next 16); giới hạn số lần đăng nhập sai.
  Tạo admin đầu tiên bằng lệnh `npm run admin:create` (không có mật khẩu mặc định).
- [x] **A2. Khung** — thanh bên: Tổng quan · Đơn hàng · Sản phẩm · Mã giảm giá · Đăng xuất
- [x] **A3. Đơn hàng** — bảng đơn (mã, khách, tổng, trạng thái màu, ngày); lọc trạng thái, tìm mã/SĐT;
  trang chi tiết + nút chuyển trạng thái (PENDING → CONFIRMED → SHIPPING → DONE, hoặc CANCELLED)
- [x] **A4. Sửa / ẩn sản phẩm** — bảng có ảnh nhỏ, tìm kiếm, lọc danh mục; form sửa giá, giá gốc, mô tả,
  chất liệu, size, form, danh mục, Mới/Nổi bật; công tắc ẩn/hiện. Lưu xong làm mới cache `"products"`
- [x] **A5. Thêm sản phẩm + tải ảnh** — form tạo mới, thêm từng màu (tên, họ màu, ảnh) → ảnh lưu
  `uploads/products/` (KHÔNG phải public/ — xem CONTEXT.md) (kiểm tra loại + dung lượng, `sharp` chuẩn hoá về JPEG nền trắng)
- [x] **A6. Tổng quan** — ô số: đơn hôm nay, doanh thu 7 ngày, đơn chờ xử lý; áo bán chạy (+ biểu đồ cột 7 ngày, 5 đơn mới)
- [x] **A7. Mã giảm giá** — chuyển `VOUCHERS` từ code vào bảng `Voucher`; thêm/sửa/tắt mã;
  trang đặt hàng đọc từ DB (+ mã riêng không hiện trên web, xoá mã chưa ai dùng)

### Giai đoạn 8 — Hoàn thiện & Đưa lên mạng (≈ 2 buổi)
- [x] Kiểm tra bản production (`npm run build` + `web-prod` cổng 3005): luồng mua hàng có mã giảm giá, trang admin, trường hợp lạ (áo đã ẩn trong giỏ, đường dẫn không tồn tại) — 12/12, xem CONTEXT.md mục 5.6
- [x] Cỡ màn hình 1920 / 1366×768 / tablet / điện thoại: sửa header + bộ lọc trên điện thoại (12/12)
- [ ] Thử trên Firefox / Edge thật *(12/12 mới thử bằng Chromium trong app)*
- [x] Tối ưu ảnh (`next/image`: bỏ `unoptimized`, `sizes`, `preload`; `images.localPatterns`) — ảnh giảm ~80%, bảng số liệu trong CONTEXT.md
- [x] MediaPipe chỉ tải ở `/try-on` (đã kiểm tra chunk)
- [ ] Điểm Lighthouse *(chờ cài Chromium/Chrome — máy chỉ có Firefox)*
- [ ] Chuyển DB sang dịch vụ online (vd: Postgres trên Neon/Supabase) — SQLite không dùng được trên Vercel
- [ ] Deploy lên Vercel, gắn tên miền (nếu có)

---

## 9. Quyền riêng tư & Bảo mật
- Trước khi bật camera: hiện thông báo rõ ràng "Hình ảnh chỉ xử lý trên máy bạn, không gửi đi đâu" (đúng với Cách A).
- Cách B: phải xin đồng ý riêng trước khi gửi ảnh lên server. Tham khảo **Nghị định 13/2023/NĐ-CP** về bảo vệ dữ liệu cá nhân nếu kinh doanh thật.
- Luôn tắt camera khi rời trang / đóng phòng thử.
- Không commit file `.env*` lên Git (thêm vào `.gitignore`).

## 10. Rủi ro & cách giảm

| Rủi ro | Cách giảm |
|---|---|
| Áo "trôi", rung, lệch | EMA làm mượt; chỉnh `widthFactor` từng sản phẩm; điểm neo chính xác |
| Máy yếu / điện thoại cũ chạy chậm | Dùng model `pose_landmarker_lite`; giảm độ phân giải video; xử lý mỗi 2 khung hình |
| Ảnh sản phẩm không có nền trong suốt | Dùng công cụ xoá nền (remove.bg, hoặc thư viện `rembg` bằng Python) |
| Chi phí AI vượt kiểm soát | Rate limit, đặt hạn mức chi tiêu trên trang nhà cung cấp |
| Safari iOS khác Chrome | Thêm thuộc tính `playsInline`, `muted` cho thẻ video; test sớm |

---

## 11. ✅ Quyết định đã chốt (31/10/2026)
1. **Mục đích:** đồ án (không kinh doanh thật) → thanh toán COD, chưa cần cổng thanh toán.
2. **Phong cách:** ~~sang trọng~~ → **bán lẻ thời trang nam hiện đại** (tham khảo bố cục savani.vn: nền trắng, giá đỏ, voucher, bộ lọc). Tên tạm: **AURA Fashion** (xem BRAND.md v0.3).
3. **Sản phẩm:** chỉ **áo** (sơ mi, thun, polo, áo len, blazer).
4. **Ảnh:** đã có 6 ảnh thật (ảnh cận cổ áo) → dùng làm ảnh cửa hàng; phòng thử vẫn dùng hình minh hoạ SVG cho tới khi có ảnh **toàn thân áo, chính diện**.
5. **Thử đồ:** miễn phí cho người dùng → chỉ dùng AR 2D (Cách A).
6. **Khách dùng laptop** (webcam), chưa làm app di động.
7. Bạn nhờ code trực tiếp (không chỉ hướng dẫn).

---

## 12. Gợi ý áo theo dáng người (AI Stylist) — thiết kế

> Chốt ngày 14/11/2026. Đầu vào: **ảnh** (đã có ở phòng thử) + **chiều cao/cân nặng tuỳ chọn**. Màu: **tự đo tông da từ ảnh**, khách sửa được. Size: để sau.

### 12.1. Ý tưởng & giới hạn (nói rõ trong báo cáo)
- Một ảnh 2D chỉ đo được **tỉ lệ** (vai so với eo), **không** đo được số đo thật (cm) vì không biết người đứng xa hay gần → cần chiều cao/cân nặng nếu muốn biết gầy/đầy đặn.
- Mọi phân tích chạy **trên trình duyệt** bằng MediaPipe (đã dùng ở `photo-check.ts`): miễn phí, không tốn lượt GPU, ảnh và chiều cao/cân nặng **không gửi lên server**.
- Gợi ý dùng **luật (rule-based)** có giải thích, không phải mô hình học máy: chưa có dữ liệu để huấn luyện, và luật thì giải thích/bảo vệ được khi thuyết trình. Học máy/LLM để làm "hướng phát triển".
- Lời lẽ trung tính, tích cực ("dáng chữ V", "dáng tròn"), không dùng từ như "béo", "đen".

### 12.2. Luồng
```
Ảnh đạt (photo-check) ─► Pose Landmarker + mask ─► đo vai/eo ─► dáng người ┐
                     └─► Face Landmarker ─► vùng má ─► ITA° ─► tông da     ├─► recommend() ─► 8 áo + lý do ─► "Mặc thử" (IDM-VTON)
Chiều cao/cân nặng (tuỳ chọn) ─► BMI ─► vóc người ───────────────────────┘
```

### 12.3. Đo dáng (B2)
1. Pose Landmarker có **2 bản**: camera trực tiếp (GPU, không mask) và phân tích ảnh (**CPU**, bật `outputSegmentationMasks`). Lý do dùng CPU: trên một số máy, chép mask số thực từ GPU về bị lỗi WebGL `glReadPixels: Invalid format and type combination` (gặp 14/11 trên Chromium) → không đo được. Mỗi ảnh chỉ nhận diện 1 lần nên CPU vẫn nhanh (~0,25 giây/ảnh). Mask = mỗi điểm ảnh có giá trị 0–1 "là người hay không".
   **Cập nhật 14/11:** thành **3 mô hình** trong `analyze-photo.ts` (`createPhotoAnalyzer`): khung xương KHÔNG mask (kiểm tra khung hình, GPU), bản có mask (đo dáng, CPU — chỉ chạy khi `waistInFrame`), khuôn mặt. Lý do: bản có mask làm MediaPipe 1.2.0 sập (`Aborted()`) với ảnh webcam chụp gần; mô hình sập thì bỏ, lần sau tạo lại; phần nào lỗi thì chỉ phần đó null.
2. Lấy `yVai` (điểm 11, 12) và `yHông` (23, 24). Hai hàng ngang để đo:
   - Hàng vai: `yVai + 0.10 × (yHông − yVai)` (ngay dưới vai, tránh cổ)
   - Hàng eo: `yVai + 0.75 × (yHông − yVai)`
3. Trên mỗi hàng, đi từ **giữa thân** ra hai bên tới khi mask < 0.5 → bề rộng (pixel).
4. **Tay áp vào thân sẽ làm eo "to" ra** → khi phân tích, nhắc khách **dang tay nhẹ** (chữ A). Kiểm tra bằng góc vai–khuỷu tay (điểm 13, 14) và cổ tay (15, 16) nằm ngoài vùng eo; không đạt thì báo "Dang tay ra một chút".
5. Tỉ lệ `R = rộng vai / rộng eo` (không phụ thuộc khoảng cách):

   | R | Dáng | Gợi ý chính |
   |---|---|---|
   | ≥ 1.35 | Chữ V (vai rộng, eo gọn) | Body/Slim fit, polo, thun ôm — khoe vai |
   | 1.15–1.35 | Chữ nhật (cân đối) | Smart/Slim fit, sơ mi, khoác tạo khối vai |
   | < 1.15 | Tròn (eo ≥ vai) | Regular/thoải mái, màu tối, tránh Body fit, khoác mở |

   Ngưỡng là **giả định ban đầu**, chỉnh lại ở B6.
6. BMI (chuẩn châu Á) = kg / m²: < 18.5 **mảnh**, 18.5–23 **cân đối**, ≥ 23 **đầy đặn** → mảnh: thêm điểm cho màu sáng, áo nỉ/khoác tạo khối, bớt Body fit; đầy đặn: giống dáng tròn.
7. **Lớp debug:** vẽ 2 đường đo + số R lên ảnh (bật bằng `?debug=1`) — vừa để chỉnh ngưỡng, vừa là hình minh hoạ cho báo cáo.
   **Thử 14/11 trên 6 ảnh người mẫu Savani:** 3 ảnh tay buông sát thân → báo đúng "tay áp vào thân" (R 0.92–1.20, không tin được); 2 ảnh tay tách khỏi thân → R 1.40 và 1.64 → dáng chữ V (người mẫu dáng gọn, hợp lý); 1 ảnh không đo do lần đầu tải mô hình mất ~15 giây. Còn thiếu ảnh dáng tròn và ảnh chụp bằng webcam thật → làm ở B6.

### 12.4. Đo tông da (B3)
1. `FaceLandmarker` (cùng thư viện `@mediapipe/tasks-vision`, model ~3.6MB, chạy CPU) → 478 điểm khuôn mặt → lấy 2 vùng má (quanh điểm 50 và 280, bán kính 7% bề rộng mặt). **Mô hình chỉ nhận mặt chụp gần** (cỡ ảnh selfie): ảnh từ đầu đến hông thì mặt quá nhỏ, không nhận ra → cắt riêng ô vuông quanh đầu (tâm ở mũi — điểm 0 của Pose, cạnh = bề rộng vai) rồi mới nhận diện, sau đó đổi toạ độ về ảnh gốc.
2. Bỏ điểm ảnh quá tối/quá sáng (bóng, loá), lấy **trung vị** (median) của mỗi kênh màu.
3. Cân bằng trắng đơn giản ("gray world": giả định trung bình cả ảnh là xám) để giảm ám vàng của đèn phòng. Giới hạn hệ số ±10%: nền một màu mạnh (cỏ xanh, phông xanh) làm giả định sai — thử với ±25% thì ảnh nền cỏ ra ITA 86° (các ảnh khác 42–63°), hạ còn ±10% thì ra 68°.
   **Ngược sáng / ám màu (14/11):** độ sáng má / độ sáng cả ảnh < 0.8 (`BACKLIT_RATIO`) hoặc b* ≤ 0 (da bị ám xanh — ITA vô nghĩa) → `tone: null`, không đoán, báo lý do và mời khách tự chọn. Ảnh webcam thật của người dùng: 0.72, ITA −101° (tường xanh ngọc, cửa sổ sau lưng); 5 ảnh người mẫu: 1.07–2.27.
4. RGB → CIELAB → `ITA° = atan((L* − 50) / b*) × 180/π`: > 41 **sáng**, 28–41 **trung bình**, < 28 **ngăm**.
5. Hiện kết quả kèm nút **"Chưa đúng? Chọn lại"** (3 lựa chọn) — đo từ webcam rất dễ sai do ánh sáng; ghi rõ trong báo cáo.
   **Thử 14/11 trên 7 ảnh người mẫu Savani** (5 ảnh toàn thân + 2 ảnh cắt từ đầu đến hông): vùng má đặt đúng trên má; ITA 37–68° (6 sáng, 1 trung bình) — hợp lý vì người mẫu da sáng, chụp đủ sáng. Ảnh toàn thân đều báo "khuôn mặt quá nhỏ" (đúng). Chưa thử webcam thật, chưa có ảnh người da ngăm → làm ở B6.
6. Luật màu dùng `ProductColor.family` (`COLOR_FAMILIES`), ví dụ: sáng → xanh than, xanh dương, hồng, xám; trung bình → be, xanh rêu, trắng, nâu; ngăm → trắng, be, xanh mint, cam-vàng, đỏ. Đen/xanh than hợp mọi tông (điểm thấp hơn).

### 12.5. Chấm điểm (B4)
Hàm thuần (không đụng giao diện, dễ kiểm tra): `recommend(products, profile) → { product, colorKey, score, reasons[] }[]`
- `score = 3·điểm form (dáng × fit) + 1·điểm loại áo (dáng × danh mục) + 1·điểm vóc (BMI × fit, danh mục, màu sáng/tối) + 2·điểm màu (tông da × family)`. Mỗi luật −2…2 điểm; thiếu phần nào trong hồ sơ (vd: không nhập chiều cao/cân nặng) thì bỏ qua luật đó.
- Mỗi mục cộng điểm thêm một **lý do** hiển thị cho khách: "Form Slim fit khoe vai rộng", "Màu be hợp da trung bình".
- Mỗi áo chọn **màu có điểm cao nhất**; top 8, **tối đa 2 áo mỗi danh mục**, bỏ áo **trùng tên** (Savani có nhiều mã cùng tên) để gợi ý đa dạng. Mỗi nhóm lý do (form / loại áo / màu) chỉ giữ 1 câu nặng nhất.
- Bảng luật để riêng một file (`rules.ts`) → sửa luật không phải sửa thuật toán.
- Thử 14/11 với 226 áo (script tạm): chữ V + da sáng → Body/Slim fit, polo, thun, xanh than/xanh dương; dáng tròn + da ngăm + đầy đặn → Regular/Relaxed, sơ mi, khoác, be/trắng/mint; vóc mảnh → thêm áo nỉ/khoác. Hồ sơ trống → không gợi ý.
- Các hằng số loại áo/họ màu/form áo chuyển sang `src/data/taxonomy.ts` (không nạp products.json) để code trình duyệt dùng được mà không kéo theo ~300KB dữ liệu; `catalog.ts` xuất lại như cũ.

### 12.6. Dữ liệu (B1)
Cột `Product.fit` lấy từ tag `kieudang_` của Savani (226/226 áo có; tag lạ → script báo lỗi để bổ sung `FIT_BY_NAME`):

| Tag Savani | `fit` |
|---|---|
| Body fit (Form ôm sát) | `body` |
| Slim fit (Form vừa) | `slim` |
| Smart fit (Form vừa tôn dáng) | `smart` |
| Regular fit (Form suông vừa) | `regular` |
| Regular (Form suông thoải mái) | `relaxed` |
| Casual (Form suông rộng), Classic (Dáng rộng) | `loose` |

Không có tag → `regular`. Sau khi sửa: `npm run db:push && npm run import:savani && npm run db:seed`.

### 12.7. Giao diện (B5)
- Cột phải phòng thử có 2 tab: **"Gợi ý cho bạn"** | "Chọn thiết kế" (`src/features/stylist/StylistPanel.tsx`). Có ảnh mới thì tự chuyển sang tab gợi ý. Chưa có ảnh vẫn dùng được: khách tự chọn dáng/tông da để xem gợi ý (chỉ nút "Mặc thử" cần ảnh).
- **Không cần nút "Phân tích"**: dáng + tông da đo tự động khi có ảnh, gợi ý cập nhật ngay khi khách đổi lựa chọn hoặc nhập chiều cao/cân nặng. Dáng và tông da hiện dạng nút chọn, lựa chọn AI đo có nhãn "· AI"; bấm nút khác = sửa (gắn với ảnh, đổi ảnh thì bỏ). Cảnh báo của AI (tay áp thân, mặt quá nhỏ) hiện dưới nút, ẩn khi khách đã tự chọn.
- Danh sách 8 áo: ảnh màu được gợi ý, tên, màu, giá, tối đa 3 lý do, nút **"Mặc thử"** → `selectSuggestion()` trả về áo + màu và truyền thẳng vào `generate({ product, color })` (không đọc state vì `setProductSlug` chỉ có hiệu lực ở lần vẽ sau). Mỗi lần vẫn tốn 1 lượt GPU.
- Thử 14/11 (bản production, đã chặn tạm lệnh gọi AI): đổi dáng → danh sách đổi, cảnh báo ẩn; 172 cm / 52 kg → "Vóc người mảnh"; "Mặc thử" gửi đúng slug + màu của áo bấm; chuyển tab giữ chiều cao/cân nặng; màn hình điện thoại 375px không tràn ngang.
- Component riêng `StylistPanel.tsx` (TryOnStudio.tsx đã ~700 dòng).

### 12.8. File dự kiến
| File | Việc |
|---|---|
| `prisma/schema.prisma`, `scripts/import-savani.ts`, `prisma/seed.ts` | cột `fit` |
| `src/app/try-on/page.tsx` | truyền thêm `fit`, `family` |
| `src/features/stylist/body-shape.ts` | đo vai/eo từ mask, phân loại dáng, BMI |
| `src/features/stylist/skin-tone.ts` | vùng má → ITA° |
| `src/features/stylist/rules.ts` | bảng luật dáng/form/màu |
| `src/features/stylist/recommend.ts` | chấm điểm, chọn top 8 |
| `src/features/stylist/StylistPanel.tsx` | giao diện tab gợi ý |
| `src/features/stylist/analyze-photo.ts` | chạy Pose + Face Landmarker trên 1 ảnh (dùng chung phòng thử + trang hiệu chỉnh) |
| `src/features/stylist/calibrate.ts`, `CalibrationTool.tsx`, `src/app/try-on/calibrate/page.tsx` | trang hiệu chỉnh ngưỡng (B6) |
| `src/features/try-on/photo-check.ts`, `TryOnStudio.tsx` | tuỳ chọn mask, gắn tab |

### 12.9. Cần học / API then chốt
- `PoseLandmarker.detect(img, callback)` → trong callback: `result.segmentationMasks[0].getAsFloat32Array()`. Dạng callback thì mask **chỉ dùng được bên trong callback**, ra khỏi callback MediaPipe tự giải phóng (dạng không callback thì phải tự gọi `.close()`).
- `FaceLandmarker.createFromOptions(...)`, `detect(img).faceLandmarks[0]`
- `CanvasRenderingContext2D.getImageData()` để đọc màu điểm ảnh; công thức sRGB → XYZ → CIELAB.
- `Math.atan2` để tính góc ITA° và góc vai–khuỷu tay.

### 12.10. Rủi ro
| Rủi ro | Cách giảm |
|---|---|
| Áo rộng/áo khoác che dáng → đo sai | Nhắc "mặc áo vừa người khi phân tích"; độ tin cậy thấp thì nói rõ |
| Webcam laptop đặt thấp → hình bị méo phối cảnh | Dùng tỉ lệ (không dùng số đo tuyệt đối); khuyên đặt laptop ngang ngực |
| Tay áp thân làm eo to ra | Kiểm tra góc tay, nhắc dang tay |
| Đèn vàng làm sai tông da | Cân bằng trắng + cho khách sửa |
| Nhạy cảm (ngoại hình, màu da) | Lời lẽ trung tính, chạy trên máy khách, không lưu |
