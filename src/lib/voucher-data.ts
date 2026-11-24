import "server-only";
import { cacheTag } from "next/cache";
import { db } from "./db";
import { type Voucher, normalizeVoucherCode } from "./vouchers";

// Đọc mã giảm giá từ database (chỉ chạy ở server).
// Trang admin sửa mã xong gọi updateTag("vouchers") để các thẻ voucher ở cửa hàng cập nhật ngay.

const PUBLIC_FIELDS = { code: true, amount: true, minOrder: true } as const;

/** Mã đang bật + được phép hiện trên web → thẻ voucher ở trang chủ / cửa hàng / trang sản phẩm */
export async function getSiteVouchers(): Promise<Voucher[]> {
  "use cache";
  cacheTag("vouchers");
  return db.voucher.findMany({
    where: { active: true, showOnSite: true },
    orderBy: [{ amount: "asc" }, { minOrder: "asc" }],
    select: PUBLIC_FIELDS,
  });
}

/**
 * Tìm một mã đang bật (kể cả mã riêng không hiện trên web). KHÔNG dùng cache:
 * lúc đặt hàng phải đọc đúng trạng thái mới nhất (admin vừa tắt mã thì không dùng được nữa).
 */
export async function findActiveVoucher(rawCode: string): Promise<Voucher | null> {
  const code = normalizeVoucherCode(rawCode);
  if (!code) return null;
  return db.voucher.findFirst({ where: { code, active: true }, select: PUBLIC_FIELDS });
}
