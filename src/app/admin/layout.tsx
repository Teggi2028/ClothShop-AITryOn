import type { Metadata } from "next";

// Khung chung của trang quản trị (thanh bên trái sẽ thêm ở bước A2).
// robots noindex: không cho Google đưa trang admin lên kết quả tìm kiếm.
export const metadata: Metadata = {
  title: { default: "Quản trị", template: "%s | Quản trị AURA" },
  robots: { index: false, follow: false },
};

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return <div className="flex min-h-screen flex-1 flex-col bg-surface">{children}</div>;
}
