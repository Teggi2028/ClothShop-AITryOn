"use client";

import { useOptimistic, useTransition } from "react";

// Công tắc bật/tắt trong bảng admin (Sản phẩm: Đang bán / Đã ẩn · Mã giảm giá: Đang bật / Đã tắt).
// `action` là server action đã gắn sẵn id (vd setProductActive.bind(null, id)), trả về câu lỗi hoặc null.
// useOptimistic: công tắc gạt ngay khi bấm, không phải chờ server; server báo lỗi thì tự gạt về như cũ.
export function ActiveToggle({
  active,
  label,
  on,
  off,
  action,
}: {
  active: boolean;
  label: string; // tên thứ đang bật/tắt — cho trình đọc màn hình
  on: { text: string; title: string };
  off: { text: string; title: string };
  action: (next: boolean) => Promise<string | null>;
}) {
  const [pending, startTransition] = useTransition();
  const [shown, setShown] = useOptimistic(active);
  const state = shown ? on : off;

  function toggle() {
    startTransition(async () => {
      setShown(!shown);
      const error = await action(!shown);
      if (error) window.alert(error);
    });
  }

  return (
    <button
      type="button"
      role="switch"
      aria-checked={shown}
      aria-label={label}
      title={state.title}
      onClick={toggle}
      disabled={pending}
      className="flex items-center gap-2 text-xs font-semibold disabled:opacity-60"
    >
      <span className={`relative h-5 w-9 rounded-full transition ${shown ? "bg-success" : "bg-line"}`}>
        <span className={`absolute top-0.5 size-4 rounded-full bg-white shadow transition-all ${shown ? "left-[18px]" : "left-0.5"}`} />
      </span>
      <span className={shown ? "text-success" : "text-subtle"}>{state.text}</span>
    </button>
  );
}
