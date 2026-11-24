import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";

// Khung chung của cửa hàng: thanh trên + chân trang.
// Thư mục "(shop)" là route group: ngoặc tròn KHÔNG thành một phần của đường dẫn (/shop, /cart… giữ nguyên).
// Tách ra để trang quản trị (/admin) có khung riêng, không dính header/footer của cửa hàng.
export default function ShopLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <Header />
      <main className="flex-1">{children}</main>
      <Footer />
    </>
  );
}
