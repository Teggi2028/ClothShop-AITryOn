// Trạng thái đơn hàng: tên hiển thị, màu, và được chuyển sang trạng thái nào.
// Dùng chung cho trang admin (server + nút bấm ở trình duyệt) nên không đọc database ở đây.

export const ORDER_STATUSES = {
  PENDING: { label: "Chờ xác nhận", badge: "bg-promo/25 text-[#7a5c00]" },
  CONFIRMED: { label: "Đã xác nhận", badge: "bg-accent-soft text-accent" },
  SHIPPING: { label: "Đang giao", badge: "bg-[#efe9fb] text-[#6a40b0]" },
  DONE: { label: "Hoàn thành", badge: "bg-[#e5f3ea] text-success" },
  CANCELLED: { label: "Đã huỷ", badge: "bg-sale-soft text-sale" },
} as const;

export type OrderStatus = keyof typeof ORDER_STATUSES;

export const isOrderStatus = (value: unknown): value is OrderStatus =>
  typeof value === "string" && value in ORDER_STATUSES;

/** Các bước của một đơn bình thường (thanh tiến trình ở trang chi tiết) */
export const ORDER_FLOW = ["PENDING", "CONFIRMED", "SHIPPING", "DONE"] as const satisfies readonly OrderStatus[];

/** Bước tiếp theo + chữ trên nút. Đơn hoàn thành / đã huỷ thì không còn bước tiếp. */
export const NEXT_STEP: Partial<Record<OrderStatus, { to: OrderStatus; action: string }>> = {
  PENDING: { to: "CONFIRMED", action: "Xác nhận đơn" },
  CONFIRMED: { to: "SHIPPING", action: "Bắt đầu giao" },
  SHIPPING: { to: "DONE", action: "Đã giao xong" },
};

/** Được chuyển từ trạng thái nào sang trạng thái nào — server kiểm tra lại, không tin nút bấm */
export function canChangeStatus(from: OrderStatus, to: OrderStatus) {
  if (NEXT_STEP[from]?.to === to) return true;
  if (to === "CANCELLED") return from !== "DONE" && from !== "CANCELLED"; // huỷ được khi chưa hoàn thành
  if (from === "CANCELLED" && to === "PENDING") return true; // lỡ tay huỷ → mở lại
  return false;
}
