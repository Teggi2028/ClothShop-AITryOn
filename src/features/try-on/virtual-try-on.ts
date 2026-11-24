import { GoogleGenAI } from "@google/genai";
import { readFile } from "node:fs/promises";
import sharp from "sharp";
import type { CategorySlug } from "@/data/catalog";
import { imageFilePath } from "@/lib/image-file";

// Thử đồ bằng AI — CHỈ chạy ở server (dùng file hệ thống + khoá bí mật).
// Dùng Gemini "Nano Banana" của Google: gửi ảnh người + ảnh áo + câu lệnh, AI trả về ảnh người đó mặc áo.
// Khác IDM-VTON (dùng trước 24/11/2026): không cần khoanh vùng áo nên ảnh ngồi gần laptop, chỉ thấy tới ngực vẫn dùng được.
// Trả phí theo lượt (~$0.037/lượt, nạp trước trên Google AI Studio). Khoá đặt ở GEMINI_API_KEY trong .env.local.
// Tài liệu: https://ai.google.dev/gemini-api/docs/image-generation

// "Nano Banana 2.1": rẻ nhất ($0.0336/ảnh 1K) mà vẫn ghép nhiều ảnh tốt. Bản Lite không hợp ghép nhiều ảnh.
const MODEL = "gemini-nano-banana-2.1";
const TIMEOUT_MS = 90_000;
// Khung ảnh áo gửi đi (3:4, nền trắng)
const WIDTH = 768;
const HEIGHT = 1024;

// Mô hình hiểu mô tả tiếng Anh tốt nhất → đổi danh mục sang câu mô tả ngắn.
// Khoá theo CategorySlug: đổi/thêm danh mục mà quên sửa ở đây thì TypeScript báo lỗi.
const GARMENT_DESCRIPTIONS: Record<CategorySlug, string> = {
  "so-mi": "a men's button-up shirt",
  polo: "a men's polo shirt",
  thun: "a men's t-shirt",
  "ao-ni": "a men's sweatshirt",
  "ao-khoac": "a men's jacket",
};

export class TryOnError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

// Tạo một lần rồi dùng chung. new GoogleGenAI() chỉ ghi nhớ khoá, chưa kết nối mạng nên không cần await.
let ai: GoogleGenAI | null = null;

function getAi() {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    console.error("[try-on] Thiếu GEMINI_API_KEY trong .env.local");
    throw new TryOnError("Phòng thử AI chưa được cấu hình. Bạn quay lại sau nhé.", 500);
  }
  ai ??= new GoogleGenAI({ apiKey });
  return ai;
}

// Câu lệnh cho AI. Nói rõ ảnh nào là gì, chỉ thay áo, giữ nguyên mọi thứ khác (mẹo trong tài liệu của Google).
// Câu "chỉ thấy một phần người" giúp ảnh webcam chụp gần vẫn dùng được.
function buildPrompt(category: string) {
  const garment = GARMENT_DESCRIPTIONS[category as CategorySlug] ?? "a men's top";
  return [
    `The first image is a photo of a person. The second image is ${garment} on a white background.`,
    "Edit the first image so the person is wearing exactly this garment, replacing only their current top.",
    "Keep the garment's colour, pattern, fabric texture, collar, buttons, pockets and logo identical to the second image, with a natural fit and realistic folds.",
    "Keep the person's face, hair, skin tone, body shape, pose, hands, trousers, background, framing and lighting exactly the same.",
    "If the photo shows only part of the body, dress only the visible part and do not extend the image.",
    "Photorealistic result.",
  ].join(" ");
}

export async function generateTryOn({
  person,
  garmentPath,
  category,
}: {
  person: Buffer;
  garmentPath: string; // đường dẫn trong thư mục public, vd: /products/savani/mlsa068k6-5-w001__1__….jpg
  category: string;
}) {
  const [personImage, garmentImage] = await Promise.all([preparePerson(person), prepareGarment(garmentPath)]);

  let interaction;
  try {
    interaction = await withTimeout(
      getAi().interactions.create({
        model: MODEL,
        // Bản API chính thức (v1) cần gói ảnh + chữ trong một lượt "user_input". Ví dụ trong tài liệu đưa thẳng
        // ảnh/chữ vào input là cú pháp của bản thử nghiệm v1beta → v1 báo lỗi 400.
        input: [
          {
            type: "user_input",
            content: [
              // Ảnh người trước, ảnh áo sau — khớp với "first image" / "second image" trong câu lệnh
              { type: "image", mime_type: "image/jpeg", data: personImage.toString("base64") },
              { type: "image", mime_type: "image/jpeg", data: garmentImage.toString("base64") },
              { type: "text", text: buildPrompt(category) },
            ],
          },
        ],
        // Không đặt aspect_ratio → ảnh ra cùng tỉ lệ ảnh gốc, nút so sánh "Ảnh AI / Ảnh gốc" khớp khung.
        // "1K" phải viết HOA (viết thường bị từ chối). 1K là mức rẻ nhất.
        response_format: { type: "image", mime_type: "image/jpeg", image_size: "1K" },
      }),
    );
  } catch (e) {
    throw toTryOnError(e);
  }

  const data = interaction.output_image?.data;
  if (!data) {
    // Thường do bộ lọc an toàn của Google chặn; output_text (nếu có) ghi lý do
    console.error("[try-on] Không có ảnh trả về:", interaction.output_text ?? "(không có lý do)");
    throw new TryOnError("AI không tạo được ảnh từ tấm này. Bạn thử ảnh khác hoặc chọn áo khác nhé.", 422);
  }
  // Chuẩn hoá về JPEG (phòng khi AI trả PNG)
  return sharp(Buffer.from(data, "base64")).jpeg({ quality: 90 }).toBuffer();
}

// Xoay đúng chiều theo EXIF, thu nhỏ, đổi sang JPEG — đồng thời xoá EXIF (vị trí GPS, đời máy…).
// Dùng chung với AI gợi ý áo (features/stylist/ai-stylist.ts).
export async function preparePerson(input: Buffer) {
  try {
    return await sharp(input)
      .rotate()
      .resize({ width: 1024, height: 1024, fit: "inside", withoutEnlargement: true }) // đủ cho ảnh ra 1K, gửi nhanh hơn
      .jpeg({ quality: 90 })
      .toBuffer();
  } catch {
    throw new TryOnError("Không đọc được ảnh. Hãy dùng ảnh JPG, PNG hoặc WebP.", 400);
  }
}

// Ảnh áo (SVG hoặc ảnh chụp) → JPEG nền trắng, đặt giữa khung 3:4
async function prepareGarment(garmentPath: string) {
  // Ảnh Savani ở public/, ảnh admin tải lên ở uploads/ — imageFilePath chọn đúng thư mục và chặn "../"
  let file: string;
  try {
    file = imageFilePath(garmentPath);
  } catch {
    throw new TryOnError("Ảnh áo không hợp lệ.", 400);
  }

  return sharp(await readFile(file), { density: 300 }) // density: vẽ SVG ở độ phân giải cao cho nét
    .flatten({ background: "#ffffff" })
    .resize(WIDTH, HEIGHT, { fit: "contain", background: "#ffffff" })
    .jpeg({ quality: 95 })
    .toBuffer();
}

function withTimeout<T>(promise: Promise<T>) {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new TryOnError("timeout", 504)), TIMEOUT_MS);
    promise.then(resolve, reject).finally(() => clearTimeout(timer));
  });
}

// Lỗi từ Google có mã HTTP ở e.status → đổi sang câu dễ hiểu cho khách; chi tiết ghi ra terminal cho mình sửa
function toTryOnError(e: unknown) {
  if (e instanceof TryOnError) {
    if (e.status === 504) return new TryOnError("Máy chủ AI phản hồi chậm. Bạn thử lại sau ít phút nhé.", 504);
    return e;
  }
  const status = (e as { status?: unknown })?.status;
  const message = String((e as { message?: unknown })?.message ?? e);
  console.error("[try-on]", status ?? "", message);

  switch (status) {
    case 400:
    case 401:
    case 403:
      // Khoá sai/bị xoá, hoặc tham số gửi đi không hợp lệ → lỗi phía cửa hàng
      return new TryOnError("Phòng thử AI đang bảo trì. Bạn quay lại sau nhé.", 503);
    case 402:
      // Hết tiền nạp trước trên Google AI Studio
      return new TryOnError("Phòng thử AI tạm hết lượt. Bạn quay lại sau nhé.", 503);
    case 429:
      return new TryOnError("Đang có nhiều lượt thử cùng lúc. Bạn đợi một lát rồi thử lại nhé.", 429);
  }
  if (typeof status === "number" && status >= 500) {
    return new TryOnError("Máy chủ AI đang bận. Bạn thử lại sau ít phút nhé.", 503);
  }
  return new TryOnError("Không kết nối được máy chủ AI. Kiểm tra mạng rồi thử lại nhé.", 502);
}
