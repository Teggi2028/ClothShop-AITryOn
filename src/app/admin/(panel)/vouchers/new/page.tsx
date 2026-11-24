import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/admin/session";
import { createVoucher } from "../actions";
import { VoucherForm } from "../VoucherForm";
import { PageTitle } from "../../ui";

export const metadata: Metadata = { title: "Thêm mã giảm giá" };

export default function NewVoucherPage() {
  return (
    <>
      <Link href="/admin/vouchers" className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink">
        <ArrowLeft size={16} /> Mã giảm giá
      </Link>
      <PageTitle>Thêm mã</PageTitle>
      <Suspense fallback={<div className="h-64 max-w-3xl animate-pulse rounded-md bg-white" />}>
        <NewVoucherForm />
      </Suspense>
    </>
  );
}

async function NewVoucherForm() {
  await requireAdmin();
  return (
    <VoucherForm
      mode="create"
      save={createVoucher}
      voucher={{ code: "", amount: 50_000, minOrder: 500_000, active: true, showOnSite: true }}
    />
  );
}
