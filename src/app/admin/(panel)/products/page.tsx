import { ChevronLeft, ChevronRight, Pencil, Plus, Search, Shirt } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import {
  type ProductStatusFilter,
  countProductsByStatus,
  getAdminCategories,
  listAdminProducts,
} from "@/lib/admin/products";
import { requireAdmin } from "@/lib/admin/session";
import { discountPercent, formatPrice, productSku } from "@/lib/format";
import { PageTitle } from "../ui";
import { ActiveToggle } from "../ActiveToggle";
import { setProductActive } from "./actions";

export const metadata: Metadata = { title: "Sản phẩm" };

type Query = { q?: string; category?: string; status?: ProductStatusFilter; page: number };

function productsHref({ q, category, status, page }: Partial<Query>) {
  const params = new URLSearchParams();
  if (category) params.set("category", category);
  if (status) params.set("status", status);
  if (q) params.set("q", q);
  if (page && page > 1) params.set("page", String(page));
  const s = params.toString();
  return `/admin/products${s ? `?${s}` : ""}`;
}

export default function AdminProductsPage({ searchParams }: PageProps<"/admin/products">) {
  return (
    <>
      <PageTitle
        actions={
          <Link href="/admin/products/new" className="btn btn-primary h-10 px-4 text-sm">
            <Plus size={16} /> Thêm sản phẩm
          </Link>
        }
      >
        Sản phẩm
      </PageTitle>
      <Suspense fallback={<div className="h-96 animate-pulse rounded-md bg-white" />}>
        <ProductsView searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function ProductsView({ searchParams }: Pick<PageProps<"/admin/products">, "searchParams">) {
  await requireAdmin();
  const params = await searchParams;
  const query: Query = {
    q: typeof params.q === "string" ? params.q.trim().slice(0, 50) : undefined,
    category: typeof params.category === "string" ? params.category : undefined,
    status: params.status === "active" || params.status === "hidden" ? params.status : undefined,
    page: Math.max(1, Number(params.page) || 1),
  };
  const [{ items, total, pages }, categories, counts] = await Promise.all([
    listAdminProducts(query),
    getAdminCategories(),
    countProductsByStatus(),
  ]);

  const chip = (active: boolean) =>
    `rounded-full border px-3 py-1.5 text-xs font-semibold ${active ? "border-ink bg-ink text-white" : "border-line bg-white hover:border-ink"}`;

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* Trạng thái bán (kèm số lượng) */}
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              [undefined, "Tất cả", counts.all],
              ["active", "Đang bán", counts.active],
              ["hidden", "Đã ẩn", counts.hidden],
            ] as const
          ).map(([status, label, count]) => (
            <Link key={label} href={productsHref({ ...query, status, page: 1 })} className={chip(status === query.status)}>
              {label}
              <span className={`ml-1.5 ${status === query.status ? "text-white/70" : "text-subtle"}`}>{count}</span>
            </Link>
          ))}
        </div>
        <form action="/admin/products" className="relative w-full sm:w-72">
          {query.category && <input type="hidden" name="category" value={query.category} />}
          {query.status && <input type="hidden" name="status" value={query.status} />}
          <Search size={16} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-subtle" />
          <input name="q" defaultValue={query.q} placeholder="Tên hoặc mã AU…" aria-label="Tìm sản phẩm" className="input h-9 pl-9 text-sm" />
        </form>
      </div>

      {/* Danh mục */}
      <div className="mt-3 flex flex-wrap gap-1.5">
        <Link href={productsHref({ ...query, category: undefined, page: 1 })} className={chip(!query.category)}>
          Mọi loại
        </Link>
        {categories.map((c) => (
          <Link key={c.slug} href={productsHref({ ...query, category: c.slug, page: 1 })} className={chip(query.category === c.slug)}>
            {c.name}
          </Link>
        ))}
      </div>

      <div className="mt-4 overflow-x-auto rounded-md border border-line bg-white">
        {items.length === 0 ? (
          <div className="grid place-items-center py-20 text-subtle">
            <Shirt size={32} strokeWidth={1.4} />
            <p className="mt-3 text-sm font-semibold">Không có sản phẩm</p>
          </div>
        ) : (
          <table className="w-full min-w-[760px] text-sm">
            <thead className="border-b border-line text-left text-xs text-muted uppercase">
              <tr>
                <th className="px-4 py-3 font-semibold">Sản phẩm</th>
                <th className="px-4 py-3 font-semibold">Loại</th>
                <th className="px-4 py-3 text-right font-semibold">Giá</th>
                <th className="px-4 py-3 font-semibold">Bán</th>
                <th className="w-12 px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {items.map((p) => {
                const href = `/admin/products/${p.id}`;
                const off = discountPercent(p.price, p.compareAtPrice);
                return (
                  <tr key={p.id} className={`hover:bg-surface ${p.active ? "" : "text-muted"}`}>
                    <td className="p-0">
                      <Link href={href} className="flex items-center gap-3 px-4 py-2.5">
                        <span className={`relative size-12 shrink-0 overflow-hidden rounded bg-surface ${p.active ? "" : "opacity-50"}`}>
                          {p.colors[0] && <Image src={p.colors[0].image} alt="" fill sizes="48px" className="object-cover" />}
                        </span>
                        <span className="min-w-0">
                          <span className="line-clamp-1 font-semibold">{p.name}</span>
                          <span className="text-xs text-muted">
                            {productSku(p.id)} · {p.colors.length} màu
                          </span>
                        </span>
                      </Link>
                    </td>
                    <td className="p-0 text-muted">
                      <Link href={href} className="block px-4 py-2.5">
                        {p.category.name}
                      </Link>
                    </td>
                    <td className="p-0 text-right whitespace-nowrap">
                      <Link href={href} className="block px-4 py-2.5">
                        <span className="font-bold">{formatPrice(p.price)}</span>
                        {off > 0 && <span className="block text-xs text-sale">-{off}%</span>}
                      </Link>
                    </td>
                    <td className="px-4 py-2.5">
                      <ActiveToggle
                        active={p.active}
                        label={p.name}
                        on={{ text: "Đang bán", title: "Đang bán — bấm để ẩn khỏi cửa hàng" }}
                        off={{ text: "Đã ẩn", title: "Đã ẩn — bấm để bán lại" }}
                        action={setProductActive.bind(null, p.id)}
                      />
                    </td>
                    <td className="p-0">
                      <Link href={href} className="grid size-12 place-items-center text-muted hover:text-ink" aria-label={`Sửa ${p.name}`}>
                        <Pencil size={16} />
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      <div className="mt-4 flex items-center justify-between text-sm text-muted">
        <span>{total} sản phẩm</span>
        {pages > 1 && (
          <nav className="flex items-center gap-2" aria-label="Chuyển trang">
            <PageLink href={query.page > 1 ? productsHref({ ...query, page: query.page - 1 }) : null} label="Trang trước">
              <ChevronLeft size={16} />
            </PageLink>
            <span className="px-2">
              {query.page} / {pages}
            </span>
            <PageLink href={query.page < pages ? productsHref({ ...query, page: query.page + 1 }) : null} label="Trang sau">
              <ChevronRight size={16} />
            </PageLink>
          </nav>
        )}
      </div>
    </>
  );
}

function PageLink({ href, label, children }: { href: string | null; label: string; children: React.ReactNode }) {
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
