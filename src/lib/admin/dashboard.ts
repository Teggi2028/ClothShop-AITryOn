import "server-only";
import { db } from "@/lib/db";

// Số liệu cho trang Tổng quan (/admin). Chỉ gọi sau requireAdmin().
// "Doanh thu" = tổng tiền các đơn KHÔNG bị huỷ (đơn COD chưa giao cũng tính — đồ án chưa có đối soát tiền).

const DAY = 24 * 60 * 60 * 1000;
const VN_OFFSET = 7 * 60 * 60 * 1000; // Việt Nam = UTC+7, không đổi giờ theo mùa

/** 0 giờ (giờ Việt Nam) của ngày cách `now` `daysAgo` ngày. Máy chủ chạy múi giờ nào cũng ra đúng. */
function startOfVNDay(now: Date, daysAgo = 0) {
  return new Date(Math.floor((now.getTime() + VN_OFFSET) / DAY) * DAY - VN_OFFSET - daysAgo * DAY);
}

const NOT_CANCELLED = { status: { not: "CANCELLED" } };

export const REVENUE_DAYS = 7;
export const BEST_SELLER_DAYS = 30;

export async function getDashboard(now = new Date()) {
  const today = startOfVNDay(now);
  const yesterday = startOfVNDay(now, 1);
  const weekStart = startOfVNDay(now, REVENUE_DAYS - 1); // 7 ngày tính cả hôm nay

  const [todayOrders, yesterdayOrders, pending, weekOrders, bestSellerRows, recentOrders] = await Promise.all([
    db.order.count({ where: { createdAt: { gte: today } } }),
    db.order.count({ where: { createdAt: { gte: yesterday, lt: today } } }),
    db.order.count({ where: { status: "PENDING" } }),
    db.order.findMany({
      where: { ...NOT_CANCELLED, createdAt: { gte: weekStart } },
      select: { total: true, createdAt: true },
    }),
    // Áo bán chạy: cộng số lượng theo sản phẩm, chỉ tính đơn không huỷ trong 30 ngày
    db.orderItem.groupBy({
      by: ["productId"],
      where: { order: { ...NOT_CANCELLED, createdAt: { gte: startOfVNDay(now, BEST_SELLER_DAYS - 1) } } },
      _sum: { quantity: true },
      orderBy: { _sum: { quantity: "desc" } },
      take: 5,
    }),
    db.order.findMany({
      orderBy: { createdAt: "desc" },
      take: 5,
      select: { code: true, customerName: true, total: true, status: true, createdAt: true },
    }),
  ]);

  // Doanh thu từng ngày (cột biểu đồ): chia đơn vào ô theo ngày giờ Việt Nam
  const days = Array.from({ length: REVENUE_DAYS }, (_, i) => ({
    date: new Date(weekStart.getTime() + i * DAY),
    revenue: 0,
    orders: 0,
  }));
  for (const order of weekOrders) {
    const day = days[Math.floor((order.createdAt.getTime() - weekStart.getTime()) / DAY)];
    if (!day) continue;
    day.revenue += order.total;
    day.orders += 1;
  }

  // Lấy tên + ảnh của áo bán chạy (đọc cả áo đang ẩn — admin vẫn cần thấy)
  const products = await db.product.findMany({
    where: { id: { in: bestSellerRows.map((r) => r.productId) } },
    select: { id: true, name: true, active: true, colors: { orderBy: { position: "asc" }, take: 1, select: { image: true } } },
  });
  const bestSellers = bestSellerRows.flatMap((row) => {
    const product = products.find((p) => p.id === row.productId);
    return product
      ? [{ id: product.id, name: product.name, active: product.active, image: product.colors[0]?.image, sold: row._sum.quantity ?? 0 }]
      : [];
  });

  return {
    todayOrders,
    yesterdayOrders,
    pending,
    weekRevenue: days.reduce((sum, d) => sum + d.revenue, 0),
    weekOrders: weekOrders.length,
    days,
    bestSellers,
    recentOrders,
  };
}
