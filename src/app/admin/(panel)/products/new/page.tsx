import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { getAdminCategories } from "@/lib/admin/products";
import { requireAdmin } from "@/lib/admin/session";
import { createProduct } from "../actions";
import { ProductForm } from "../[id]/ProductForm";
import { PageTitle } from "../../ui";

export const metadata: Metadata = { title: "Thêm sản phẩm" };

// Bước 1: nhập thông tin → "Tạo & thêm màu" → sang trang sửa (bước 2: thêm màu + ảnh, rồi bật Đang bán)
export default function NewProductPage() {
  return (
    <>
      <Link href="/admin/products" className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink">
        <ArrowLeft size={16} /> Sản phẩm
      </Link>
      <PageTitle>Thêm sản phẩm</PageTitle>
      <Suspense fallback={<div className="h-96 animate-pulse rounded-md bg-white" />}>
        <NewProductForm />
      </Suspense>
    </>
  );
}

async function NewProductForm() {
  await requireAdmin();
  const categories = await getAdminCategories();
  return (
    <ProductForm
      mode="create"
      save={createProduct}
      categories={categories.map((c) => ({ id: c.id, name: c.name }))}
      product={{
        name: "",
        description: "",
        material: "",
        price: 0,
        compareAtPrice: null,
        categoryId: categories[0]?.id ?? 0,
        fit: "regular",
        sleeve: "short",
        sizes: ["S", "M", "L", "XL"],
        isNew: true,
        featured: false,
        active: false,
      }}
    />
  );
}
