// Bảng luật gợi ý áo (PLAN.md mục 12.5). Tách riêng khỏi thuật toán chấm điểm (recommend.ts):
// muốn đổi gợi ý chỉ cần sửa các bảng dưới đây.
//
// Mỗi luật có điểm từ −2 (không nên) đến 2 (rất hợp). Thiếu trong bảng = 0 (trung tính).
// Luật có điểm dương thì kèm lý do để hiện cho khách. Lời lẽ trung tính, tích cực — không chê ngoại hình.

import type { CategorySlug, ColorFamily, Fit } from "@/data/taxonomy";
import type { Build, BodyShape } from "./body-shape";
import type { SkinTone } from "./skin-tone";

export type Rule = { score: number; reason?: string };

// Trọng số khi cộng điểm: form áo hợp dáng là quan trọng nhất, rồi tới màu
export const WEIGHTS = { fit: 3, color: 2, category: 1, build: 1 };

// ----- Dáng người × form áo -----
export const FIT_RULES: Record<BodyShape, Partial<Record<Fit, Rule>>> = {
  v: {
    body: { score: 2, reason: "Form ôm sát khoe bờ vai rộng, eo gọn" },
    slim: { score: 2, reason: "Form vừa vặn tôn dáng chữ V" },
    smart: { score: 1, reason: "Form vừa tôn dáng, gọn gàng" },
    relaxed: { score: -1 },
    loose: { score: -1 },
  },
  rectangle: {
    smart: {
      score: 2,
      reason: "Form Smart fit tạo cảm giác vai rộng, eo gọn hơn",
    },
    slim: { score: 1, reason: "Form vừa vặn, gọn gàng" },
    regular: { score: 1, reason: "Form suông vừa, dễ mặc" },
  },
  round: {
    regular: { score: 2, reason: "Form suông vừa che vòng eo tự nhiên" },
    relaxed: { score: 2, reason: "Form suông thoải mái, không bó eo" },
    smart: { score: 1, reason: "Form vừa, đứng dáng" },
    loose: { score: 1, reason: "Form rộng thoải mái" },
    slim: { score: -1 },
    body: { score: -2 },
  },
};

// ----- Dáng người × loại áo -----
export const CATEGORY_RULES: Record<BodyShape, Partial<Record<CategorySlug, Rule>>> = {
  v: {
    polo: { score: 1, reason: "Áo polo làm nổi bật vai và ngực" },
    thun: { score: 1, reason: "Áo thun ôm khoe dáng vai" },
  },
  rectangle: {
    "so-mi": { score: 1, reason: "Sơ mi tạo đường nét gọn gàng" },
    "ao-khoac": { score: 1, reason: "Áo khoác tạo khối cho vai" },
  },
  round: {
    "so-mi": { score: 1, reason: "Sơ mi đứng form, che eo tốt" },
    "ao-khoac": {
      score: 1,
      reason: "Áo khoác mặc mở tạo đường dọc, trông gọn hơn",
    },
    thun: { score: -1 },
  },
};

// ----- Vóc người (từ chiều cao/cân nặng) × form áo và loại áo -----
export const BUILD_FIT_RULES: Record<Build, Partial<Record<Fit, Rule>>> = {
  lean: {
    regular: { score: 1, reason: "Form suông giúp trông đầy đặn hơn" },
    relaxed: { score: 1, reason: "Form suông giúp trông đầy đặn hơn" },
    body: { score: -1 },
  },
  balanced: {},
  full: {
    regular: { score: 1, reason: "Form suông vừa, thoải mái" },
    relaxed: { score: 1, reason: "Form suông vừa, thoải mái" },
    slim: { score: -1 },
    body: { score: -1 },
  },
};

export const BUILD_CATEGORY_RULES: Record<Build, Partial<Record<CategorySlug, Rule>>> = {
  lean: {
    "ao-ni": { score: 1, reason: "Áo nỉ dày tạo khối cho người mảnh" },
    "ao-khoac": { score: 1, reason: "Áo khoác tạo khối, trông vững vàng hơn" },
  },
  balanced: {},
  full: {},
};

// ----- Tông da × họ màu -----
// Đen và xanh than hợp mọi tông da nên luôn có điểm, nhưng thấp hơn các màu "đặc trưng" của từng tông.
export const COLOR_RULES: Record<SkinTone, Partial<Record<ColorFamily, number>>> = {
  light: {
    "xanh-than": 2,
    "xanh-duong": 2,
    hong: 2,
    xam: 1,
    tim: 1,
    do: 1,
    den: 1,
    trang: 1,
  },
  medium: {
    be: 2,
    "xanh-reu": 2,
    trang: 2,
    nau: 2,
    "xanh-than": 1,
    den: 1,
    "cam-vang": 1,
  },
  tan: {
    trang: 2,
    be: 2,
    "xanh-mint": 2,
    "cam-vang": 1,
    do: 1,
    "xanh-duong": 1,
    den: 1,
    "xanh-than": 1,
    nau: -1,
  },
};

// ----- Màu theo vóc dáng -----
// Màu tối làm thân người trông gọn (dáng tròn / vóc đầy đặn); màu sáng làm trông đầy đặn hơn (vóc mảnh)
export const SLIMMING_COLORS: ColorFamily[] = ["den", "xanh-than", "xam", "nau", "xanh-reu"];
export const BRIGHT_COLORS: ColorFamily[] = ["trang", "be", "xanh-mint", "cam-vang", "hong"];
