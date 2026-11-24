"use client";

import { Loader2, Trash2 } from "lucide-react";
import { useTransition } from "react";

// Nút xoá mã (chỉ hiện khi chưa có đơn nào dùng). Hỏi lại trước khi xoá; xoá xong server tự chuyển về danh sách.
export function DeleteVoucherButton({ code, action }: { code: string; action: () => Promise<string | null> }) {
  const [pending, startTransition] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => {
        if (!window.confirm(`Xoá mã ${code}?`)) return;
        startTransition(async () => {
          const error = await action();
          if (error) window.alert(error);
        });
      }}
      className="flex items-center gap-1.5 rounded-md px-3 py-2 text-sm text-muted hover:bg-sale-soft hover:text-sale disabled:opacity-60"
    >
      {pending ? <Loader2 size={15} className="animate-spin" /> : <Trash2 size={15} />} Xoá mã
    </button>
  );
}
