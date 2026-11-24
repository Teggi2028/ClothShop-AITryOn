import type { ReactNode } from "react";
import { ORDER_STATUSES, type OrderStatus } from "@/lib/order-status";

// Mảnh giao diện dùng chung cho các trang quản trị — giữ mọi trang cùng một kiểu.

export function PageTitle({ children, actions }: { children: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-2xl font-extrabold">{children}</h1>
      {actions}
    </div>
  );
}

/** Nhãn trạng thái đơn có màu — nhìn màu là biết đơn đang ở đâu */
export function StatusBadge({ status }: { status: string }) {
  const s = ORDER_STATUSES[status as OrderStatus];
  return (
    <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-bold whitespace-nowrap ${s?.badge ?? "bg-surface text-muted"}`}>
      {s?.label ?? status}
    </span>
  );
}

const dateTime = new Intl.DateTimeFormat("vi-VN", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Asia/Ho_Chi_Minh",
});

/** 2026-11-24T10:05Z → "17:05 24/11/2026" (giờ Việt Nam) */
export const formatDateTime = (date: Date) => dateTime.format(date);

/** Ô nhập có nhãn ở trên + lỗi màu đỏ ở dưới (form Sản phẩm, Mã giảm giá) */
export function Field({ label, error, children }: { label: string; error?: string; children: ReactNode }) {
  return (
    <div>
      <p className="mb-1.5 text-sm text-muted">{label}</p>
      {children}
      {error && <p className="mt-1 text-xs text-sale">{error}</p>}
    </div>
  );
}

// Công tắc bật/tắt là một ô tick được vẽ lại (peer-checked) → vẫn gửi đi cùng form như ô tick thường
export function Switch({
  name,
  label,
  defaultChecked,
  onChange,
}: {
  name: string;
  label: string;
  defaultChecked: boolean;
  onChange?: (checked: boolean) => void; // chỉ cần khi trang muốn phản ứng ngay (vd: xem trước)
}) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-3 text-sm font-semibold">
      {label}
      <input
        type="checkbox"
        name={name}
        defaultChecked={defaultChecked}
        onChange={onChange && ((e) => onChange(e.target.checked))}
        className="peer sr-only"
      />
      <span className="relative h-6 w-11 shrink-0 rounded-full bg-line transition peer-checked:bg-success peer-focus-visible:ring-2 peer-focus-visible:ring-accent after:absolute after:top-0.5 after:left-0.5 after:size-5 after:rounded-full after:bg-white after:shadow after:transition-all peer-checked:after:left-[22px]" />
    </label>
  );
}
