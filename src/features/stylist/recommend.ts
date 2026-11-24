// Gợi ý áo theo dáng người + tông da (PLAN.md mục 12.5).
// Hàm thuần: nhận danh sách áo + hồ sơ khách → trả về áo hợp nhất kèm điểm và lý do.
// Luật nằm ở rules.ts; file này chỉ cộng điểm theo trọng số và chọn áo cho đa dạng.

import { COLOR_FAMILIES, type CategorySlug, type ColorFamily, type Fit } from "@/data/taxonomy";
import type { Build, BodyShape } from "./body-shape";
import {
  BRIGHT_COLORS,
  BUILD_CATEGORY_RULES,
  BUILD_FIT_RULES,
  CATEGORY_RULES,
  COLOR_RULES,
  FIT_RULES,
  type Rule,
  SLIMMING_COLORS,
  WEIGHTS,
} from "./rules";
import { SKIN_TONES, type SkinTone } from "./skin-tone";

/** Những gì biết về khách. Phần nào không đo/không nhập được thì để trống — luật tương ứng bị bỏ qua. */
export type StyleProfile = {
  shape?: BodyShape;
  build?: Build;
  tone?: SkinTone;
};

/** Chỉ cần các trường này của sản phẩm (TryOnProduct ở phòng thử thoả mãn) */
export type StylableProduct = {
  name: string;
  category: string;
  fit: Fit;
  colors: { key: string; family: ColorFamily }[];
};

export type Recommendation<P> = {
  product: P;
  colorKey: string; // màu hợp nhất của áo này
  score: number;
  reasons: string[]; // mỗi nhóm (form / loại áo / màu) tối đa 1 lý do, quan trọng nhất trước
};

export function recommend<P extends StylableProduct>(
  products: P[],
  profile: StyleProfile,
  { limit = 8, perCategory = 2 } = {}, // tối đa 2 áo mỗi loại → gợi ý đa dạng
): Recommendation<P>[] {
  // Chưa biết gì về khách (chưa có ảnh, chưa chọn) → vẫn gợi ý áo dễ mặc, để tab gợi ý không bao giờ trống
  if (!profile.shape && !profile.build && !profile.tone) return everydayPicks(products, { limit, perCategory });

  const scored = products.map((product) => scoreProduct(product, profile));
  // Điểm bằng nhau thì giữ thứ tự gốc (sort của JS là ổn định) → áo mới/nổi bật đứng trước
  scored.sort((a, b) => b.score - a.score);

  const picked: Recommendation<P>[] = [];
  const perCat: Record<string, number> = {};
  const names = new Set<string>(); // Savani có nhiều mẫu khác mã nhưng trùng tên → khách tưởng bị lặp
  for (const r of scored) {
    if (picked.length >= limit) break;
    if (r.score <= 0) break; // không có điểm cộng nào → không đáng gợi ý
    const cat = r.product.category;
    if ((perCat[cat] ?? 0) >= perCategory || names.has(r.product.name)) continue;
    perCat[cat] = (perCat[cat] ?? 0) + 1;
    names.add(r.product.name);
    picked.push(r);
  }
  return picked;
}

// Màu trung tính hợp mọi dáng người và tông da (xem COLOR_RULES: đen, xanh than có điểm ở cả 3 tông da)
const EVERYDAY_COLORS: ColorFamily[] = ["den", "xanh-than", "trang", "xam"];

/** Gợi ý khi chưa biết gì về khách: lần lượt mỗi loại áo một chiếc, chọn màu trung tính dễ phối. */
function everydayPicks<P extends StylableProduct>(
  products: P[],
  { limit, perCategory }: { limit: number; perCategory: number },
): Recommendation<P>[] {
  const candidates = products
    .map((product) => {
      const color = EVERYDAY_COLORS.map((f) => product.colors.find((c) => c.family === f)).find(Boolean);
      return color && { product, color };
    })
    .filter((c) => !!c);

  // Xếp xen kẽ theo loại áo (sơ mi, polo, thun, … rồi lại sơ mi, polo, …) để 8 áo đầu đủ kiểu
  const byCategory = new Map<string, typeof candidates>();
  for (const c of candidates) byCategory.set(c.product.category, [...(byCategory.get(c.product.category) ?? []), c]);
  const picked: Recommendation<P>[] = [];
  const names = new Set<string>();
  for (let round = 0; round < perCategory && picked.length < limit; round++) {
    for (const list of byCategory.values()) {
      const next = list.find((c) => !names.has(c.product.name));
      if (!next || picked.length >= limit) continue;
      list.splice(list.indexOf(next), 1);
      names.add(next.product.name);
      const colorName = COLOR_FAMILIES[next.color.family].name.toLowerCase();
      picked.push({ product: next.product, colorKey: next.color.key, score: 0, reasons: [`Màu ${colorName} dễ phối, hợp với hầu hết mọi người`] });
    }
  }
  return picked;
}

// Một lý do kèm nhóm và "sức nặng" (điểm × trọng số) để chọn lý do quan trọng nhất mỗi nhóm
type Reason = {
  text: string;
  weight: number;
  kind: "fit" | "category" | "color";
};

function scoreProduct<P extends StylableProduct>(product: P, profile: StyleProfile): Recommendation<P> {
  const category = product.category as CategorySlug;
  const reasons: Reason[] = [];
  let score = 0;
  const apply = (rule: Rule | undefined, weight: number, kind: Reason["kind"]) => {
    if (!rule) return;
    score += rule.score * weight;
    if (rule.score > 0 && rule.reason) reasons.push({ text: rule.reason, weight: rule.score * weight, kind });
  };

  // 1. Phần không phụ thuộc màu: form áo + loại áo
  if (profile.shape) {
    apply(FIT_RULES[profile.shape][product.fit], WEIGHTS.fit, "fit");
    apply(CATEGORY_RULES[profile.shape][category], WEIGHTS.category, "category");
  }
  if (profile.build) {
    apply(BUILD_FIT_RULES[profile.build][product.fit], WEIGHTS.build, "fit");
    apply(BUILD_CATEGORY_RULES[profile.build][category], WEIGHTS.build, "category");
  }

  // 2. Chọn màu có điểm cao nhất của áo này (bằng điểm thì giữ màu đứng trước = màu chính)
  let best: { key: string; score: number; reasons: Reason[] } | null = null;
  for (const color of product.colors) {
    const c = scoreColor(color.family, profile);
    if (!best || c.score > best.score) best = { key: color.key, ...c };
  }
  best ??= { key: "", score: 0, reasons: [] }; // áo không có màu nào (dữ liệu hiện tại không có trường hợp này)

  // Mỗi nhóm chỉ giữ lý do nặng nhất (vd: luật dáng và luật vóc cùng khen form suông → 1 câu)
  const kept = new Map<Reason["kind"], string>();
  for (const r of [...reasons, ...best.reasons].sort((a, b) => b.weight - a.weight)) {
    if (!kept.has(r.kind)) kept.set(r.kind, r.text);
  }
  return {
    product,
    colorKey: best.key,
    score: score + best.score,
    reasons: [...kept.values()],
  };
}

function scoreColor(family: ColorFamily, profile: StyleProfile) {
  const reasons: Reason[] = [];
  let score = 0;
  const colorName = COLOR_FAMILIES[family].name.toLowerCase();

  if (profile.tone) {
    const points = COLOR_RULES[profile.tone][family] ?? 0;
    score += points * WEIGHTS.color;
    if (points > 0) {
      const toneName = SKIN_TONES[profile.tone].name.toLowerCase();
      reasons.push({
        text: `Màu ${colorName} hợp ${toneName}`,
        weight: points * WEIGHTS.color,
        kind: "color",
      });
    }
  }
  // Màu tối cho dáng tròn / vóc đầy đặn; màu sáng cho vóc mảnh (chỉ cộng một lần dù thoả cả hai)
  if ((profile.shape === "round" || profile.build === "full") && SLIMMING_COLORS.includes(family)) {
    score += WEIGHTS.build;
    reasons.push({
      text: `Màu ${colorName} giúp thân người trông gọn hơn`,
      weight: WEIGHTS.build,
      kind: "color",
    });
  } else if (profile.build === "lean" && BRIGHT_COLORS.includes(family)) {
    score += WEIGHTS.build;
    reasons.push({
      text: `Màu ${colorName} sáng giúp trông đầy đặn hơn`,
      weight: WEIGHTS.build,
      kind: "color",
    });
  }
  return { score, reasons };
}
