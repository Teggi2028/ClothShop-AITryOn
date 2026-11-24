import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  experimental: {
    // Server action mặc định chỉ nhận 1MB — không đủ cho ảnh áo admin tải lên (giới hạn 8MB ở src/lib/admin/uploads.ts)
    serverActions: { bodySizeLimit: "9mb" },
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
