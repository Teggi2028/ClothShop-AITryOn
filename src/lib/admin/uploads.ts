import "server-only";
import { randomBytes } from "node:crypto";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { UPLOAD_ROOT } from "@/lib/image-file";

// Lưu ảnh áo admin tải lên: kiểm tra → chuẩn hoá bằng sharp → ghi vào uploads/products/<tên ngẫu nhiên>.jpg
// Ảnh được phục vụ qua src/app/uploads/products/[file]/route.ts.

const PRODUCT_DIR = path.join(UPLOAD_ROOT, "products");
export const MAX_IMAGE_BYTES = 8 * 1024 * 1024; // khớp serverActions.bodySizeLimit trong next.config.ts
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];
// Cùng khung với ảnh Savani (800×1038, tỉ lệ 37:48) để lưới sản phẩm thẳng hàng
const WIDTH = 800;
const HEIGHT = 1038;

export const UPLOAD_NAME = /^[a-f0-9]{16}\.jpg$/; // tên file do server tự đặt — không dùng tên gốc của người tải

export class UploadError extends Error {}

export async function saveProductImage(file: File) {
  if (!ALLOWED_TYPES.includes(file.type)) throw new UploadError("Chỉ nhận ảnh JPG, PNG hoặc WebP.");
  if (file.size > MAX_IMAGE_BYTES) throw new UploadError("Ảnh quá lớn (tối đa 8MB).");

  let output: Buffer;
  try {
    // rotate(): xoay đúng chiều theo EXIF rồi bỏ EXIF (vị trí GPS…); flatten: nền trong suốt → trắng;
    // contain: giữ trọn áo, phần thừa tô trắng
    output = await sharp(Buffer.from(await file.arrayBuffer()))
      .rotate()
      .flatten({ background: "#ffffff" })
      .resize(WIDTH, HEIGHT, { fit: "contain", background: "#ffffff" })
      .jpeg({ quality: 85 })
      .toBuffer();
  } catch {
    throw new UploadError("Không đọc được ảnh — file có thể bị hỏng.");
  }

  const name = `${randomBytes(8).toString("hex")}.jpg`;
  await mkdir(PRODUCT_DIR, { recursive: true });
  await writeFile(path.join(PRODUCT_DIR, name), output);
  return { url: `/uploads/products/${name}`, hex: await dominantHex(output) };
}

/** Xoá ảnh khi xoá màu — chỉ xoá ảnh do admin tải lên, không đụng ảnh Savani trong public/ */
export async function deleteProductImage(url: string) {
  const name = url.replace("/uploads/products/", "");
  if (!url.startsWith("/uploads/products/") || !UPLOAD_NAME.test(name)) return;
  await unlink(path.join(PRODUCT_DIR, name)).catch(() => {}); // file đã mất thì thôi
}

// Màu chủ đạo: đo vùng giữa ảnh (thân áo), tránh nền trắng xung quanh — giống scripts/import-savani.ts
async function dominantHex(image: Buffer) {
  const center = await sharp(image)
    .extract({ left: Math.round(WIDTH * 0.38), top: Math.round(HEIGHT * 0.35), width: Math.round(WIDTH * 0.24), height: Math.round(HEIGHT * 0.3) })
    .toBuffer();
  const { dominant } = await sharp(center).stats();
  return "#" + [dominant.r, dominant.g, dominant.b].map((v) => v.toString(16).padStart(2, "0")).join("").toUpperCase();
}
