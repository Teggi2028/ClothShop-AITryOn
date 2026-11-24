// Đổ dữ liệu ban đầu vào database: sản phẩm (từ src/data/products.json) + 4 mã giảm giá mặc định.
//   npm run db:seed    → chỉ đổ phần nào CHƯA có (an toàn: không đụng tới dữ liệu admin đã sửa)
//   npm run db:reseed  → XOÁ toàn bộ sản phẩm rồi đổ lại (mất mọi thay đổi làm ở trang admin; đơn hàng và mã giảm giá giữ nguyên)
// Từ Giai đoạn 7 (trang admin), database là nguồn dữ liệu chính, products.json chỉ là dữ liệu ban đầu.

import { PrismaClient } from "@prisma/client";
import { CATEGORIES, PRODUCTS } from "../src/data/catalog";

const prisma = new PrismaClient();
const reset = process.argv.includes("--reset");

// Mã giảm giá ban đầu (trước Giai đoạn 7 nằm cứng trong src/lib/vouchers.ts). Sau đó admin tự thêm/sửa ở /admin/vouchers.
const DEFAULT_VOUCHERS = [
  { code: "AURA30K", amount: 30_000, minOrder: 599_000 },
  { code: "AURA50K", amount: 50_000, minOrder: 799_000 },
  { code: "AURA100K", amount: 100_000, minOrder: 1_290_000 },
  { code: "AURA200K", amount: 200_000, minOrder: 2_000_000 },
];

async function seedVouchers() {
  const existing = await prisma.voucher.count();
  if (existing > 0) {
    console.log(`Database đã có ${existing} mã giảm giá — bỏ qua.`);
    return;
  }
  await prisma.voucher.createMany({ data: DEFAULT_VOUCHERS });
  console.log(`Đã tạo ${DEFAULT_VOUCHERS.length} mã giảm giá.`);
}

async function main() {
  await seedVouchers();
  await seedProducts();
}

async function seedProducts() {
  const existing = await prisma.product.count();
  if (existing > 0 && !reset) {
    console.log(`Database đã có ${existing} sản phẩm — bỏ qua để giữ dữ liệu admin đã sửa.`);
    console.log("Muốn xoá hết và đổ lại từ products.json: npm run db:reseed");
    return;
  }

  await prisma.productColor.deleteMany();
  await prisma.product.deleteMany();
  await prisma.category.deleteMany();

  const categoryIds: Record<string, number> = {};
  for (const [order, c] of CATEGORIES.entries()) {
    const created = await prisma.category.create({ data: { slug: c.slug, name: c.name, order } });
    categoryIds[c.slug] = created.id;
  }

  for (const p of PRODUCTS) {
    await prisma.product.create({
      data: {
        slug: p.slug,
        name: p.name,
        description: p.description,
        material: p.material,
        price: p.price,
        compareAtPrice: p.compareAtPrice,
        sizes: p.sizes.join(","),
        isNew: p.isNew,
        featured: p.featured,
        sleeve: p.sleeve,
        fit: p.fit,
        source: p.source,
        createdAt: new Date(p.createdAt),
        categoryId: categoryIds[p.category],
        colors: { create: p.colors.map((c, position) => ({ ...c, position })) },
      },
    });
  }
  console.log(`Đã tạo ${CATEGORIES.length} danh mục, ${PRODUCTS.length} sản phẩm.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
