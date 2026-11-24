"use server";

import { refresh } from "next/cache";
import { requireAdmin } from "@/lib/admin/session";
import { db } from "@/lib/db";
import { canChangeStatus, isOrderStatus } from "@/lib/order-status";

/** Đổi trạng thái đơn. Trả về câu lỗi (hiện cho admin) hoặc null nếu thành công. */
export async function updateOrderStatus(code: string, status: string): Promise<string | null> {
  await requireAdmin(); // server action gọi được từ bất kỳ đâu → luôn kiểm tra quyền ở đây

  if (!isOrderStatus(status)) return "Trạng thái không hợp lệ.";
  const order = await db.order.findUnique({ where: { code }, select: { status: true } });
  if (!order) return "Không tìm thấy đơn.";
  if (!isOrderStatus(order.status) || !canChangeStatus(order.status, status)) {
    return "Không chuyển được sang trạng thái này — có thể đơn vừa được người khác cập nhật.";
  }

  // where kèm trạng thái cũ: hai admin bấm cùng lúc thì chỉ một người đổi được
  const { count } = await db.order.updateMany({ where: { code, status: order.status }, data: { status } });
  if (!count) return "Đơn vừa được cập nhật ở nơi khác. Tải lại trang để xem.";

  refresh(); // vẽ lại trang hiện tại + chấm đỏ số đơn chờ ở menu
  return null;
}
