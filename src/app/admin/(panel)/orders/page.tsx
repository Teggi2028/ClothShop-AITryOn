import type { Prisma } from "@prisma/client";
import { ChevronLeft, ChevronRight, ReceiptText, Search } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/admin/session";
import { db } from "@/lib/db";
import { formatPrice } from "@/lib/format";
import { ORDER_STATUSES, type OrderStatus, isOrderStatus } from "@/lib/order-status";
import { PageTitle, StatusBadge, formatDateTime } from "../ui";

export const metadata: Metadata = { title: "Đơn hàng" };

const PAGE_SIZE = 20;

type Query = { status?: OrderStatus; q?: string; page: number };

// Đường dẫn giữ nguyên các bộ lọc đang chọn, chỉ đổi phần cần đổi
function ordersHref({ status, q, page }: Partial<Query>) {
  const params = new URLSearchParams();
  if (status) params.set("status", status);
  if (q) params.set("q", q);
  if (page && page > 1) params.set("page", String(page));
  const s = params.toString();
  return `/admin/orders${s ? `?${s}` : ""}`;
}

export default function AdminOrdersPage({ searchParams }: PageProps<"/admin/orders">) {
  return (
    <>
      <PageTitle>Đơn hàng</PageTitle>
      {/* searchParams + phiên đăng nhập là dữ liệu theo lượt truy cập → nằm trong Suspense */}
      <Suspense fallback={<div className="h-96 animate-pulse rounded-md bg-white" />}>
        <OrdersView searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function OrdersView({ searchParams }: Pick<PageProps<"/admin/orders">, "searchParams">) {
  await requireAdmin();
  const params = await searchParams;
  const query: Query = {
    status: isOrderStatus(params.status) ? params.status : undefined,
    q: typeof params.q === "string" ? params.q.trim().slice(0, 50) : undefined,
    page: Math.max(1, Number(params.page) || 1),
  };

  // Tìm theo mã đơn, số điện thoại hoặc tên khách. Chỉ tìm SĐT khi từ khoá toàn là số
  // (vd "0912 345" → "0912345"); "AURA-03" không được so với SĐT chỉ vì có chữ số "03".
  const digits = query.q && /^[\d\s.+-]+$/.test(query.q) ? query.q.replace(/\D/g, "") : "";
  const search: Prisma.OrderWhereInput | undefined = query.q
    ? {
        OR: [
          { code: { contains: query.q.toUpperCase() } },
          { customerName: { contains: query.q } },
          ...(digits ? [{ phone: { contains: digits } }] : []),
        ],
      }
    : undefined;
  const where: Prisma.OrderWhereInput = { ...search, status: query.status };

  const [orders, total, counts] = await Promise.all([
    db.order.findMany({
      where,
      include: { items: { select: { quantity: true } } },
      orderBy: { createdAt: "desc" },
      skip: (query.page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
    db.order.count({ where }),
    db.order.groupBy({ by: ["status"], where: search, _count: true }), // số đơn mỗi trạng thái (theo từ khoá đang tìm)
  ]);
  const countOf = (status?: OrderStatus) =>
    counts.filter((c) => !status || c.status === status).reduce((sum, c) => sum + c._count, 0);
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <>
      {/* Thanh lọc trạng thái (kèm số đơn) + ô tìm kiếm */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {[undefined, ...(Object.keys(ORDER_STATUSES) as OrderStatus[])].map((status) => {
            const active = status === query.status;
            return (
              <Link
                key={status ?? "all"}
                href={ordersHref({ status, q: query.q })}
                aria-current={active ? "page" : undefined}
                className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${active ? "border-ink bg-ink text-white" : "border-line bg-white hover:border-ink"}`}
              >
                {status ? ORDER_STATUSES[status].label : "Tất cả"}
                <span className={`ml-1.5 ${active ? "text-white/70" : "text-subtle"}`}>{countOf(status)}</span>
              </Link>
            );
          })}
        </div>
        {/* Form GET: gõ rồi Enter → trang tải lại với ?q=…, không cần JavaScript */}
        <form action="/admin/orders" className="relative w-full sm:w-72">
          {query.status && <input type="hidden" name="status" value={query.status} />}
          <Search size={16} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-subtle" />
          <input
            name="q"
            defaultValue={query.q}
            placeholder="Mã đơn, SĐT, tên khách"
            aria-label="Tìm đơn"
            className="input h-9 pl-9 text-sm"
          />
        </form>
      </div>

      <div className="mt-4 overflow-x-auto rounded-md border border-line bg-white">
        {orders.length === 0 ? (
          <div className="grid place-items-center py-20 text-subtle">
            <ReceiptText size={32} strokeWidth={1.4} />
            <p className="mt-3 text-sm font-semibold">Không có đơn</p>
          </div>
        ) : (
          <table className="w-full min-w-[720px] text-sm">
            <thead className="border-b border-line text-left text-xs text-muted uppercase">
              <tr>
                <th className="px-4 py-3 font-semibold">Mã đơn</th>
                <th className="px-4 py-3 font-semibold">Khách</th>
                <th className="px-4 py-3 text-center font-semibold">SL</th>
                <th className="px-4 py-3 text-right font-semibold">Tổng</th>
                <th className="px-4 py-3 font-semibold">Trạng thái</th>
                <th className="px-4 py-3 font-semibold">Ngày đặt</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {orders.map((order) => {
                const href = `/admin/orders/${order.code}`;
                return (
                  // Cả dòng bấm được: mỗi ô là một link tới trang chi tiết
                  <tr key={order.id} className="hover:bg-surface">
                    <td className="p-0">
                      <Link href={href} className="block px-4 py-3 font-bold">
                        {order.code}
                      </Link>
                    </td>
                    <td className="p-0">
                      <Link href={href} className="block px-4 py-3">
                        {order.customerName}
                        <span className="block text-xs text-muted">{order.phone}</span>
                      </Link>
                    </td>
                    <td className="p-0 text-center">
                      <Link href={href} className="block px-4 py-3">
                        {order.items.reduce((sum, i) => sum + i.quantity, 0)}
                      </Link>
                    </td>
                    <td className="p-0 text-right">
                      <Link href={href} className="block px-4 py-3 font-bold">
                        {formatPrice(order.total)}
                      </Link>
                    </td>
                    <td className="p-0">
                      <Link href={href} className="block px-4 py-3">
                        <StatusBadge status={order.status} />
                      </Link>
                    </td>
                    <td className="p-0 text-muted">
                      <Link href={href} className="block px-4 py-3">
                        {formatDateTime(order.createdAt)}
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {pages > 1 && (
        <nav className="mt-4 flex items-center justify-end gap-2 text-sm" aria-label="Chuyển trang">
          <PageLink href={query.page > 1 ? ordersHref({ ...query, page: query.page - 1 }) : null} label="Trang trước">
            <ChevronLeft size={16} />
          </PageLink>
          <span className="px-2 text-muted">
            {query.page} / {pages}
          </span>
          <PageLink href={query.page < pages ? ordersHref({ ...query, page: query.page + 1 }) : null} label="Trang sau">
            <ChevronRight size={16} />
          </PageLink>
        </nav>
      )}
    </>
  );
}

function PageLink({ href, label, children }: { href: string | null; label: string; children: React.ReactNode }) {
  const className = "grid size-9 place-items-center rounded-md border border-line bg-white";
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
