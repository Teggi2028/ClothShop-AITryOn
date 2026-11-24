// Dữ liệu sản phẩm của cửa hàng. Được dùng ở 2 nơi:
//  1. scripts/import-savani.ts — chuyển dữ liệu áo tải từ savani.vn (thư mục Cloth/savani-ao-nam) thành products.json
//  2. prisma/seed.ts — đổ products.json vào database
// Cập nhật sản phẩm: `npm run import:savani && npm run db:seed`.
// Ảnh & dữ liệu áo thuộc bản quyền Savani (savani.vn) — chỉ dùng cho đồ án, không đưa lên mạng công khai.

import products from "./products.json";

// Loại áo, họ màu, form áo nằm ở taxonomy.ts (không kéo theo products.json) — xuất lại ở đây cho tiện dùng
export * from "./taxonomy";
import type { CategorySlug, ColorFamily, Fit, Sleeve } from "./taxonomy";

export type CatalogProduct = {
  slug: string;
  name: string;
  category: CategorySlug;
  description: string;
  material: string;
  price: number;
  compareAtPrice: number | null;
  sizes: string[];
  sleeve: Sleeve;
  fit: Fit;
  isNew: boolean;
  featured: boolean;
  createdAt: string;
  source: string; // trang sản phẩm gốc — để ghi nguồn
  colors: { key: string; name: string; family: ColorFamily; hex: string; image: string }[];
};

export const PRODUCTS = products as CatalogProduct[];
