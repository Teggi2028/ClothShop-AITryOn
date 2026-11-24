import "server-only";
import { db } from "@/lib/db";
import { normalize } from "@/lib/products";

// Đọc sản phẩm cho trang ADMIN. Khác src/lib/products.ts (của cửa hàng):
//  - thấy cả sản phẩm đã ẩn;
//  - không dùng "use cache": admin luôn cần số liệu mới nhất ngay sau khi sửa.

export const ADMIN_PAGE_SIZE = 20;

export type ProductStatusFilter = "active" | "hidden";

export async function listAdminProducts({
  q,
  category,
  status,
  page,
}: {
  q?: string;
  category?: string;
  status?: ProductStatusFilter;
  page: number;
}) {
  const products = await db.product.findMany({
    where: {
      category: category ? { slug: category } : undefined,
      active: status ? status === "active" : undefined,
    },
    include: {
      category: true,
      colors: { orderBy: { position: "asc" }, select: { image: true, name: true } },
    },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
  });

  // Tìm không dấu theo tên hoặc mã AU0012 (226 sản phẩm → lọc ngay trong bộ nhớ cho đơn giản)
  const words = q ? normalize(q).split(/\s+/).filter(Boolean) : [];
  const matched = words.length
    ? products.filter((p) => {
        const text = normalize(`${p.name} au${String(p.id).padStart(4, "0")} ${p.slug}`);
        return words.every((w) => text.includes(w));
      })
    : products;

  return {
    total: matched.length,
    pages: Math.max(1, Math.ceil(matched.length / ADMIN_PAGE_SIZE)),
    items: matched.slice((page - 1) * ADMIN_PAGE_SIZE, page * ADMIN_PAGE_SIZE),
  };
}

export async function getAdminProduct(id: number) {
  return db.product.findUnique({
    where: { id },
    include: { category: true, colors: { orderBy: { position: "asc" } } },
  });
}

export async function getAdminCategories() {
  return db.category.findMany({ orderBy: { order: "asc" } });
}

/** Số sản phẩm đang bán / đã ẩn — cho các nút lọc */
export async function countProductsByStatus() {
  const [active, hidden] = await Promise.all([
    db.product.count({ where: { active: true } }),
    db.product.count({ where: { active: false } }),
  ]);
  return { all: active + hidden, active, hidden };
}
