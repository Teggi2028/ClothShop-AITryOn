"use server";

import { refresh, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { money } from "@/lib/admin/money";
import { requireAdmin } from "@/lib/admin/session";
import { db } from "@/lib/db";
import { VOUCHER_CODE_PATTERN, normalizeVoucherCode } from "@/lib/vouchers";

// Server action cho trang Mã giảm giá. Sửa xong: updateTag("vouchers") → thẻ voucher ở cửa hàng cập nhật ngay;
// refresh() → vẽ lại trang admin. Trang đặt hàng không dùng cache nên mã vừa tắt là hết dùng được ngay.
// Mọi hàm đều gọi requireAdmin() trước (server action là địa chỉ ai cũng gửi tới được).

function afterChange() {
  updateTag("vouchers");
  refresh();
}

export type VoucherFormState = {
  ok?: boolean;
  message?: string;
  fieldErrors?: Partial<Record<"code" | "amount" | "minOrder", string[]>>;
};

const codeSchema = z
  .string()
  .transform(normalizeVoucherCode)
  .pipe(z.string().regex(VOUCHER_CODE_PATTERN, "3–20 ký tự, chỉ chữ không dấu và số"));

const voucherSchema = z
  .object({
    amount: money.pipe(z.number().min(1_000, "Ít nhất 1.000₫").max(10_000_000, "Quá lớn")),
    minOrder: money.pipe(z.number().min(0).max(1_000_000_000, "Quá lớn")),
    active: z.boolean(),
    showOnSite: z.boolean(),
  })
  // Đơn tối thiểu > số tiền giảm → tiền hàng luôn lớn hơn tiền giảm, đơn không bao giờ âm
  .refine((v) => v.minOrder > v.amount, { path: ["minOrder"], message: "Phải lớn hơn số tiền giảm" });

function parseVoucherForm(formData: FormData) {
  return voucherSchema.safeParse({
    amount: formData.get("amount"),
    minOrder: formData.get("minOrder"),
    active: formData.has("active"), // ô tick: có tick mới gửi
    showOnSite: formData.has("showOnSite"),
  });
}

const invalid = (error: z.ZodError): VoucherFormState => ({
  ok: false,
  message: "Kiểm tra lại các ô màu đỏ.",
  fieldErrors: z.flattenError(error).fieldErrors as VoucherFormState["fieldErrors"],
});

export async function createVoucher(_prev: VoucherFormState, formData: FormData): Promise<VoucherFormState> {
  await requireAdmin();
  const code = codeSchema.safeParse(formData.get("code") ?? "");
  const parsed = parseVoucherForm(formData);
  if (!code.success || !parsed.success) {
    return {
      ok: false,
      message: "Kiểm tra lại các ô màu đỏ.",
      fieldErrors: {
        ...(parsed.success ? {} : invalid(parsed.error).fieldErrors),
        ...(code.success ? {} : { code: code.error.issues.map((i) => i.message) }),
      },
    };
  }
  if (await db.voucher.count({ where: { code: code.data } })) {
    return { ok: false, fieldErrors: { code: ["Mã này đã có"] } };
  }
  await db.voucher.create({ data: { code: code.data, ...parsed.data } });
  afterChange();
  redirect("/admin/vouchers");
}

/** Sửa số tiền / điều kiện / công tắc. Mã (code) không đổi được: đơn cũ tham chiếu theo mã. */
export async function saveVoucher(id: number, _prev: VoucherFormState, formData: FormData): Promise<VoucherFormState> {
  await requireAdmin();
  const parsed = parseVoucherForm(formData);
  if (!parsed.success) return invalid(parsed.error);
  const { count } = await db.voucher.updateMany({ where: { id }, data: parsed.data });
  if (!count) return { ok: false, message: "Không tìm thấy mã." };
  afterChange();
  return { ok: true, message: "Đã lưu" };
}

/** Công tắc bật/tắt ở bảng mã. Trả về câu lỗi hoặc null. */
export async function setVoucherActive(id: number, active: boolean): Promise<string | null> {
  await requireAdmin();
  const { count } = await db.voucher.updateMany({ where: { id }, data: { active } });
  if (!count) return "Không tìm thấy mã.";
  afterChange();
  return null;
}

/** Xoá hẳn — chỉ khi chưa có đơn nào dùng mã (gõ nhầm lúc tạo). Mã đã dùng thì tắt thay vì xoá. */
export async function deleteVoucher(id: number): Promise<string | null> {
  await requireAdmin();
  const voucher = await db.voucher.findUnique({ where: { id } });
  if (!voucher) return "Không tìm thấy mã.";
  if (await db.order.count({ where: { voucherCode: voucher.code } })) return "Mã đã có đơn dùng — chỉ tắt được, không xoá.";
  await db.voucher.delete({ where: { id } });
  afterChange();
  redirect("/admin/vouchers");
}
