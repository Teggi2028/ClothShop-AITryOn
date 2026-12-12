import { ArrowRight, Clock, ReceiptText, Shirt, Wallet } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { Suspense } from "react";
import { BEST_SELLER_DAYS, REVENUE_DAYS, getDashboard } from "@/lib/admin/dashboard";
import { requireAdmin } from "@/lib/admin/session";
import { formatPrice, productSku } from "@/lib/format";
import { PageTitle, StatusBadge, formatDateTime } from "./ui";

// Tổng quan: 3 ô số (đơn hôm nay, doanh thu 7 ngày, đơn chờ) + biểu đồ doanh thu + áo bán chạy + đơn mới.
export default function AdminHomePage() {
  return (
    <Suspense
      fallback={
        <>
          <PageTitle>Tổng quan</PageTitle>
          <div className="h-96 animate-pulse rounded-md bg-white" />
        </>
      }
    >
      <Dashboard />
    </Suspense>
  );
}

async function Dashboard() {
  const admin = await requireAdmin();
  const data = await getDashboard();
  const diff = data.todayOrders - data.yesterdayOrders;

  return (
    <>
      <PageTitle>Xin chào, {admin.name}</PageTitle>

      <div className="grid gap-4 sm:grid-cols-3">
        <StatTile icon={<ReceiptText size={18} />} label="Đơn hôm nay" value={data.todayOrders}>
          {diff === 0 ? "= hôm qua" : `${diff > 0 ? "▲" : "▼"} ${Math.abs(diff)} so với hôm qua`}
        </StatTile>
        <StatTile icon={<Wallet size={18} />} label={`Doanh thu ${REVENUE_DAYS} ngày`} value={formatPrice(data.weekRevenue)}>
          {data.weekOrders} đơn
        </StatTile>
        <StatTile
          icon={<Clock size={18} />}
          label="Chờ xác nhận"
          value={data.pending}
          href="/admin/orders?status=PENDING"
          alert={data.pending > 0}
        >
          {data.pending > 0 ? "Xử lý ngay" : "Không có việc"}
        </StatTile>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-5">
        <Card title={`Doanh thu ${REVENUE_DAYS} ngày`} className="lg:col-span-3">
          <RevenueChart days={data.days} />
        </Card>

        <Card title={`Bán chạy · ${BEST_SELLER_DAYS} ngày`} className="lg:col-span-2">
          {data.bestSellers.length === 0 ? (
            <Empty icon={<Shirt size={28} strokeWidth={1.4} />} />
          ) : (
            <ol className="divide-y divide-line">
              {data.bestSellers.map((p, i) => (
                <li key={p.id}>
                  <Link href={`/admin/products/${p.id}`} className="flex items-center gap-3 py-2 hover:text-accent">
                    <span className="w-4 text-center text-sm font-extrabold text-subtle">{i + 1}</span>
                    <span className={`relative size-11 shrink-0 overflow-hidden rounded bg-surface ${p.active ? "" : "opacity-50"}`}>
                      {p.image && <Image src={p.image} alt="" fill sizes="44px" className="object-cover" />}
                    </span>
                    {/* Savani có nhiều áo trùng tên → thêm mã SP để phân biệt */}
                    <span className="min-w-0 flex-1">
                      <span className="line-clamp-1 text-sm font-semibold">{p.name}</span>
                      <span className="text-xs text-muted">{productSku(p.id)}</span>
                    </span>
                    <span className="text-sm font-bold whitespace-nowrap">
                      {p.sold} <span className="text-xs font-normal text-muted">áo</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ol>
          )}
        </Card>
      </div>

      <Card
        title="Đơn mới"
        className="mt-4"
        action={
          <Link href="/admin/orders" className="flex items-center gap-1 text-xs font-semibold text-muted hover:text-ink">
            Tất cả <ArrowRight size={13} />
          </Link>
        }
      >
        {data.recentOrders.length === 0 ? (
          <Empty icon={<ReceiptText size={28} strokeWidth={1.4} />} />
        ) : (
          <ul className="divide-y divide-line text-sm">
            {data.recentOrders.map((order) => (
              <li key={order.code}>
                {/* 2 tầng: trái = mã + khách·giờ, phải = tiền + trạng thái → vừa cả màn hình điện thoại */}
                <Link href={`/admin/orders/${order.code}`} className="flex items-center gap-3 py-2.5 hover:bg-surface">
                  <span className="min-w-0 flex-1">
                    <span className="block font-bold">{order.code}</span>
                    <span className="block truncate text-xs text-muted">
                      {order.customerName} · {formatDateTime(order.createdAt)}
                    </span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span className="block font-bold">{formatPrice(order.total)}</span>
                    <StatusBadge status={order.status} />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}

function StatTile({
  icon,
  label,
  value,
  href,
  alert,
  children,
}: {
  icon: ReactNode;
  label: string;
  value: ReactNode;
  href?: string;
  alert?: boolean; // tô đỏ khi có việc cần làm
  children: ReactNode;
}) {
  const body = (
    <>
      <span className={`flex items-center gap-2 text-xs font-semibold uppercase ${alert ? "text-sale" : "text-muted"}`}>
        {icon} {label}
      </span>
      <span className={`mt-2 block text-3xl font-extrabold ${alert ? "text-sale" : ""}`}>{value}</span>
      <span className="mt-1 block text-xs text-muted">{children}</span>
    </>
  );
  const className = `block rounded-md border bg-white p-5 ${alert ? "border-sale/40 bg-sale-soft" : "border-line"}`;
  return href ? (
    <Link href={href} className={`${className} hover:border-ink`}>
      {body}
    </Link>
  ) : (
    <div className={className}>{body}</div>
  );
}

function Card({ title, action, className = "", children }: { title: string; action?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <section className={`rounded-md border border-line bg-white p-5 ${className}`}>
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-sm font-extrabold">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

function Empty({ icon }: { icon: ReactNode }) {
  return (
    <div className="grid place-items-center py-10 text-subtle">
      {icon}
      <p className="mt-2 text-xs font-semibold">Chưa có</p>
    </div>
  );
}

const dayMonth = new Intl.DateTimeFormat("vi-VN", { day: "2-digit", month: "2-digit", timeZone: "Asia/Ho_Chi_Minh" });
/** → "18/11" (vi-VN tự ghép bằng gạch ngang "18-11" khi không có năm) */
const dayLabel = { format: (date: Date) => dayMonth.formatToParts(date).filter((p) => p.type !== "literal").map((p) => p.value).join("/") };
const weekdayLabel = new Intl.DateTimeFormat("vi-VN", { weekday: "short", timeZone: "Asia/Ho_Chi_Minh" });

/** 1.250.000 → "1,3tr" · 450.000 → "450k" — số ngắn để ghi trên cột */
function shortPrice(value: number) {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1).replace(".", ",").replace(",0", "")}tr`;
  if (value >= 1_000) return `${Math.round(value / 1_000)}k`;
  return String(value);
}

// Biểu đồ cột bằng div (không cần thư viện): cột cao theo tỉ lệ với ngày nhiều tiền nhất. Cột cuối = hôm nay.
function RevenueChart({ days }: { days: { date: Date; revenue: number; orders: number }[] }) {
  const max = Math.max(...days.map((d) => d.revenue), 1);
  return (
    <div className="flex h-56 gap-2 pt-5">
      {days.map((day, i) => {
        const today = i === days.length - 1;
        return (
          <div
            key={day.date.toISOString()}
            className="flex flex-1 flex-col items-center"
            title={`${dayLabel.format(day.date)}: ${formatPrice(day.revenue)} · ${day.orders} đơn`}
          >
            {/* Vùng cột: cột đứng ở đáy, cao theo %; số tiền nằm ngay trên đỉnh cột */}
            <div className="flex w-full flex-1 items-end justify-center">
              <div
                className={`relative w-full max-w-12 rounded-t ${today ? "bg-sale" : "bg-ink/80"}`}
                style={{ height: `${(day.revenue / max) * 100}%`, minHeight: 2 }}
              >
                {day.revenue > 0 && (
                  <span className="absolute -top-5 left-1/2 -translate-x-1/2 text-[11px] font-bold whitespace-nowrap text-muted">
                    {shortPrice(day.revenue)}
                  </span>
                )}
              </div>
            </div>
            <span className={`mt-2 text-[11px] whitespace-nowrap ${today ? "font-bold text-sale" : "text-muted"}`}>
              {today ? "Hôm nay" : weekdayLabel.format(day.date)}
            </span>
            <span className="text-[10px] text-subtle">{dayLabel.format(day.date)}</span>
          </div>
        );
      })}
    </div>
  );
}
