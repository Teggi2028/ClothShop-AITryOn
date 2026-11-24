// Các "danh mục phân loại" nhỏ của cửa hàng: loại áo, họ màu, form áo.
// Tách riêng khỏi catalog.ts (file đó nạp cả products.json ~300KB) để code chạy trên trình duyệt
// (bộ lọc, phòng thử, gợi ý áo) dùng được mà không kéo theo toàn bộ dữ liệu sản phẩm.

export const CATEGORIES = [
  { slug: "so-mi", name: "Áo sơ mi" },
  { slug: "polo", name: "Áo polo" },
  { slug: "thun", name: "Áo thun & giữ nhiệt" },
  { slug: "ao-ni", name: "Áo nỉ" },
  { slug: "ao-khoac", name: "Áo khoác & áo gió" },
] as const;

export type CategorySlug = (typeof CATEGORIES)[number]["slug"];

// Tên màu gốc rất chi tiết ("XANH 011", "TÍM THAN 010"…) → gom thành họ màu cho bộ lọc
export const COLOR_FAMILIES = {
  den: { name: "Đen", hex: "#1D1C1B" },
  trang: { name: "Trắng", hex: "#F4F3EF" },
  xam: { name: "Xám", hex: "#8E8E8E" },
  be: { name: "Be", hex: "#D8C8AE" },
  nau: { name: "Nâu", hex: "#7A5A43" },
  "xanh-than": { name: "Xanh than", hex: "#232B45" },
  "xanh-duong": { name: "Xanh dương", hex: "#5B88C0" },
  "xanh-mint": { name: "Xanh mint", hex: "#9FD3C7" },
  "xanh-reu": { name: "Xanh rêu", hex: "#5B6046" },
  tim: { name: "Tím", hex: "#7B6A9C" },
  hong: { name: "Hồng", hex: "#E3A9B5" },
  do: { name: "Đỏ", hex: "#A3242E" },
  "cam-vang": { name: "Cam & vàng", hex: "#E3A23B" },
} as const;

export type ColorFamily = keyof typeof COLOR_FAMILIES;
export type Sleeve = "long" | "short" | "none";

export const SLEEVES: Record<Sleeve, string> = { long: "Dài tay", short: "Ngắn tay", none: "Sát nách" };

// Các cỡ đang dùng (áo chữ: S–3XL; sơ mi: cỡ cổ 38–44). Dữ liệu Savani có cả "XXL" lẫn "2XL" nên giữ cả hai.
export const SIZE_OPTIONS = ["S", "M", "L", "XL", "XXL", "2XL", "XXXL", "3XL", "38", "39", "40", "41", "42", "43", "44"] as const;

// Form áo (kiểu dáng) — xếp từ ôm nhất đến rộng nhất. Lấy từ tag "kieudang_" của Savani.
// Dùng để gợi ý áo theo dáng người (PLAN.md mục 12).
export const FITS = {
  body: { name: "Body fit", note: "Form ôm sát" },
  slim: { name: "Slim fit", note: "Form vừa" },
  smart: { name: "Smart fit", note: "Form vừa tôn dáng" },
  regular: { name: "Regular fit", note: "Form suông vừa" },
  relaxed: { name: "Regular", note: "Form suông thoải mái" },
  loose: { name: "Casual", note: "Form suông rộng" },
} as const;

export type Fit = keyof typeof FITS;
