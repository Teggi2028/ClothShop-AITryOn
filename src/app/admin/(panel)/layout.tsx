import { ExternalLink, LogOut, UserRound } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { Logo } from "@/components/Logo";
import { requireAdmin } from "@/lib/admin/session";
import { db } from "@/lib/db";
import { logout } from "../actions";
import { AdminNav, AdminNavLinks } from "./AdminNav";

// Khung các trang quản trị (trừ trang đăng nhập): thanh bên trái + nội dung bên phải.
// "(panel)" là route group — ngoặc tròn không vào đường dẫn, chỉ để trang /admin/login KHÔNG dùng khung này.
// Màn hình nhỏ: thanh bên thành thanh ngang ở trên.
//
// Phần đọc phiên (tên admin, số đơn chờ) nằm trong <Suspense>: khung + menu hiện ngay, phần đó tới sau.
export default function AdminPanelLayout({ children }: LayoutProps<"/admin">) {
  return (
    <div className="flex flex-1 flex-col lg:flex-row">
      <aside className="flex flex-col gap-4 border-b border-line bg-white p-4 lg:sticky lg:top-0 lg:h-screen lg:w-60 lg:shrink-0 lg:border-r lg:border-b-0 lg:p-5">
        <div className="flex items-center justify-between lg:block">
          <Logo className="scale-90 lg:origin-left" />
          <Link
            href="/"
            target="_blank"
            className="flex items-center gap-1 text-xs text-muted hover:text-ink lg:mt-3"
            title="Mở cửa hàng ở tab mới"
          >
            <ExternalLink size={13} /> Xem cửa hàng
          </Link>
        </div>

        <Suspense fallback={<AdminNavLinks />}>
          <AdminNav
            badges={{
              "/admin/orders": (
                <Suspense fallback={null}>
                  <PendingOrdersBadge />
                </Suspense>
              ),
            }}
          />
        </Suspense>

        <div className="border-t border-line pt-4 lg:mt-auto">
          <Suspense fallback={<div className="h-9" />}>
            <AdminAccount />
          </Suspense>
        </div>
      </aside>

      <main className="min-w-0 flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
    </div>
  );
}

// Số đơn chờ xác nhận — chấm đỏ cạnh "Đơn hàng" để admin thấy ngay có việc cần làm
async function PendingOrdersBadge() {
  await requireAdmin();
  const pending = await db.order.count({ where: { status: "PENDING" } });
  if (!pending) return null;
  return (
    <span className="grid min-w-5 place-items-center rounded-full bg-sale px-1.5 text-[11px] font-bold text-white">
      {pending > 99 ? "99+" : pending}
    </span>
  );
}

async function AdminAccount() {
  const admin = await requireAdmin();
  return (
    <form action={logout} className="flex items-center gap-2 text-sm">
      <UserRound size={18} className="shrink-0 text-muted" />
      <span className="min-w-0 flex-1 truncate font-semibold" title={admin.email}>
        {admin.name}
      </span>
      <button type="submit" className="grid size-8 place-items-center rounded-md text-muted hover:bg-sale-soft hover:text-sale" title="Đăng xuất" aria-label="Đăng xuất">
        <LogOut size={16} />
      </button>
    </form>
  );
}
