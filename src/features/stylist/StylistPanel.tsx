"use client";

import { Check, ChevronDown, Loader2, SlidersHorizontal, Sparkles, TriangleAlert } from "lucide-react";
import Image from "next/image";
import { type ReactNode, useEffect, useState } from "react";
import type { TryOnProduct } from "@/features/try-on/TryOnStudio";
import { formatPrice } from "@/lib/format";
import { BODY_SHAPES, BUILDS, type BodyMeasurement, type BodyShape, buildFromBmi } from "./body-shape";
import { type AiSuggestion, OCCASIONS, type Occasion } from "./occasions";
import { recommend } from "./recommend";
import { SKIN_TONES, type SkinTone, type SkinToneMeasurement } from "./skin-tone";

// Tab "Gợi ý cho bạn" ở phòng thử (PLAN.md mục 12.7). Khách vào đây vì KHÔNG BIẾT MẶC GÌ → áo gợi ý đứng đầu,
// mỗi áo 1 lý do ngắn + nút "Mặc thử".
//  - Có ảnh: AI (Claude Haiku 5.5, qua /api/stylist) nhìn ảnh + dịp mặc khách chọn → chọn áo trong shop kèm lý do.
//  - Chưa có ảnh, hoặc AI lỗi: gợi ý theo luật (RuleSuggestions) — dáng/tông da do MediaPipe đo trên trình duyệt,
//    gập trong nút "Chỉnh"; chưa đo được gì thì gợi ý áo màu trung tính dễ mặc.

type Props = {
  products: TryOnProduct[];
  photoUrl: string | null;
  photoBlob: Blob | null; // ảnh gửi cho AI gợi ý
  analyzing: boolean; // đang đo dáng / tông da
  body: BodyMeasurement | null;
  skin: SkinToneMeasurement | null | undefined;
  selectedSlug: string;
  canTryOn: boolean; // có ảnh đạt yêu cầu và không đang tạo ảnh khác
  onSelect: (slug: string, colorKey: string) => void;
  onTryOn: (slug: string, colorKey: string) => void;
};

type AiResult = { status: "done"; data: AiSuggestion } | { status: "error"; message: string };

export function StylistPanel(props: Props) {
  const { products, photoUrl, photoBlob } = props;
  const [occasion, setOccasion] = useState<Occasion>("daily");
  const [note, setNote] = useState(""); // khách đang gõ
  const [sentNote, setSentNote] = useState(""); // đã bấm "Gợi ý lại"
  // Kết quả theo (ảnh + dịp + mong muốn): đổi qua lại không phải hỏi AI lại, không tốn thêm tiền
  const [results, setResults] = useState<Record<string, AiResult>>({});
  const key = photoUrl ? `${photoUrl}|${occasion}|${sentNote}` : null;
  const result = key ? results[key] : undefined;

  // Có ảnh mà chưa có kết quả cho tổ hợp hiện tại → hỏi AI. Đổi ảnh/dịp giữa chừng thì huỷ yêu cầu cũ.
  useEffect(() => {
    if (!key || !photoBlob || results[key]) return;
    const controller = new AbortController();
    const body = new FormData();
    body.append("photo", photoBlob, "photo.jpg");
    body.append("occasion", occasion);
    if (sentNote) body.append("note", sentNote);
    fetch("/api/stylist", { method: "POST", body, signal: controller.signal })
      .then(async (res) => {
        const data = await res.json().catch(() => null);
        if (!res.ok) throw new Error(data?.error ?? "Có lỗi khi gợi ý áo. Bạn thử lại nhé.");
        return data as AiSuggestion;
      })
      .then((data) => setResults((r) => ({ ...r, [key]: { status: "done", data } })))
      .catch((e) => {
        if (controller.signal.aborted) return;
        const message = e instanceof TypeError ? "Mất kết nối tới cửa hàng. Kiểm tra mạng rồi thử lại nhé." : String(e.message);
        setResults((r) => ({ ...r, [key]: { status: "error", message } }));
      });
    return () => controller.abort();
  }, [key, photoBlob, occasion, sentNote, results]);

  if (!photoUrl || !photoBlob) return <RuleSuggestions {...props} />;

  const retry = () =>
    setResults((r) => {
      const next = { ...r };
      delete next[key!];
      return next;
    });
  const picks =
    result?.status === "done"
      ? result.data.picks.flatMap((p) => {
          const product = products.find((x) => x.slug === p.slug);
          return product ? [{ product, colorKey: p.colorKey, reason: p.reason }] : [];
        })
      : [];

  return (
    <div>
      <p className="text-sm text-muted">Bạn mặc đi đâu?</p>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {(Object.keys(OCCASIONS) as Occasion[]).map((o) => (
          <button
            key={o}
            onClick={() => setOccasion(o)}
            aria-pressed={o === occasion}
            className={`rounded-full border px-3 py-1 text-xs ${o === occasion ? "border-ink bg-ink text-white" : "border-line hover:border-ink"}`}
          >
            {OCCASIONS[o].name}
          </button>
        ))}
      </div>
      <form
        className="mt-3 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          setSentNote(note.trim());
        }}
      >
        <input
          value={note}
          onChange={(e) => setNote(e.target.value)}
          maxLength={200}
          placeholder="Thêm mong muốn, vd: thích màu tối, dưới 400k"
          className="input h-9 min-w-0 flex-1 text-xs"
          aria-label="Mong muốn thêm"
        />
        <button type="submit" disabled={note.trim() === sentNote} className="btn btn-outline h-9 shrink-0 px-3 text-xs">
          Gợi ý lại
        </button>
      </form>

      <div className="mt-5 border-t border-line pt-4">
        {!result ? (
          <>
            <p className="flex items-center gap-2 text-sm text-muted">
              <Loader2 className="shrink-0 animate-spin" size={14} /> AI đang xem ảnh và chọn áo cho bạn…
            </p>
            <ul className="mt-4 grid grid-cols-2 gap-x-3 gap-y-5" aria-hidden>
              {[0, 1, 2, 3].map((i) => (
                <li key={i} className="aspect-[37/48] animate-pulse rounded-md bg-surface" />
              ))}
            </ul>
          </>
        ) : result.status === "error" ? (
          <>
            <p className="flex items-start gap-1.5 text-xs text-sale">
              <TriangleAlert size={13} className="mt-0.5 shrink-0" />
              <span>
                {result.message}{" "}
                <button onClick={retry} className="font-bold underline">
                  Thử lại
                </button>
              </span>
            </p>
            <p className="mt-4 mb-3 text-xs text-muted">Trong lúc chờ, đây là gợi ý theo dáng người và màu da:</p>
            <RuleSuggestions {...props} />
          </>
        ) : (
          <>
            <p className="flex items-start gap-2 text-sm leading-snug">
              <Sparkles className="mt-0.5 shrink-0 text-accent" size={15} /> {result.data.summary}
            </p>
            {picks.length > 0 && <SuggestionGrid {...props} items={picks} />}
          </>
        )}
      </div>
    </div>
  );
}

function RuleSuggestions({ products, photoUrl, analyzing, body, skin, selectedSlug, canTryOn, onSelect, onTryOn }: Props) {
  const [height, setHeight] = useState("");
  const [weight, setWeight] = useState("");
  // Dáng/tông da khách tự chọn lại. Gắn với ảnh: đổi sang ảnh khác thì lựa chọn cũ hết hiệu lực
  const [picked, setPicked] = useState<{
    photoUrl: string | null;
    shape?: BodyShape;
    tone?: SkinTone;
  }>({ photoUrl: null });
  const own = picked.photoUrl === photoUrl ? picked : { photoUrl };
  const pick = (next: { shape?: BodyShape; tone?: SkinTone }) => setPicked({ ...own, ...next });

  const shape = own.shape ?? body?.shape;
  const tone = own.tone ?? skin?.tone ?? undefined;
  const build = buildFromBmi(Number(height), Number(weight)) ?? undefined;
  const recs = recommend(products, { shape, tone, build });
  const [editing, setEditing] = useState(false);

  // Một dòng tóm tắt "chọn theo gì" thay cho cả bảng hồ sơ
  const basis = [shape && BODY_SHAPES[shape].name, tone && SKIN_TONES[tone].name, build && BUILDS[build].name].filter(Boolean);
  const hasIssue = !own.shape && !own.tone && (!!body?.issue || !!skin?.issue);

  return (
    <div>
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm leading-snug">
          {analyzing ? (
            <span className="flex items-center gap-2 text-muted">
              <Loader2 className="shrink-0 animate-spin" size={14} /> Đang xem dáng người và màu da của bạn…
            </span>
          ) : basis.length > 0 ? (
            <>
              <span className="text-muted">Chọn theo: </span>
              <span className="font-bold">{basis.join(" · ")}</span>
            </>
          ) : photoUrl ? (
            <span className="text-muted">Chưa nhận ra dáng người và màu da — đây là những mẫu dễ mặc nhất.</span>
          ) : (
            <span className="text-muted">Mẫu dễ mặc cho mọi người. Chụp ảnh để AI chọn áo hợp dáng và màu da của bạn.</span>
          )}
        </p>
        <button
          onClick={() => setEditing((v) => !v)}
          aria-expanded={editing}
          className="flex shrink-0 items-center gap-1 text-xs font-bold text-accent hover:underline"
        >
          <SlidersHorizontal size={13} /> {basis.length > 0 ? "Chỉnh" : "Tự chọn"}
          <ChevronDown size={13} className={`transition ${editing ? "rotate-180" : ""}`} />
        </button>
      </div>
      {hasIssue && !editing && !analyzing && (
        <p className="mt-1 text-xs text-muted">Ảnh hơi khó đo nên gợi ý có thể chưa chuẩn — bấm “Chỉnh” để tự chọn.</p>
      )}

      {editing && (
        <div className="mt-3 rounded-md bg-surface p-4">
          <Field label="Dáng người" first>
            <Choices options={BODY_SHAPES} value={shape} measured={body?.shape} onPick={(s) => pick({ shape: s })} />
            {shape && <p className="mt-2 text-xs text-muted">{BODY_SHAPES[shape].note}</p>}
            {body?.issue && !own.shape && <Warning>{body.issue} Kết quả có thể chưa chính xác.</Warning>}
            {photoUrl && !analyzing && !body && !own.shape && (
              <p className="mt-2 text-xs text-muted">Ảnh chưa thấy tới eo nên AI chưa đo được dáng — bạn bấm chọn giúp nhé.</p>
            )}
          </Field>

          <Field
            label="Tông da"
            extra={
              skin && (
                <span className="size-3 rounded-full border border-line" style={{ background: skin.hex }} title="Màu da AI đo được" />
              )
            }
          >
            <Choices options={SKIN_TONES} value={tone} measured={skin?.tone ?? undefined} onPick={(t) => pick({ tone: t })} />
            {skin?.issue && !own.tone && <Warning>{skin.issue}</Warning>}
          </Field>

          <Field label="Chiều cao & cân nặng (tuỳ chọn)">
            <div className="grid grid-cols-2 gap-2">
              <NumberInput label="Chiều cao" unit="cm" value={height} onChange={setHeight} />
              <NumberInput label="Cân nặng" unit="kg" value={weight} onChange={setWeight} />
            </div>
            <p className="mt-2 text-xs text-muted">{build ? BUILDS[build].name : "Nhập để gợi ý chính xác hơn."}</p>
          </Field>
        </div>
      )}

      <SuggestionGrid
        items={recs.map((r) => ({ product: r.product, colorKey: r.colorKey, reason: r.reasons[0] }))}
        selectedSlug={selectedSlug}
        canTryOn={canTryOn}
        onSelect={onSelect}
        onTryOn={onTryOn}
      />
      {!photoUrl && <p className="mt-4 text-center text-xs text-muted">Chụp hoặc tải ảnh lên để bấm “Mặc thử”.</p>}
    </div>
  );
}

type GridItem = { product: TryOnProduct; colorKey: string; reason?: string };

// Lưới 2 cột kiểu trang cửa hàng: ảnh, tên, giá, 1 lý do, nút "Mặc thử". Dùng chung cho gợi ý AI và gợi ý theo luật.
function SuggestionGrid({
  items,
  selectedSlug,
  canTryOn,
  onSelect,
  onTryOn,
}: Pick<Props, "selectedSlug" | "canTryOn" | "onSelect" | "onTryOn"> & { items: GridItem[] }) {
  return (
    <ul className="mt-4 grid grid-cols-2 gap-x-3 gap-y-5">
      {items.map(({ product, colorKey, reason }) => {
        const color = product.colors.find((c) => c.key === colorKey) ?? product.colors[0];
        const select = () => onSelect(product.slug, color.key);
        const selected = product.slug === selectedSlug;
        return (
          <li key={product.slug} className="flex flex-col">
            <button
              onClick={select}
              className={`relative aspect-[37/48] w-full overflow-hidden rounded-md bg-surface ring-offset-2 ${selected ? "ring-2 ring-accent" : ""}`}
              aria-label={`Chọn ${product.name} — ${color.name}`}
              aria-pressed={selected}
            >
              <Image src={color.image} alt="" fill sizes="(min-width: 1024px) 170px, 50vw" className="object-cover" />
            </button>
            <button onClick={select} className="mt-2 line-clamp-2 text-left text-xs leading-snug font-bold hover:text-accent">
              {product.name}
            </button>
            <p className="mt-0.5 text-xs font-bold text-sale">{formatPrice(product.price)}</p>
            {reason && (
              <p className="mt-1 flex gap-1 text-[11px] leading-snug text-muted">
                <Check size={12} className="mt-px shrink-0 text-success" /> {reason}
              </p>
            )}
            {/* mt-auto: đẩy nút xuống đáy thẻ để các nút trong cùng hàng thẳng nhau */}
            <div className="mt-auto pt-2">
              <button
                onClick={() => onTryOn(product.slug, color.key)}
                disabled={!canTryOn}
                title={canTryOn ? undefined : "Chụp hoặc tải ảnh của bạn lên trước"}
                className="btn btn-outline h-8 w-full gap-1 px-2 text-xs"
              >
                <Sparkles size={13} /> Mặc thử
              </button>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function Field({ label, extra, first, children }: { label: string; extra?: ReactNode; first?: boolean; children: ReactNode }) {
  return (
    <div className={first ? "" : "mt-5"}>
      <p className="mb-2 flex items-center gap-2 text-sm text-muted">
        {label} {extra}
      </p>
      {children}
    </div>
  );
}

// Nút chọn dạng viên thuốc (giống bộ lọc danh mục). Lựa chọn AI đo được có nhãn "AI".
function Choices<K extends string>({
  options,
  value,
  measured,
  onPick,
}: {
  options: Record<K, { short: string }>;
  value: K | undefined;
  measured: K | undefined;
  onPick: (key: K) => void;
}) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {(Object.keys(options) as K[]).map((key) => (
        <button
          key={key}
          onClick={() => onPick(key)}
          aria-pressed={key === value}
          className={`rounded-full border px-3 py-1 text-xs ${key === value ? "border-ink bg-ink text-white" : "border-line hover:border-ink"}`}
        >
          {options[key].short}
          {key === measured && <span className="ml-1 text-[10px] opacity-70">· AI</span>}
        </button>
      ))}
    </div>
  );
}

function Warning({ children }: { children: ReactNode }) {
  return (
    <p className="mt-2 flex items-start gap-1.5 text-xs text-sale">
      <TriangleAlert size={13} className="mt-0.5 shrink-0" /> <span>{children}</span>
    </p>
  );
}

function NumberInput({
  label,
  unit,
  value,
  onChange,
}: {
  label: string;
  unit: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <label className="relative block">
      <span className="sr-only">{label}</span>
      <input
        type="number"
        inputMode="numeric"
        min={0}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={label}
        className="input h-10 pr-9 text-sm"
      />
      <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-xs text-subtle">{unit}</span>
    </label>
  );
}
