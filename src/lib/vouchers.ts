// Mã giảm giá — phần dùng chung cho trình duyệt lẫn server (không đọc database ở đây).
// Danh sách mã nằm trong bảng Voucher; đọc ở src/lib/voucher-data.ts (server), sửa ở /admin/vouchers.
import { formatPrice } from "./format";

export type Voucher = { code: string; amount: number; minOrder: number };

/** " aura30k " → "AURA30K" — khách gõ kiểu nào cũng khớp */
export const normalizeVoucherCode = (raw: string) => raw.trim().toUpperCase();

/** Mã hợp lệ: 3–20 ký tự, chỉ chữ in hoa không dấu và số */
export const VOUCHER_CODE_PATTERN = /^[A-Z0-9]{3,20}$/;

export const VOUCHER_NOT_FOUND = "Mã giảm giá không tồn tại hoặc đã hết hạn";

/** Đơn chưa đủ điều kiện → câu báo lỗi; đủ → null */
export function voucherMinOrderError(voucher: Voucher, subtotal: number) {
  return subtotal < voucher.minOrder ? `Mã ${voucher.code} áp dụng cho đơn từ ${formatPrice(voucher.minOrder)}` : null;
}
