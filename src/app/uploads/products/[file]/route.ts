import { readFile } from "node:fs/promises";
import { UPLOAD_NAME } from "@/lib/admin/uploads";
import { imageFilePath } from "@/lib/image-file";

// GET /uploads/products/<tên>.jpg — trả ảnh áo admin đã tải lên (thư mục uploads/, không phải public/).
// Tên file do server đặt ngẫu nhiên và không bao giờ bị ghi đè → cho trình duyệt nhớ (cache) 1 năm.
export async function GET(_request: Request, { params }: RouteContext<"/uploads/products/[file]">) {
  const { file } = await params;
  if (!UPLOAD_NAME.test(file)) return new Response("Not found", { status: 404 }); // chặn "../", tên lạ

  try {
    const data = await readFile(imageFilePath(`/uploads/products/${file}`));
    return new Response(new Uint8Array(data), {
      headers: { "Content-Type": "image/jpeg", "Cache-Control": "public, max-age=31536000, immutable" },
    });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
