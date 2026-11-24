"use server";

import { randomBytes } from "node:crypto";
import { refresh, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { COLOR_FAMILIES, FITS, SIZE_OPTIONS, SLEEVES } from "@/data/catalog";
import { money } from "@/lib/admin/money";
import { requireAdmin } from "@/lib/admin/session";
import { UploadError, deleteProductImage, saveProductImage } from "@/lib/admin/uploads";
import { db } from "@/lib/db";
import { slugify } from "@/lib/slugify";

// Server action cho trang Sản phẩm. Sau mỗi lần sửa: updateTag("products") làm mới dữ liệu cửa hàng
// (trang chủ, cửa hàng, chi tiết, phòng thử, AI gợi ý đều đọc qua tag này) + refresh() vẽ lại trang admin.
// Mọi hàm đều gọi requireAdmin() trước: server action là địa chỉ ai cũng gửi tới được, không chỉ từ nút bấm.

function afterChange() {
  updateTag("products");
  refresh();
}

const NEED_COLOR = "Thêm ít nhất 1 màu (có ảnh) trước khi bán.";

/** Bật/tắt bán (ẩn/hiện) một sản phẩm. Trả về câu lỗi hoặc null. */
export async function setProductActive(id: number, active: boolean): Promise<string | null> {
  await requireAdmin();
  if (active && !(await db.productColor.count({ where: { productId: id } }))) return NEED_COLOR;
  const { count } = await db.product.updateMany({ where: { id }, data: { active } });
  if (!count) return "Không tìm thấy sản phẩm.";
  afterChange();
  return null;
}

// ----- Form thông tin sản phẩm (dùng chung cho Thêm và Sửa) -----

export type ProductFormState = {
  ok?: boolean;
  message?: string;
  fieldErrors?: Partial<Record<keyof z.infer<typeof productSchema>, string[]>>;
};


const productSchema = z
  .object({
    name: z.string().trim().min(3, "Tên quá ngắn").max(150, "Tên quá dài"),
    description: z.string().trim().max(3000, "Mô tả quá dài"),
    material: z.string().trim().max(200, "Quá dài"),
    price: money.pipe(z.number().min(1000, "Giá ít nhất 1.000₫").max(100_000_000, "Giá quá lớn")),
    compareAtPrice: z.preprocess((v) => (v === "" || v == null ? undefined : v), money.optional()),
    categoryId: z.coerce.number().int().positive("Chọn danh mục"),
    fit: z.enum(Object.keys(FITS) as [keyof typeof FITS, ...(keyof typeof FITS)[]], "Chọn form"),
    sleeve: z.enum(Object.keys(SLEEVES) as [keyof typeof SLEEVES, ...(keyof typeof SLEEVES)[]], "Chọn kiểu tay"),
    sizes: z.array(z.enum(SIZE_OPTIONS)).min(1, "Chọn ít nhất 1 cỡ"),
    isNew: z.boolean(),
    featured: z.boolean(),
    active: z.boolean(),
  })
  .refine((p) => !p.compareAtPrice || p.compareAtPrice > p.price, {
    path: ["compareAtPrice"],
    message: "Giá gốc phải lớn hơn giá bán (để trống nếu không giảm giá)",
  });

/** Đọc + kiểm tra form → dữ liệu ghi được vào DB, hoặc trạng thái lỗi để hiện lên form */
async function parseProductForm(formData: FormData) {
  const parsed = productSchema.safeParse({
    name: formData.get("name"),
    description: formData.get("description") ?? "",
    material: formData.get("material") ?? "",
    price: formData.get("price"),
    compareAtPrice: formData.get("compareAtPrice"),
    categoryId: formData.get("categoryId"),
    fit: formData.get("fit"),
    sleeve: formData.get("sleeve"),
    sizes: formData.getAll("sizes"),
    // ô tick: có tick thì trình duyệt gửi "on", không tick thì không gửi gì
    isNew: formData.has("isNew"),
    featured: formData.has("featured"),
    active: formData.has("active"),
  });
  if (!parsed.success) {
    return {
      error: { ok: false, message: "Kiểm tra lại các ô màu đỏ.", fieldErrors: z.flattenError(parsed.error).fieldErrors } satisfies ProductFormState,
    };
  }
  const { sizes, compareAtPrice, ...data } = parsed.data;
  if (!(await db.category.count({ where: { id: data.categoryId } }))) {
    return { error: { ok: false, fieldErrors: { categoryId: ["Danh mục không tồn tại"] } } satisfies ProductFormState };
  }
  // Giữ đúng thứ tự cỡ (S, M, L… rồi 38, 39…) dù admin tick theo thứ tự nào
  const orderedSizes = SIZE_OPTIONS.filter((s) => sizes.includes(s));
  return { data: { ...data, compareAtPrice: compareAtPrice ?? null, sizes: orderedSizes.join(",") } };
}

export async function saveProduct(id: number, _prev: ProductFormState, formData: FormData): Promise<ProductFormState> {
  await requireAdmin();
  const { data, error } = await parseProductForm(formData);
  if (error) return error;
  if (data.active && !(await db.productColor.count({ where: { productId: id } }))) return { ok: false, message: NEED_COLOR };

  const { count } = await db.product.updateMany({ where: { id }, data });
  if (!count) return { ok: false, message: "Không tìm thấy sản phẩm." };
  afterChange();
  return { ok: true, message: "Đã lưu" };
}

/** Tạo sản phẩm mới (đang ẩn — chưa có màu/ảnh), rồi chuyển sang trang sửa để thêm màu */
export async function createProduct(_prev: ProductFormState, formData: FormData): Promise<ProductFormState> {
  await requireAdmin();
  const { data, error } = await parseProductForm(formData);
  if (error) return error;

  // Đường dẫn đẹp: "ao-polo-nam-ke-soc-x7k2" (đuôi ngẫu nhiên để không trùng sản phẩm khác cùng tên)
  const slug = `${slugify(data.name).slice(0, 60)}-${randomBytes(3).toString("hex")}`;
  const product = await db.product.create({ data: { ...data, slug, active: false } });
  afterChange();
  redirect(`/admin/products/${product.id}`);
}

// ----- Màu + ảnh -----

export type ColorFormState = { ok?: boolean; message?: string };

const FAMILY_KEYS = Object.keys(COLOR_FAMILIES) as [keyof typeof COLOR_FAMILIES, ...(keyof typeof COLOR_FAMILIES)[]];
const colorSchema = z.object({
  name: z.string().trim().min(1, "Nhập tên màu").max(60, "Tên màu quá dài"),
  family: z.enum(FAMILY_KEYS, "Chọn nhóm màu"),
  image: z.instanceof(File, { message: "Chọn ảnh" }).refine((f) => f.size > 0, "Chọn ảnh"),
});

export async function addColor(productId: number, _prev: ColorFormState, formData: FormData): Promise<ColorFormState> {
  await requireAdmin();
  const parsed = colorSchema.safeParse({ name: formData.get("name"), family: formData.get("family"), image: formData.get("image") });
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };
  const { name, family, image } = parsed.data;

  const product = await db.product.findUnique({ where: { id: productId }, include: { colors: { select: { key: true, position: true } } } });
  if (!product) return { ok: false, message: "Không tìm thấy sản phẩm." };

  // Mã màu dùng trong URL (?color=den-001) — không trùng với màu khác của cùng sản phẩm
  const base = slugify(name) || "mau";
  let key = base;
  for (let i = 2; product.colors.some((c) => c.key === key); i++) key = `${base}-${i}`;

  let saved;
  try {
    saved = await saveProductImage(image);
  } catch (e) {
    if (e instanceof UploadError) return { ok: false, message: e.message };
    throw e;
  }

  const position = Math.max(-1, ...product.colors.map((c) => c.position)) + 1; // thêm vào cuối
  await db.productColor.create({ data: { productId, key, name, family, hex: saved.hex, image: saved.url, position } });
  afterChange();
  return { ok: true, message: "Đã thêm màu" };
}

export async function deleteColor(colorId: number): Promise<string | null> {
  await requireAdmin();
  const color = await db.productColor.findUnique({
    where: { id: colorId },
    include: { product: { select: { active: true, _count: { select: { colors: true } } } } },
  });
  if (!color) return "Không tìm thấy màu.";
  if (color.product.active && color.product._count.colors <= 1) {
    return "Sản phẩm đang bán cần ít nhất 1 màu. Ẩn sản phẩm trước khi xoá màu cuối.";
  }
  await db.productColor.delete({ where: { id: colorId } });
  await deleteProductImage(color.image); // chỉ xoá ảnh do admin tải lên, ảnh Savani giữ nguyên
  afterChange();
  return null;
}

/** Đưa một màu lên đầu → ảnh của màu đó thành ảnh đại diện ở cửa hàng */
export async function makeColorPrimary(colorId: number): Promise<string | null> {
  await requireAdmin();
  const color = await db.productColor.findUnique({ where: { id: colorId }, select: { productId: true } });
  if (!color) return "Không tìm thấy màu.";
  const colors = await db.productColor.findMany({ where: { productId: color.productId }, orderBy: { position: "asc" } });
  const ordered = [colors.find((c) => c.id === colorId)!, ...colors.filter((c) => c.id !== colorId)];
  // transaction: đánh số lại tất cả cùng lúc, lỗi giữa chừng thì không đổi gì
  await db.$transaction(ordered.map((c, position) => db.productColor.update({ where: { id: c.id }, data: { position } })));
  afterChange();
  return null;
}
