import path from "node:path";

// Ảnh sản phẩm nằm ở hai nơi:
//  - /products/…  → thư mục public/ (ảnh nhập từ Savani, có sẵn lúc build)
//  - /uploads/…   → thư mục uploads/ (ảnh admin tải lên khi web đang chạy; gitignore)
// Ảnh tải lên KHÔNG để trong public/ vì Next.js coi public/ là file tĩnh có sẵn lúc build,
// nên ảnh mới thêm lúc đang chạy có thể không được phục vụ ở bản chạy thật (next start).

export const UPLOAD_ROOT = path.join(process.cwd(), "uploads");
const PUBLIC_ROOT = path.join(process.cwd(), "public");

/** Đường dẫn ảnh trên web → đường dẫn file trên máy. Chặn "../" thoát ra ngoài thư mục cho phép. */
export function imageFilePath(url: string) {
  const isUpload = url.startsWith("/uploads/");
  const root = isUpload ? UPLOAD_ROOT : PUBLIC_ROOT;
  const file = path.join(root, isUpload ? url.slice("/uploads".length) : url);
  if (!file.startsWith(root + path.sep)) throw new Error(`Đường dẫn ảnh không hợp lệ: ${url}`);
  return file;
}
