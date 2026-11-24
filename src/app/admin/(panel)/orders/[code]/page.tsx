import { ArrowLeft, Check, Mail, MapPin, Phone, StickyNote } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/admin/session";
import { db } from "@/lib/db";
import { formatPrice } from "@/lib/format";
import { ORDER_FLOW, ORDER_STATUSES, type OrderStatus, isOrderStatus } from "@/lib/order-status";
import { StatusBadge, formatDateTime } from "../../ui";
import { OrderActions } from "./OrderActions";

export async function generateMetadata({ params }: PageProps<"/admin/orders/[code]">): Promise<Metadata> {
  return { title: `Đơn ${(await params).code}` };
}

export default function AdminOrderPage({ params }: PageProps<"/admin/orders/[code]">) {
  return (
    <>
      <Link href="/admin/orders" className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink">
        <ArrowLeft size={16} /> Đơn hàng
      </Link>
      <Suspense fallback={<div className="h-96 animate-pulse rounded-md bg-white" />}>
        <OrderDetail params={params} />
      </Suspense>
    </>
  );
}

async function OrderDetail({ params }: Pick<PageProps<"/admin/orders/[code]">, "params">) {
  await requireAdmin();
  const { code } = await params;
  const order = await db.order.findUnique({ where: { code }, include: { items: true } });
  if (!order) notFound();
  const status: OrderStatus = isOrderStatus(order.status) ? order.status : "PENDING";

  return (
    <>
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="flex flex-wrap items-center gap-3 text-2xl font-extrabold">
            {order.code} <StatusBadge status={order.status} />
          </h1>
          <p className="mt-1 text-sm text-muted">{formatDateTime(order.createdAt)}</p>
        </div>
        <OrderActions code={order.code} status={status} />
      </div>

      <Progress status={status} />

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_320px]">
        {/* Sản phẩm + tiền */}
        <section className="rounded-md border border-line bg-white p-5">
          <ul className="divide-y divide-line">
            {order.items.map((item) => (
              <li key={item.id} className="flex justify-between gap-6 py-3 text-sm first:pt-0">
                <span>
                  <span className="font-semibold">{item.productName}</span>
                  <span className="block text-xs text-muted">
                    {item.colorName} · {item.size} · {formatPrice(item.unitPrice)} × {item.quantity}
                  </span>
                </span>
                <span className="font-semibold whitespace-nowrap">{formatPrice(item.unitPrice * item.quantity)}</span>
              </li>
            ))}
          </ul>
          <dl className="mt-2 space-y-2 border-t border-line pt-4 text-sm">
            <Row label="Tạm tính">{formatPrice(order.subtotal)}</Row>
            {order.discount > 0 && (
              <Row label={`Mã ${order.voucherCode}`}>
                <span className="text-sale">-{formatPrice(order.discount)}</span>
              </Row>
            )}
            <Row label="Phí giao">{order.shippingFee === 0 ? "Miễn phí" : formatPrice(order.shippingFee)}</Row>
            <div className="flex items-baseline justify-between border-t border-line pt-3">
              <dt className="font-bold">Thu khi giao ({order.paymentMethod})</dt>
              <dd className="text-xl font-extrabold text-sale">{formatPrice(order.total)}</dd>
            </div>
          </dl>
        </section>

        {/* Khách hàng */}
        <section className="h-fit space-y-3 rounded-md border border-line bg-white p-5 text-sm">
          <p className="text-base font-bold">{order.customerName}</p>
          <Info icon={Phone}>
            <a href={`tel:${order.phone}`} className="font-semibold text-accent hover:underline">
              {order.phone}
            </a>
          </Info>
          {order.email && (
            <Info icon={Mail}>
              <a href={`mailto:${order.email}`} className="break-all hover:underline">
                {order.email}
              </a>
            </Info>
          )}
          <Info icon={MapPin}>{order.address}</Info>
          {order.note && (
            <Info icon={StickyNote}>
              <span className="italic">{order.note}</span>
            </Info>
          )}
        </section>
      </div>
    </>
  );
}

// Thanh tiến trình 4 bước: nhìn là biết đơn đang ở đâu. Đơn huỷ thì cả thanh mờ đi.
function Progress({ status }: { status: OrderStatus }) {
  const current = ORDER_FLOW.indexOf(status as (typeof ORDER_FLOW)[number]);
  return (
    <ol className={`grid grid-cols-4 rounded-md border border-line bg-white p-4 ${status === "CANCELLED" ? "opacity-40" : ""}`}>
      {ORDER_FLOW.map((step, i) => {
        const done = i <= current;
        return (
          <li key={step} className="relative flex flex-col items-center text-center">
            {i > 0 && <span className={`absolute top-3.5 right-1/2 h-0.5 w-full ${i <= current ? "bg-success" : "bg-line"}`} />}
            <span
              className={`relative grid size-7 place-items-center rounded-full border-2 ${done ? "border-success bg-success text-white" : "border-line bg-white text-subtle"}`}
            >
              {done ? <Check size={14} strokeWidth={3} /> : <span className="text-xs font-bold">{i + 1}</span>}
            </span>
            <span className={`mt-2 px-1 text-[11px] leading-tight font-semibold sm:text-xs ${i === current ? "text-ink" : "text-muted"}`}>
              {ORDER_STATUSES[step].label}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex justify-between">
      <dt className="text-muted">{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

function Info({ icon: Icon, children }: { icon: typeof Phone; children: React.ReactNode }) {
  return (
    <p className="flex gap-2.5">
      <Icon size={16} className="mt-0.5 shrink-0 text-subtle" />
      <span className="min-w-0">{children}</span>
    </p>
  );
}
