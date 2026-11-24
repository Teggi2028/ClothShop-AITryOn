"use client";

import { Check, Loader2, Plus, Save } from "lucide-react";
import { startTransition, useActionState } from "react";
// taxonomy (không phải catalog): catalog kéo theo products.json — không nên gửi xuống trình duyệt
import { FITS, SIZE_OPTIONS, SLEEVES } from "@/data/taxonomy";
import type { ProductFormState } from "../actions";
import { Field, Switch } from "../../ui";

export type ProductFormValues = {
  name: string;
  description: string;
  material: string;
  price: number;
  compareAtPrice: number | null;
  categoryId: number;
  fit: string;
  sleeve: string;
  sizes: string[];
  isNew: boolean;
  featured: boolean;
  active: boolean;
};

// Form thông tin sản phẩm, dùng cho cả Thêm (mode "create") và Sửa (mode "edit").
// `save` là server action do trang truyền xuống (createProduct, hoặc saveProduct đã gắn sẵn id) — server kiểm tra lại toàn bộ.
export function ProductForm({
  mode,
  product,
  categories,
  save,
}: {
  mode: "create" | "edit";
  product: ProductFormValues;
  categories: { id: number; name: string }[];
  save: (prev: ProductFormState, formData: FormData) => Promise<ProductFormState>;
}) {
  const [state, action, pending] = useActionState<ProductFormState, FormData>(save, {});
  const err = (field: keyof NonNullable<ProductFormState["fieldErrors"]>) => state.fieldErrors?.[field]?.[0];

  return (
    // Không dùng <form action={action}>: React 19 tự xoá trắng form sau khi gửi → gõ sai là mất hết chữ.
    // Tự gọi action trong onSubmit thì form giữ nguyên những gì admin đã nhập.
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(() => action(data));
      }}
      className="grid gap-6 lg:grid-cols-[1fr_300px]"
    >
      <div className="space-y-5 rounded-md border border-line bg-white p-5">
        <Field label="Tên" error={err("name")}>
          <input name="name" defaultValue={product.name} required className="input" aria-invalid={!!err("name")} />
        </Field>

        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Giá bán (₫)" error={err("price")}>
            <input name="price" inputMode="numeric" defaultValue={product.price || ""} required className="input" aria-invalid={!!err("price")} />
          </Field>
          <Field label="Giá gốc (₫) — để trống nếu không giảm" error={err("compareAtPrice")}>
            <input
              name="compareAtPrice"
              inputMode="numeric"
              defaultValue={product.compareAtPrice ?? ""}
              className="input"
              aria-invalid={!!err("compareAtPrice")}
            />
          </Field>
        </div>

        <div className="grid gap-5 sm:grid-cols-3">
          <Field label="Loại" error={err("categoryId")}>
            <select name="categoryId" defaultValue={product.categoryId} className="input">
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Form" error={err("fit")}>
            <select name="fit" defaultValue={product.fit} className="input">
              {Object.entries(FITS).map(([key, f]) => (
                <option key={key} value={key}>
                  {f.name} — {f.note}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Tay áo" error={err("sleeve")}>
            <select name="sleeve" defaultValue={product.sleeve} className="input">
              {Object.entries(SLEEVES).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </Field>
        </div>

        <Field label="Cỡ" error={err("sizes")}>
          {/* Ô tick dạng viên: tick nhiều cỡ; server sắp lại đúng thứ tự */}
          <div className="flex flex-wrap gap-1.5">
            {SIZE_OPTIONS.map((size) => (
              <label key={size} className="cursor-pointer">
                <input type="checkbox" name="sizes" value={size} defaultChecked={product.sizes.includes(size)} className="peer sr-only" />
                <span className="grid h-9 min-w-11 place-items-center rounded border border-line px-2 text-sm peer-checked:border-ink peer-checked:bg-ink peer-checked:text-white peer-focus-visible:ring-2 peer-focus-visible:ring-accent">
                  {size}
                </span>
              </label>
            ))}
          </div>
        </Field>

        <Field label="Chất liệu" error={err("material")}>
          <input name="material" defaultValue={product.material} className="input" />
        </Field>

        <Field label="Mô tả" error={err("description")}>
          <textarea name="description" defaultValue={product.description} rows={6} className="input h-auto py-2.5 leading-relaxed" />
        </Field>
      </div>

      {/* Cột phải: công tắc + nút lưu (dính trên màn hình lớn để luôn bấm được) */}
      <div className="h-fit space-y-4 rounded-md border border-line bg-white p-5 lg:sticky lg:top-6">
        {/* Sản phẩm mới luôn ở trạng thái ẩn — thêm màu + ảnh xong mới bật bán */}
        {mode === "edit" && <Switch name="active" label="Đang bán" defaultChecked={product.active} />}
        <Switch name="isNew" label="Nhãn Mới" defaultChecked={product.isNew} />
        <Switch name="featured" label="Nổi bật ở trang chủ" defaultChecked={product.featured} />

        <button type="submit" disabled={pending} className="btn btn-primary w-full">
          {pending ? <Loader2 size={16} className="animate-spin" /> : mode === "create" ? <Plus size={16} /> : <Save size={16} />}
          {mode === "create" ? "Tạo & thêm màu" : "Lưu"}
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
