"use server";

import { z } from "zod";
import { db } from "@/lib/db";

const itemsSchema = z
  .array(z.object({ key: z.string().max(200), productId: z.number().int(), colorKey: z.string().max(100), size: z.string().max(10) }))
  .max(100);

/**
 * Giỏ hàng lưu trên trình duyệt nên có thể còn áo admin đã ẩn (hoặc màu/size đã bị xoá).
 * Trả về `key` của các món không còn bán — cùng luật với `placeOrder` ở checkout/actions.ts.
 */
export async function findUnavailableItems(input: unknown): Promise<string[]> {
  const parsed = itemsSchema.safeParse(input);
  if (!parsed.success) return [];
  const items = parsed.data;

  const products = await db.product.findMany({
    where: { id: { in: items.map((i) => i.productId) }, active: true },
    select: { id: true, sizes: true, colors: { select: { key: true } } },
  });

  return items
    .filter((item) => {
      const product = products.find((p) => p.id === item.productId);
      return !product || !product.colors.some((c) => c.key === item.colorKey) || !product.sizes.split(",").includes(item.size);
    })
    .map((item) => item.key);
}
