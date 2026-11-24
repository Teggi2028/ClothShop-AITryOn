import type { Metadata } from "next";
import { Mulish } from "next/font/google";
import { BRAND } from "@/lib/brand";
import "./globals.css";

// Mulish: font không chân, gọn gàng, có đủ dấu tiếng Việt
const mulish = Mulish({
  variable: "--font-mulish",
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700", "800"],
});

export const metadata: Metadata = {
  title: {
    default: `${BRAND.fullName} — Thời trang nam, thử đồ bằng AI`,
    template: `%s | ${BRAND.fullName}`,
  },
  description: `${BRAND.tagline} Áo sơ mi, polo, áo thun, áo len, áo khoác nam.`,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="vi" className={`${mulish.variable} h-full antialiased`}>
      {/* Header/footer cửa hàng nằm ở (shop)/layout.tsx; trang admin có khung riêng ở admin/layout.tsx */}
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
