import { ArrowLeft, ExternalLink, TrendingUp } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getPrediction } from "@/lib/admin/predictions";
import { getAdminCategories, getAdminProduct } from "@/lib/admin/products";
import { requireAdmin } from "@/lib/admin/session";
import { productSku } from "@/lib/format";
import { addColor, saveProduct } from "../actions";
import { ColorManager } from "./ColorManager";
import { ProductForm } from "./ProductForm";

export const metadata: Metadata = { title: "Sửa sản phẩm" };

export default function AdminProductPage({ params }: PageProps<"/admin/products/[id]">) {
  return (
    <>
      <Link href="/admin/products" className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink">
        <ArrowLeft size={16} /> Sản phẩm
      </Link>
      <Suspense fallback={<div className="h-96 animate-pulse rounded-md bg-white" />}>
        <ProductEditor params={params} />
      </Suspense>
    </>
  );
}

async function ProductEditor({ params }: Pick<PageProps<"/admin/products/[id]">, "params">) {
  await requireAdmin();
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const [product, categories] = await Promise.all([getAdminProduct(id), getAdminCategories()]);
  if (!product) notFound();

  return (
    <>
      <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold">{product.name}</h1>
          <p className="mt-1 text-sm text-muted">
            {productSku(product.id)} ·{" "}
            <span className={product.active ? "font-semibold text-success" : "font-semibold text-subtle"}>
              {product.active ? "Đang bán" : "Đã ẩn"}
            </span>
          </p>
          <PredictionLine slug={product.slug} />
        </div>
        {product.active && (
          <Link
            href={`/product/${product.slug}`}
            target="_blank"
            className="flex items-center gap-1.5 text-sm text-muted hover:text-ink"
          >
            <ExternalLink size={15} /> Xem trên cửa hàng
          </Link>
        )}
      </div>

      <ProductForm
        mode="edit"
        save={saveProduct.bind(null, product.id)} // server action đã gắn sẵn id sản phẩm
        product={{
          name: product.name,
          description: product.description,
          material: product.material,
          price: product.price,
          compareAtPrice: product.compareAtPrice,
          categoryId: product.categoryId,
          fit: product.fit,
          sleeve: product.sleeve,
          sizes: product.sizes.split(","),
          isNew: product.isNew,
          featured: product.featured,
          active: product.active,
        }}
        categories={categories.map((c) => ({ id: c.id, name: c.name }))}
      />

      <ColorManager
        add={addColor.bind(null, product.id)}
        colors={product.colors.map((c) => ({ id: c.id, name: c.name, family: c.family, hex: c.hex, image: c.image }))}
      />
    </>
  );
}

/** Dòng nhỏ dưới tên áo: khả năng bán chạy do mô hình học máy đoán (xem /admin/predictions) */
function PredictionLine({ slug }: { slug: string }) {
  const p = getPrediction(slug);
  return (
    <Link href="/admin/predictions" className="mt-1 flex items-center gap-1.5 text-sm text-muted hover:text-ink">
      <TrendingUp size={15} />
      {p ? (
        <>
          Khả năng bán chạy:{" "}
          <span className={`font-bold ${p.predicted ? "text-sale" : "text-ink"}`}>{Math.round(p.probability * 100)}%</span>
        </>
      ) : (
        <span>
          Chưa dự đoán — chạy <code className="text-xs">npm run ml:train</code>
        </span>
      )}
    </Link>
  );
}
