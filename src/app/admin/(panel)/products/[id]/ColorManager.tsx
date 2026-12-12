"use client";

import { ImagePlus, Loader2, Plus, Star, Trash2 } from "lucide-react";
import Image from "next/image";
import { useState, useTransition } from "react";
import { COLOR_FAMILIES } from "@/data/taxonomy";
import { type ColorFormState, deleteColor, makeColorPrimary } from "../actions";

type Color = { id: number; name: string; family: string; hex: string; image: string };

// Màu + ảnh của sản phẩm: thêm (tải ảnh), xoá, đưa lên đầu (ảnh đầu tiên = ảnh đại diện ở cửa hàng).
export function ColorManager({
  colors,
  add,
}: {
  colors: Color[];
  add: (prev: ColorFormState, formData: FormData) => Promise<ColorFormState>;
}) {
  const [busyId, setBusyId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  function run(id: number, task: () => Promise<string | null>) {
    setBusyId(id);
    setError(null);
    startTransition(async () => {
      setError(await task());
      setBusyId(null);
    });
  }

  return (
    <section className="mt-6 rounded-md border border-line bg-white p-5">
      <p className="mb-3 text-sm text-muted">Màu ({colors.length})</p>
      {error && (
        <p className="mb-3 text-sm text-sale" role="alert">
          {error}
        </p>
      )}
      <ul className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-6">
        {colors.map((c, i) => (
          <li key={c.id} className={busyId === c.id ? "opacity-50" : ""}>
            <div className="group relative aspect-[37/48] overflow-hidden rounded border border-line bg-surface">
              <Image src={c.image} alt={c.name} fill sizes="(min-width: 1024px) 160px, (min-width: 640px) 25vw, 50vw" className="object-cover" />
              {i === 0 && (
                <span className="absolute top-1.5 left-1.5 rounded bg-ink px-1.5 py-0.5 text-[10px] font-bold text-white">Ảnh chính</span>
              )}
              <div className="absolute top-1.5 right-1.5 flex flex-col gap-1">
                {i > 0 && (
                  <IconButton label="Đặt làm ảnh chính" onClick={() => run(c.id, () => makeColorPrimary(c.id))}>
                    <Star size={14} />
                  </IconButton>
                )}
                <IconButton
                  label="Xoá màu"
                  danger
                  onClick={() => window.confirm(`Xoá màu "${c.name}"?`) && run(c.id, () => deleteColor(c.id))}
                >
                  <Trash2 size={14} />
                </IconButton>
              </div>
            </div>
            <p className="mt-1.5 flex items-center gap-1.5 text-xs">
              <span className="size-3 shrink-0 rounded-full border border-line" style={{ background: c.hex }} />
              <span className="truncate">{c.name}</span>
            </p>
          </li>
        ))}
        <li>
          <AddColor add={add} />
        </li>
      </ul>
    </section>
  );
}

function IconButton({ label, danger, onClick, children }: { label: string; danger?: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      aria-label={label}
      className={`grid size-7 place-items-center rounded-full bg-white/90 shadow ${danger ? "text-sale hover:bg-sale hover:text-white" : "text-ink hover:bg-ink hover:text-white"}`}
    >
      {children}
    </button>
  );
}

// Ô "thêm màu": bấm vào khung để chọn ảnh (xem trước ngay), gõ tên màu, chọn nhóm màu (cho bộ lọc màu ở cửa hàng)
function AddColor({ add }: { add: (prev: ColorFormState, formData: FormData) => Promise<ColorFormState> }) {
  const [state, setState] = useState<ColorFormState>({});
  const [preview, setPreview] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function showPreview(file?: File) {
    setPreview((old) => {
      if (old) URL.revokeObjectURL(old); // giải phóng ảnh xem trước cũ khỏi bộ nhớ
      return file ? URL.createObjectURL(file) : null;
    });
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const data = new FormData(form);
        startTransition(async () => {
          const result = await add({}, data);
          setState(result);
          // Thêm xong thì xoá trắng ô để thêm màu tiếp; lỗi thì giữ nguyên cho admin sửa
          if (result.ok) {
            form.reset();
            showPreview();
          }
        });
      }}
      className="space-y-1.5"
    >
      <label className="relative grid aspect-[37/48] cursor-pointer place-items-center overflow-hidden rounded border border-dashed border-line bg-surface text-subtle hover:border-ink hover:text-ink">
        {preview ? (
          // eslint-disable-next-line @next/next/no-img-element -- ảnh xem trước tạm (blob), next/image không cần thiết
          <img src={preview} alt="" className="absolute inset-0 size-full object-contain" />
        ) : (
          <span className="flex flex-col items-center gap-1 text-xs font-semibold">
            <ImagePlus size={26} strokeWidth={1.4} /> Ảnh
          </span>
        )}
        <input
          type="file"
          name="image"
          accept="image/jpeg,image/png,image/webp"
          required
          className="sr-only"
          onChange={(e) => showPreview(e.target.files?.[0])}
        />
      </label>
      <input name="name" required maxLength={60} placeholder="Tên màu, vd: Đen 001" aria-label="Tên màu" className="input h-8 px-2 text-xs" />
      <select name="family" required defaultValue="" aria-label="Nhóm màu" className="input h-8 px-2 text-xs">
        <option value="" disabled>
          Nhóm màu…
        </option>
        {Object.entries(COLOR_FAMILIES).map(([key, f]) => (
          <option key={key} value={key}>
            {f.name}
          </option>
        ))}
      </select>
      <button type="submit" disabled={pending} className="btn btn-primary h-8 w-full px-2 text-xs">
        {pending ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />} Thêm màu
      </button>
      {state.message && <p className={`text-xs ${state.ok ? "text-success" : "text-sale"}`}>{state.message}</p>}
    </form>
  );
}
