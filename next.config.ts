import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  experimental: {
    // Server action mặc định chỉ nhận 1MB — không đủ cho ảnh áo admin tải lên (giới hạn 8MB ở src/lib/admin/uploads.ts)
    serverActions: { bodySizeLimit: "9mb" },
  },
  images: {
    // Chỉ tối ưu ảnh áo (public/products/ và ảnh admin tải lên qua route /uploads/products/), không nhận query string
    localPatterns: [
      { pathname: "/products/**", search: "" },
      { pathname: "/uploads/products/**", search: "" },
    ],
    // Ảnh gốc không đổi nội dung (ảnh tải lên có tên ngẫu nhiên, không ghi đè) → giữ bản đã nén 31 ngày
    minimumCacheTTL: 2678400,
  },
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
