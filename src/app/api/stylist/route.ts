import { z } from "zod";
import { suggestOutfits } from "@/features/stylist/ai-stylist";
import { isOccasion } from "@/features/stylist/occasions";
import { TryOnError } from "@/features/try-on/virtual-try-on";

// POST /api/stylist — nhận ảnh của khách + dịp mặc (+ mong muốn thêm), trả về áo AI gợi ý (JSON).
// AI (Claude Haiku 5.5) thường trả lời trong 5–15 giây.
export const maxDuration = 60;

const MAX_PHOTO_BYTES = 10 * 1024 * 1024; // khớp giới hạn ở /api/try-on

const fieldsSchema = z.object({
  occasion: z.string().refine(isOccasion),
  // Mong muốn thêm do khách gõ, vd "thích màu tối" — giới hạn độ dài cho gọn và đỡ tốn token
  note: z.string().trim().max(200).optional(),
});

export async function POST(request: Request) {
  const form = await request.formData().catch(() => null);
  const photo = form?.get("photo");
  const fields = fieldsSchema.safeParse({
    occasion: form?.get("occasion"),
    note: form?.get("note") || undefined,
  });

  if (!(photo instanceof File) || !fields.success || !isOccasion(fields.data.occasion)) {
    return Response.json({ error: "Thiếu ảnh hoặc dịp mặc." }, { status: 400 });
  }
  if (!photo.type.startsWith("image/")) {
    return Response.json({ error: "Tệp tải lên không phải là ảnh." }, { status: 400 });
  }
  if (photo.size > MAX_PHOTO_BYTES) {
    return Response.json({ error: "Ảnh quá lớn (tối đa 10MB)." }, { status: 413 });
  }

  try {
    const suggestion = await suggestOutfits({
      photo: Buffer.from(await photo.arrayBuffer()),
      occasion: fields.data.occasion,
      note: fields.data.note,
      signal: request.signal, // trình duyệt huỷ yêu cầu → huỷ luôn lời gọi AI
    });
    return Response.json(suggestion, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    if (e instanceof TryOnError) return Response.json({ error: e.message }, { status: e.status });
    console.error("[stylist]", e);
    return Response.json({ error: "Có lỗi khi gợi ý áo. Bạn thử lại nhé." }, { status: 500 });
  }
}
