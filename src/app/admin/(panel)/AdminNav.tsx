"use client";

import { LayoutDashboard, ReceiptText, Shirt, TicketPercent, TrendingUp } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

// Menu trái của trang quản trị. Client component vì cần biết đang ở trang nào (usePathname) để tô đậm mục đó.
const ITEMS = [
  { href: "/admin", label: "Tổng quan", icon: LayoutDashboard },
  { href: "/admin/orders", label: "Đơn hàng", icon: ReceiptText },
  { href: "/admin/products", label: "Sản phẩm", icon: Shirt },
  { href: "/admin/vouchers", label: "Mã giảm giá", icon: TicketPercent },
  { href: "/admin/predictions", label: "Dự đoán", icon: TrendingUp },
] as const;

export type NavHref = (typeof ITEMS)[number]["href"];

type Badges = Partial<Record<NavHref, ReactNode>>;

/** Menu có tô đậm mục đang mở. Dùng usePathname → layout phải bọc trong <Suspense fallback={<AdminNavLinks />}>
 *  (Next 16: trang có tham số động như /admin/orders/[code] không được đọc đường dẫn ngoài Suspense). */
export function AdminNav({ badges }: { badges?: Badges }) {
  return <AdminNavLinks pathname={usePathname()} badges={badges} />;
}

/** Menu thuần (không đọc đường dẫn) — dùng làm bản hiện tạm trong lúc chờ */
export function AdminNavLinks({ pathname, badges = {} }: { pathname?: string; badges?: Badges }) {
  // "/admin" chỉ sáng khi đúng trang đầu; các mục khác sáng cả ở trang con (vd /admin/orders/123)
  const isActive = (href: string) => !!pathname && (href === "/admin" ? pathname === href : pathname.startsWith(href));

  return (
    // Điện thoại: 5 ô đều nhau (icon trên, chữ nhỏ dưới). Màn hình lớn: danh sách dọc (icon trái, chữ phải).
    <nav className="grid grid-cols-5 gap-1 lg:flex lg:flex-col">
      {ITEMS.map(({ href, label, icon: Icon }) => (
        <Link
          key={href}
          href={href}
          aria-current={isActive(href) ? "page" : undefined}
          className={`relative flex flex-col items-center gap-1 rounded-md px-1 py-2 text-[11px] font-semibold transition lg:flex-row lg:gap-3 lg:px-3 lg:py-2.5 lg:text-sm ${
            isActive(href) ? "bg-ink text-white" : "text-muted hover:bg-surface hover:text-ink"
          }`}
        >
          <Icon size={18} strokeWidth={1.8} className="shrink-0" />
          <span className="text-center lg:flex-1 lg:text-left">{label}</span>
          {badges[href] && <span className="absolute top-1 right-1 lg:static">{badges[href]}</span>}
        </Link>
      ))}
    </nav>
  );
}
