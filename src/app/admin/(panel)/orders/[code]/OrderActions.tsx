"use client";

import { Ban, Loader2, RotateCcw } from "lucide-react";
import { useState, useTransition } from "react";
import { NEXT_STEP, type OrderStatus } from "@/lib/order-status";
import { updateOrderStatus } from "../actions";

// Nút đổi trạng thái ở trang chi tiết đơn: 1 nút chính (bước tiếp theo) + nút huỷ / mở lại.
export function OrderActions({ code, status }: { code: string; status: OrderStatus }) {
  const [pending, startTransition] = useTransition();
  const [busy, setBusy] = useState<OrderStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  const next = NEXT_STEP[status];

  function change(to: OrderStatus, confirmText?: string) {
    if (confirmText && !window.confirm(confirmText)) return;
    setBusy(to);
    setError(null);
    startTransition(async () => {
      setError(await updateOrderStatus(code, to));
      setBusy(null);
    });
  }

  const spinner = (to: OrderStatus) => pending && busy === to && <Loader2 size={16} className="animate-spin" />;

  return (
    <div className="flex flex-col items-end gap-2">
      <div className="flex flex-wrap justify-end gap-2">
        {status !== "DONE" && status !== "CANCELLED" && (
          <button
            onClick={() => change("CANCELLED", `Huỷ đơn ${code}?`)}
            disabled={pending}
            className="btn h-10 border-line bg-white px-4 text-sm text-sale hover:border-sale"
          >
            {spinner("CANCELLED") || <Ban size={16} />} Huỷ đơn
          </button>
        )}
        {status === "CANCELLED" && (
          <button onClick={() => change("PENDING")} disabled={pending} className="btn btn-outline h-10 px-4 text-sm">
            {spinner("PENDING") || <RotateCcw size={16} />} Mở lại đơn
          </button>
        )}
        {next && (
          <button onClick={() => change(next.to)} disabled={pending} className="btn btn-primary h-10 px-5 text-sm">
            {spinner(next.to)} {next.action}
          </button>
        )}
      </div>
      {error && (
        <p className="text-sm text-sale" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
