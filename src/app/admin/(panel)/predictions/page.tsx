import { Brain, Check, ChevronLeft, ChevronRight, Gauge, Shirt, Target, X } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { Suspense } from "react";
import { MODEL_NAMES, type PredictionFilter, listPredictions, predictionSummary } from "@/lib/admin/predictions";
import { requireAdmin } from "@/lib/admin/session";
import { productSku } from "@/lib/format";
import { PageTitle } from "../ui";

export const metadata: Metadata = { title: "Dự đoán bán chạy" };

// Dự đoán áo bán chạy bằng học máy (ml/ → src/data/ml-predictions.json): điểm mô hình, yếu tố ảnh hưởng, bảng áo.

const FILTERS: [PredictionFilter | undefined, string][] = [
  [undefined, "Tất cả"],
  ["bestseller", "Đoán bán chạy"],
  ["wrong", "Đoán sai"],
  ["new", "Áo mới thêm"],
];

function predictionsHref(filter?: PredictionFilter, page = 1) {
  const params = new URLSearchParams();
  if (filter) params.set("filter", filter);
  if (page > 1) params.set("page", String(page));
  const s = params.toString();
  return `/admin/predictions${s ? `?${s}` : ""}`;
}

const pct = (v: number) => `${Math.round(v * 100)}%`;
const score = (v: number) => v.toFixed(2).replace(".", ",");
const dateLabel = new Intl.DateTimeFormat("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "Asia/Ho_Chi_Minh" });

export default function AdminPredictionsPage({ searchParams }: PageProps<"/admin/predictions">) {
  return (
    <>
      <PageTitle>Dự đoán bán chạy</PageTitle>
      <Suspense fallback={<div className="h-96 animate-pulse rounded-md bg-white" />}>
        <PredictionsView searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function PredictionsView({ searchParams }: Pick<PageProps<"/admin/predictions">, "searchParams">) {
  await requireAdmin();
  const params = await searchParams;
  const filter = FILTERS.find(([f]) => f && f === params.filter)?.[0];
  const { counts, items, total, pages, page } = await listPredictions({ filter, page: Math.max(1, Number(params.page) || 1) });
  const { model, metrics, importance, trainedAt, rows } = predictionSummary;

  const chip = (active: boolean) =>
    `rounded-full border px-3 py-1.5 text-xs font-semibold ${active ? "border-ink bg-ink text-white" : "border-line bg-white hover:border-ink"}`;

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-3">
        <StatTile icon={<Brain size={18} />} label="Mô hình" value={MODEL_NAMES[model] ?? model}>
          Học từ {rows} áo · {dateLabel.format(trainedAt)}
        </StatTile>
        <StatTile icon={<Target size={18} />} label="F1" value={score(metrics.f1)}>
          ± {score(metrics.f1Std)} · đoán bừa {score(metrics.baselineF1)}
        </StatTile>
        <StatTile icon={<Gauge size={18} />} label="ROC-AUC" value={score(metrics.auc)}>
          ± {score(metrics.aucStd)} · đoán bừa {score(metrics.baselineAuc)}
        </StatTile>
      </div>

      <section className="mt-4 rounded-md border border-line bg-white p-5">
        <h2 className="mb-3 text-sm font-extrabold">Yếu tố ảnh hưởng</h2>
        <ImportanceChart items={importance} />
      </section>

      <div className="mt-6 flex flex-wrap gap-1.5">
        {FILTERS.map(([f, label]) => (
          <Link key={label} href={predictionsHref(f)} className={chip(f === filter)}>
            {label}
            <span className={`ml-1.5 ${f === filter ? "text-white/70" : "text-subtle"}`}>{counts[f ?? "all"]}</span>
          </Link>
        ))}
      </div>

      <div className="mt-3 overflow-x-auto rounded-md border border-line bg-white">
        {items.length === 0 ? (
          <div className="grid place-items-center py-20 text-subtle">
            <Shirt size={32} strokeWidth={1.4} />
            <p className="mt-3 text-sm font-semibold">Không có áo</p>
          </div>
        ) : (
          <table className="w-full min-w-[640px] text-sm">
            <thead className="border-b border-line text-left text-xs text-muted uppercase">
              <tr>
                <th className="px-4 py-3 font-semibold">Sản phẩm</th>
                <th className="w-52 px-4 py-3 font-semibold">Khả năng bán chạy</th>
                <th className="px-4 py-3 text-center font-semibold">Dự đoán</th>
                <th className="px-4 py-3 text-center font-semibold">Thực tế</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {items.map((p) => {
                const href = `/admin/products/${p.id}`;
                const pr = p.prediction;
                return (
                  <tr key={p.id} className={`hover:bg-surface ${p.active ? "" : "text-muted"}`}>
                    <td className="p-0">
                      <Link href={href} className="flex items-center gap-3 px-4 py-2.5">
                        <span className={`relative size-11 shrink-0 overflow-hidden rounded bg-surface ${p.active ? "" : "opacity-50"}`}>
                          {p.image && <Image src={p.image} alt="" fill sizes="44px" className="object-cover" />}
                        </span>
                        <span className="min-w-0">
                          <span className="line-clamp-1 font-semibold">{p.name}</span>
                          <span className="text-xs text-muted">
                            {productSku(p.id)} · {p.category.name}
                          </span>
                        </span>
                      </Link>
                    </td>
                    <td className="px-4 py-2.5">
                      {pr ? (
                        <span className="flex items-center gap-2" title={`${pct(pr.probability)} khả năng bán chạy`}>
                          <span className="h-2 flex-1 overflow-hidden rounded-full bg-surface">
                            <span
                              className={`block h-full rounded-full ${pr.predicted ? "bg-sale" : "bg-ink/40"}`}
                              style={{ width: pct(pr.probability) }}
                            />
                          </span>
                          <span className="w-9 text-right font-bold">{pct(pr.probability)}</span>
                        </span>
                      ) : (
                        <span className="text-xs text-subtle">Chưa dự đoán</span>
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-center">{pr && <Verdict on={pr.predicted} />}</td>
                    <td className="px-4 py-2.5 text-center">
                      {pr?.actual == null ? (
                        <span className="text-xs text-subtle">—</span>
                      ) : (
                        <span className="inline-flex items-center gap-1">
                          <Verdict on={pr.actual} />
                          {pr.actual !== pr.predicted && (
                            <span className="rounded bg-sale-soft px-1.5 text-[11px] font-bold text-sale">sai</span>
                          )}
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      <div className="mt-4 flex items-center justify-between text-sm text-muted">
        <span>{total} áo</span>
        {pages > 1 && (
          <nav className="flex items-center gap-2" aria-label="Chuyển trang">
            <PageLink href={page > 1 ? predictionsHref(filter, page - 1) : null} label="Trang trước">
              <ChevronLeft size={16} />
            </PageLink>
            <span className="px-2">
              {page} / {pages}
            </span>
            <PageLink href={page < pages ? predictionsHref(filter, page + 1) : null} label="Trang sau">
              <ChevronRight size={16} />
            </PageLink>
          </nav>
        )}
      </div>
    </>
  );
}

/** ✓ đỏ = bán chạy · ✗ xám = không */
function Verdict({ on }: { on: boolean }) {
  return on ? (
    <Check size={18} strokeWidth={2.4} className="inline text-sale" aria-label="Bán chạy" />
  ) : (
    <X size={18} strokeWidth={2} className="inline text-subtle" aria-label="Không" />
  );
}

// Cột ngang bằng div: dài theo tỉ lệ với yếu tố mạnh nhất. Yếu tố ≤ 0 (không giúp gì) gộp thành một dòng chữ.
function ImportanceChart({ items }: { items: { feature: string; label: string; value: number }[] }) {
  const useful = items.filter((d) => d.value > 0.001);
  const rest = items.filter((d) => d.value <= 0.001);
  const max = Math.max(...useful.map((d) => d.value), 0.001);
  return (
    <>
      <ul className="space-y-2">
        {useful.map((d) => (
          <li key={d.feature} className="flex items-center gap-3 text-sm" title={`ROC-AUC giảm ${d.value.toFixed(3)} khi xáo trộn cột này`}>
            <span className="w-32 shrink-0 truncate text-muted sm:w-40">{d.label}</span>
            <span className="h-3 flex-1">
              <span className="block h-full rounded-r bg-sale" style={{ width: `${(d.value / max) * 100}%` }} />
            </span>
          </li>
        ))}
      </ul>
      {rest.length > 0 && <p className="mt-3 text-xs text-subtle">Gần như không ảnh hưởng: {rest.map((d) => d.label).join(", ")}</p>}
    </>
  );
}

function StatTile({ icon, label, value, children }: { icon: ReactNode; label: string; value: ReactNode; children: ReactNode }) {
  return (
    <div className="rounded-md border border-line bg-white p-5">
      <span className="flex items-center gap-2 text-xs font-semibold text-muted uppercase">
        {icon} {label}
      </span>
      <span className="mt-2 block text-3xl font-extrabold">{value}</span>
      <span className="mt-1 block text-xs text-muted">{children}</span>
    </div>
  );
}

function PageLink({ href, label, children }: { href: string | null; label: string; children: ReactNode }) {
  const className = "grid size-9 place-items-center rounded-md border border-line bg-white text-ink";
  return href ? (
    <Link href={href} className={`${className} hover:border-ink`} aria-label={label}>
      {children}
    </Link>
  ) : (
    <span className={`${className} text-line`} aria-hidden>
      {children}
    </span>
  );
}
