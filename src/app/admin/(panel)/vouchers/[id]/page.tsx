import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/admin/session";
import { getAdminVoucher } from "@/lib/admin/vouchers";
import { deleteVoucher, saveVoucher } from "../actions";
import { DeleteVoucherButton } from "../DeleteVoucherButton";
import { VoucherForm } from "../VoucherForm";

export const metadata: Metadata = { title: "Sửa mã giảm giá" };

export default function AdminVoucherPage({ params }: PageProps<"/admin/vouchers/[id]">) {
  return (
    <>
      <Link href="/admin/vouchers" className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink">
        <ArrowLeft size={16} /> Mã giảm giá
      </Link>
      <Suspense fallback={<div className="h-64 max-w-3xl animate-pulse rounded-md bg-white" />}>
        <VoucherEditor params={params} />
      </Suspense>
    </>
  );
}

async function VoucherEditor({ params }: Pick<PageProps<"/admin/vouchers/[id]">, "params">) {
  await requireAdmin();
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const voucher = await getAdminVoucher(id);
  if (!voucher) notFound();

  return (
    <>
      <div className="mb-6 flex max-w-3xl flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-wide">{voucher.code}</h1>
          <p className="mt-1 text-sm text-muted">
            Đã dùng <b className="text-ink">{voucher.used}</b> đơn
          </p>
        </div>
        {/* Chỉ xoá được mã chưa có đơn nào dùng (gõ nhầm lúc tạo); mã đã dùng thì tắt */}
        {voucher.deletable && <DeleteVoucherButton code={voucher.code} action={deleteVoucher.bind(null, voucher.id)} />}
      </div>

      <VoucherForm
        mode="edit"
        save={saveVoucher.bind(null, voucher.id)}
        voucher={{
          code: voucher.code,
          amount: voucher.amount,
          minOrder: voucher.minOrder,
          active: voucher.active,
          showOnSite: voucher.showOnSite,
        }}
      />
    </>
  );
}
