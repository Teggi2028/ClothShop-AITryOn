import { type NextRequest, NextResponse } from "next/server";
import { SESSION_COOKIE } from "@/lib/admin/constants";

// Proxy (Next.js 16 đổi tên từ "middleware") — chạy TRƯỚC khi trang /admin/* được tạo.
// Đây chỉ là lớp kiểm tra "lạc quan": chưa có cookie phiên → chuyển ngay sang trang đăng nhập cho nhanh.
// Cookie có thể là giả/hết hạn, nên lớp kiểm tra THẬT nằm ở requireAdmin() (src/lib/admin/session.ts),
// được gọi trong mọi trang và server action của admin.
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (pathname === "/admin/login" || request.cookies.has(SESSION_COOKIE)) return NextResponse.next();

  const login = new URL("/admin/login", request.url);
  login.searchParams.set("next", pathname); // đăng nhập xong quay lại đúng trang đang mở
  return NextResponse.redirect(login);
}

export const config = {
  matcher: ["/admin/:path*"],
};
