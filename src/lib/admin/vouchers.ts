import "server-only";
import { db } from "@/lib/db";

// Đọc mã giảm giá cho trang admin: thấy cả mã đã tắt / mã riêng, KHÔNG "use cache" (admin luôn cần số mới nhất).
// "Đã dùng" chỉ đếm đơn không bị huỷ; Order.voucherCode lưu đúng mã (IN HOA) lúc đặt.

const NOT_CANCELLED = { status: { not: "CANCELLED" } };

export async function getAdminVouchers() {
  const [vouchers, usage] = await Promise.all([
    db.voucher.findMany({ orderBy: [{ amount: "asc" }, { minOrder: "asc" }] }), // thứ tự cố định: bật/tắt không làm dòng nhảy chỗ
    db.order.groupBy({
      by: ["voucherCode"],
      where: { ...NOT_CANCELLED, voucherCode: { not: null } },
      _count: true,
      _sum: { discount: true },
    }),
  ]);
  return vouchers.map((v) => {
    const u = usage.find((row) => row.voucherCode === v.code);
    return { ...v, used: u?._count ?? 0, totalDiscount: u?._sum.discount ?? 0 };
  });
}

export async function getAdminVoucher(id: number) {
  const voucher = await db.voucher.findUnique({ where: { id } });
  if (!voucher) return null;
  const [used, anyOrder] = await Promise.all([
    db.order.count({ where: { ...NOT_CANCELLED, voucherCode: voucher.code } }),
    db.order.count({ where: { voucherCode: voucher.code } }), // kể cả đơn huỷ — còn đơn nào thì không cho xoá mã
  ]);
  return { ...voucher, used, deletable: anyOrder === 0 };
}
