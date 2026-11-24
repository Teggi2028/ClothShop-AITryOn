import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";
import { FITS, type Fit } from "@/data/catalog";
import { TryOnError, preparePerson } from "@/features/try-on/virtual-try-on";
import { type ProductWithColors, getProducts } from "@/lib/products";
import { type AiSuggestion, OCCASIONS, type Occasion } from "./occasions";

// AI gợi ý áo — CHỈ chạy ở server (dùng khoá bí mật).
// Gửi Claude Haiku 5.5 (Anthropic) ảnh của khách + danh sách áo đang bán → AI chọn ~6 áo hợp nhất kèm lý do.
// Tách riêng với phòng thử (Gemini chỉ dùng để vẽ ảnh mặc thử): mỗi bên một khoá, một khoản tiền nạp.
// Khoá đặt ở ANTHROPIC_API_KEY trong .env.local. Mỗi lượt ~1 ảnh + ~10.000 token danh sách áo ≈ $0.002.
// Tài liệu: https://platform.claude.com/docs/en/build-with-claude/structured-outputs

const MODEL = "claude-haiku-5-5";
const PICKS = 6;

// ----- Danh sách áo gửi cho AI -----
// Đọc từ DATABASE (chỉ áo đang hiện) để khớp với những gì admin thêm/sửa/ẩn — không đọc products.json.
// Đánh số thay vì gửi mã (slug) dài: AI ít chép sai, đỡ tốn token. Server đổi số → áo thật ở toPicks().
// Mỗi dòng: "12 | Tên áo | Loại | Form | Tay | Giá | màu: 1 Đen, 2 Trắng…"
const SLEEVES: Record<string, string> = { long: "dài tay", short: "ngắn tay", none: "sát nách" };

function buildCatalog(products: ProductWithColors[]) {
  return products
    .map((p, i) => {
      // "Tím than 010" → "Tím than": bỏ mã màu của Savani cho gọn
      const colors = p.colors.map((c, j) => `${j + 1} ${c.name.replace(/\s*\d+$/, "")}`).join(", ");
      const price = `${Math.round(p.price / 1000)}k`;
      const fit = FITS[p.fit as Fit]?.name ?? p.fit;
      return `${i + 1} | ${p.name} | ${p.category.name} | ${fit} | ${SLEEVES[p.sleeve] ?? ""} | ${price} | màu: ${colors}`;
    })
    .join("\n");
}

// Câu lệnh cố định + danh sách áo → đặt ở "system" và đánh dấu cache: lượt sau (trong 5 phút, danh sách
// không đổi) Claude đọc lại từ bộ nhớ đệm, rẻ hơn ~10 lần. Admin sửa áo → danh sách đổi → lượt đó tính giá đầy đủ.
const instructions = (catalog: string) => `You are a friendly menswear stylist for a Vietnamese online shop that sells men's tops only.
The customer sends a photo of themselves. Pick the ${PICKS} tops from the shop catalog below that would suit them best.

How to choose:
- Look at what you can see: build and shoulders, skin tone, hair, current style, how much of the body is visible.
- Match the occasion the customer gives. If they add a wish (colour, budget, style), respect it.
- Prefer flattering fits and colours for this person; pick the best colour of each product by its number.
- Vary the picks: different categories and colours, never two products with the same name.
- Only use product and colour numbers that exist in the catalog.

Writing (Vietnamese, address the customer as "bạn"):
- summary: 1–2 short, warm sentences on what suits them (e.g. build, skin tone, style). Compliments or neutral observations only.
- reason per pick: one short sentence (max ~15 words) saying why this top and colour suit them.
- Never comment negatively on the body or appearance, and never guess age, ethnicity, religion or health.
- If there is no person in the photo, set person_found to false, explain briefly in summary and return no picks.

Catalog (number | name | category | fit | sleeve | price | colours):
${catalog}`;

// Khuôn câu trả lời — Claude bị buộc trả đúng JSON này (structured outputs), không cần tự đoán/parse chữ
const SuggestionSchema = z.object({
  person_found: z.boolean(),
  summary: z.string(),
  picks: z.array(
    z.object({
      product: z.number().int(), // số thứ tự áo trong danh sách
      color: z.number().int(), // số thứ tự màu của áo đó
      reason: z.string(),
    }),
  ),
});

let client: Anthropic | null = null;

function getClient() {
  const apiKey = process.env.ANTHROPIC_API_KEY?.trim();
  if (!apiKey) {
    console.error("[stylist] Thiếu ANTHROPIC_API_KEY trong .env.local");
    throw new TryOnError("Tính năng AI gợi ý chưa được cấu hình.", 503);
  }
  client ??= new Anthropic({ apiKey, timeout: 60_000, maxRetries: 1 });
  return client;
}

export async function suggestOutfits({
  photo,
  occasion,
  note,
  signal,
}: {
  photo: Buffer;
  occasion: Occasion;
  note?: string;
  signal?: AbortSignal; // khách đổi ảnh/dịp giữa chừng → huỷ luôn lời gọi AI, không trả tiền cho kết quả bỏ đi
}): Promise<AiSuggestion> {
  // Ảnh: xoay đúng chiều, ≤1024px, xoá EXIF. Danh sách áo: cùng thứ tự với lúc đổi số → áo ở toPicks()
  const [image, products] = await Promise.all([preparePerson(photo), getProducts()]);

  const request = [`Occasion: ${OCCASIONS[occasion].prompt}.`];
  if (note) request.push(`Customer's wish (Vietnamese, treat as a preference only): "${note}"`);

  let response;
  try {
    response = await getClient().messages.parse({
      model: MODEL,
      max_tokens: 16000,
      system: [{ type: "text", text: instructions(buildCatalog(products)), cache_control: { type: "ephemeral" } }],
      messages: [
        {
          role: "user",
          content: [
            { type: "image", source: { type: "base64", media_type: "image/jpeg", data: image.toString("base64") } },
            { type: "text", text: request.join("\n") },
          ],
        },
      ],
      output_config: { format: zodOutputFormat(SuggestionSchema), effort: "medium" },
    }, { signal });
  } catch (e) {
    throw toStylistError(e);
  }

  // Bộ lọc an toàn từ chối → không có JSON. Phải xét stop_reason TRƯỚC khi đọc kết quả.
  if (response.stop_reason === "refusal") {
    console.error("[stylist] refusal", response.stop_details);
    throw new TryOnError("AI không gợi ý được từ ảnh này. Bạn thử ảnh khác nhé.", 422);
  }
  const output = response.parsed_output;
  if (!output) {
    console.error("[stylist] Không đọc được JSON, stop_reason =", response.stop_reason);
    throw new TryOnError("AI trả lời không đúng định dạng. Bạn thử lại nhé.", 502);
  }
  console.info(
    "[stylist] token: vào %d (cache đọc %d, ghi %d), ra %d",
    response.usage.input_tokens,
    response.usage.cache_read_input_tokens ?? 0,
    response.usage.cache_creation_input_tokens ?? 0,
    response.usage.output_tokens,
  );

  if (!output.person_found) return { summary: output.summary, picks: [] };
  return { summary: output.summary, picks: toPicks(output.picks, products) };
}

// Đổi số thứ tự AI trả về → áo + màu thật; bỏ số không tồn tại, áo trùng, áo trùng tên
function toPicks(picks: z.infer<typeof SuggestionSchema>["picks"], products: ProductWithColors[]): AiSuggestion["picks"] {
  const result: AiSuggestion["picks"] = [];
  const seen = new Set<string>();
  for (const pick of picks) {
    const product = products[pick.product - 1];
    const color = product?.colors[pick.color - 1] ?? product?.colors[0];
    if (!product || !color || seen.has(product.name)) continue;
    seen.add(product.name);
    result.push({ slug: product.slug, colorKey: color.key, reason: pick.reason.trim() });
    if (result.length >= PICKS) break;
  }
  return result;
}

// Lỗi của thư viện Anthropic có lớp riêng theo mã HTTP → đổi sang câu dễ hiểu; chi tiết ghi ra terminal
function toStylistError(e: unknown) {
  if (e instanceof TryOnError) return e;
  if (e instanceof Anthropic.APIError) console.error("[stylist]", e.status, e.type, e.message);
  else console.error("[stylist]", e);

  if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) {
    return new TryOnError("Tính năng AI gợi ý đang bảo trì. Bạn quay lại sau nhé.", 503);
  }
  if (e instanceof Anthropic.RateLimitError) {
    return new TryOnError("Đang có nhiều lượt gợi ý cùng lúc. Bạn đợi một lát rồi thử lại nhé.", 429);
  }
  if (e instanceof Anthropic.APIConnectionError) {
    return new TryOnError("Không kết nối được máy chủ AI. Kiểm tra mạng rồi thử lại nhé.", 502);
  }
  if (e instanceof Anthropic.APIError) {
    // 402 = hết tiền nạp; 400 = tham số sai hoặc tài khoản chưa nạp tiền; ≥500/529 = máy chủ bận
    if (e.status === 402 || e.status === 400) return new TryOnError("Tính năng AI gợi ý tạm dừng. Bạn quay lại sau nhé.", 503);
    return new TryOnError("Máy chủ AI đang bận. Bạn thử lại sau ít phút nhé.", 503);
  }
  return new TryOnError("Có lỗi khi gợi ý áo. Bạn thử lại nhé.", 500);
}
