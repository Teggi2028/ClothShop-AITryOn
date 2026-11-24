import { EyeOff, Pencil, Plus, TicketPercent } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/admin/session";
import { getAdminVouchers } from "@/lib/admin/vouchers";
import { formatPrice } from "@/lib/format";
import { ActiveToggle } from "../ActiveToggle";
import { PageTitle } from "../ui";
import { setVoucherActive } from "./actions";

export const metadata: Metadata = { title: "Mã giảm giá" };

export default function AdminVouchersPage() {
  return (
    <>
      <PageTitle
        actions={
          <Link href="/admin/vouchers/new" className="btn btn-primary h-10 px-4 text-sm">
            <Plus size={16} /> Thêm mã
          </Link>
        }
      >
        Mã giảm giá
      </PageTitle>
      <Suspense fallback={<div className="h-72 animate-pulse rounded-md bg-white" />}>
        <VouchersTable />
      </Suspense>
    </>
  );
}

async function VouchersTable() {
  await requireAdmin();
  const vouchers = await getAdminVouchers();

  if (vouchers.length === 0) {
    return (
      <div className="grid place-items-center rounded-md border border-line bg-white py-20 text-subtle">
        <TicketPercent size={32} strokeWidth={1.4} />
        <p className="mt-3 text-sm font-semibold">Chưa có mã</p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto rounded-md border border-line bg-white">
      <table className="w-full min-w-[640px] text-sm">
        <thead className="border-b border-line text-left text-xs text-muted uppercase">
          <tr>
            <th className="px-4 py-3 font-semibold">Mã</th>
            <th className="px-4 py-3 text-right font-semibold">Giảm</th>
            <th className="px-4 py-3 text-right font-semibold">Đơn từ</th>
            <th className="px-4 py-3 text-right font-semibold">Đã dùng</th>
            <th className="px-4 py-3 font-semibold">Bật</th>
            <th className="w-12 px-4 py-3" />
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {vouchers.map((v) => {
            const href = `/admin/vouchers/${v.id}`;
            return (
              <tr key={v.id} className={`hover:bg-surface ${v.active ? "" : "text-muted"}`}>
                <td className="p-0">
                  <Link href={href} className="flex items-center gap-2 px-4 py-3">
                    <span className={`font-extrabold tracking-wide ${v.active ? "text-sale" : ""}`}>{v.code}</span>
                    {!v.showOnSite && (
                      <span title="Mã riêng — không hiện trên web, khách phải biết mã">
                        <EyeOff size={14} className="text-subtle" aria-label="Mã riêng" />
                      </span>
                    )}
                  </Link>
                </td>
                <td className="p-0 text-right">
                  <Link href={href} className="block px-4 py-3 font-bold">
                    {formatPrice(v.amount)}
                  </Link>
                </td>
                <td className="p-0 text-right">
                  <Link href={href} className="block px-4 py-3">
                    {formatPrice(v.minOrder)}
                  </Link>
                </td>
                <td className="p-0 text-right">
                  <Link href={href} className="block px-4 py-3" title={v.used ? `Tổng đã giảm ${formatPrice(v.totalDiscount)}` : undefined}>
                    <span className="font-bold">{v.used}</span> <span className="text-xs text-muted">đơn</span>
                  </Link>
                </td>
                <td className="px-4 py-3">
                  <ActiveToggle
                    active={v.active}
                    label={v.code}
                    on={{ text: "Đang bật", title: "Đang bật — bấm để tắt (khách không dùng được nữa)" }}
                    off={{ text: "Đã tắt", title: "Đã tắt — bấm để bật lại" }}
                    action={setVoucherActive.bind(null, v.id)}
                  />
                </td>
                <td className="p-0">
                  <Link href={href} className="grid size-12 place-items-center text-muted hover:text-ink" aria-label={`Sửa ${v.code}`}>
                    <Pencil size={16} />
                  </Link>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
