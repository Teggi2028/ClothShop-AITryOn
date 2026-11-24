"use client";

import { Check, EyeOff, Loader2, Plus, Save, Ticket } from "lucide-react";
import { startTransition, useActionState, useState } from "react";
import { formatPrice } from "@/lib/format";
import type { VoucherFormState } from "./actions";
import { Field, Switch } from "../ui";

export type VoucherFormValues = { code: string; amount: number; minOrder: number; active: boolean; showOnSite: boolean };

const digits = (text: string) => Number(text.replace(/\D/g, "")) || 0;

// Form mã giảm giá, dùng cho cả Thêm ("create") và Sửa ("edit" — mã không sửa được).
// Bên phải có thẻ xem trước: gõ tới đâu thẻ đổi tới đó, giống thẻ khách thấy trên web.
export function VoucherForm({
  mode,
  voucher,
  save,
}: {
  mode: "create" | "edit";
  voucher: VoucherFormValues;
  save: (prev: VoucherFormState, formData: FormData) => Promise<VoucherFormState>;
}) {
  const [state, action, pending] = useActionState<VoucherFormState, FormData>(save, {});
  const err = (field: keyof NonNullable<VoucherFormState["fieldErrors"]>) => state.fieldErrors?.[field]?.[0];
  const [preview, setPreview] = useState(voucher);
  const set = (patch: Partial<VoucherFormValues>) => setPreview((p) => ({ ...p, ...patch }));

  return (
    // onSubmit thay cho <form action>: React 19 tự xoá trắng form sau khi gửi (xem ProductForm)
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(() => action(data));
      }}
      className="grid max-w-3xl gap-6 md:grid-cols-[1fr_280px]"
    >
      <div className="space-y-5 rounded-md border border-line bg-white p-5">
        <Field label="Mã" error={err("code")}>
          {mode === "create" ? (
            <input
              name="code"
              defaultValue={voucher.code}
              onChange={(e) => set({ code: e.target.value.trim().toUpperCase() })} // ô tự hiện chữ in hoa (CSS); server đổi thật
              placeholder="VD: AURA50K"
              maxLength={20}
              required
              autoFocus
              className="input font-bold tracking-wide uppercase"
              aria-invalid={!!err("code")}
            />
          ) : (
            <p className="input flex items-center bg-surface font-bold tracking-wide" title="Mã không đổi được sau khi tạo">
              {voucher.code}
            </p>
          )}
        </Field>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Giảm (₫)" error={err("amount")}>
            <input
              name="amount"
              inputMode="numeric"
              defaultValue={voucher.amount || ""}
              onChange={(e) => set({ amount: digits(e.target.value) })}
              required
              className="input"
              aria-invalid={!!err("amount")}
            />
          </Field>
          <Field label="Cho đơn từ (₫)" error={err("minOrder")}>
            <input
              name="minOrder"
              inputMode="numeric"
              defaultValue={voucher.minOrder || ""}
              onChange={(e) => set({ minOrder: digits(e.target.value) })}
              required
              className="input"
              aria-invalid={!!err("minOrder")}
            />
          </Field>
        </div>
      </div>

      <div className="h-fit space-y-4 rounded-md border border-line bg-white p-5">
        <VoucherPreview voucher={preview} />
        <Switch name="active" label="Đang bật" defaultChecked={voucher.active} onChange={(active) => set({ active })} />
        <Switch name="showOnSite" label="Hiện trên web" defaultChecked={voucher.showOnSite} onChange={(showOnSite) => set({ showOnSite })} />

        <button type="submit" disabled={pending} className="btn btn-primary w-full">
          {pending ? <Loader2 size={16} className="animate-spin" /> : mode === "create" ? <Plus size={16} /> : <Save size={16} />}
          {mode === "create" ? "Tạo mã" : "Lưu"}
        </button>
        {state.message && (
          <p className={`flex items-center justify-center gap-1.5 text-sm ${state.ok ? "text-success" : "text-sale"}`} role="status">
            {state.ok && <Check size={16} />} {state.message}
          </p>
        )}
      </div>
    </form>
  );
}

/** Thẻ voucher thu nhỏ (cùng kiểu thẻ ở trang chủ). Mờ khi tắt; mã riêng có nhãn "Không hiện trên web". */
function VoucherPreview({ voucher }: { voucher: VoucherFormValues }) {
  return (
    <div>
      <div className={`flex overflow-hidden rounded-md shadow-[0_1px_6px_rgba(0,0,0,0.12)] ${voucher.active ? "" : "opacity-40 grayscale"}`}>
        <div className="grid w-12 shrink-0 place-items-center bg-promo">
          <Ticket size={20} />
        </div>
        <div className="min-w-0 flex-1 p-3 text-center">
          <p className="truncate font-extrabold text-sale">{voucher.code || "MÃ"}</p>
          <p className="mt-1 text-xs text-muted">
            Giảm {formatPrice(voucher.amount)}
            <br />
            đơn từ {formatPrice(voucher.minOrder)}
          </p>
        </div>
      </div>
      {!voucher.showOnSite && (
        <p className="mt-2 flex items-center justify-center gap-1.5 text-xs text-muted">
          <EyeOff size={13} /> Mã riêng · không hiện trên web
        </p>
      )}
    </div>
  );
}
