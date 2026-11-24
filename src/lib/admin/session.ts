import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { cache } from "react";
import { db } from "@/lib/db";
import { SESSION_COOKIE } from "./constants";

// Phiên đăng nhập admin (lớp "Data Access Layer" theo hướng dẫn Next.js):
// mọi trang và server action của admin đều gọi requireAdmin() — không tin vào proxy.ts hay giao diện.
//
// Cách hoạt động:
//  - Đăng nhập đúng → tạo chuỗi ngẫu nhiên 32 byte, gửi vào cookie; DB chỉ lưu bản băm SHA-256 của chuỗi.
//  - Mỗi lần vào trang: lấy cookie → băm → tìm trong bảng AdminSession → còn hạn thì là admin.
//  - Cookie httpOnly: JavaScript trên trang không đọc được (chống đánh cắp qua XSS).
//    sameSite "lax": trang web khác không gửi kèm cookie khi gửi form ngầm (chống CSRF).

const SESSION_DAYS = 7;

const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

export type CurrentAdmin = { id: number; name: string; email: string };

export async function createSession(adminId: number) {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  await db.adminSession.create({ data: { tokenHash: hashToken(token), adminId, expiresAt } });
  // Dọn các phiên đã hết hạn (của mọi admin) cho bảng gọn
  await db.adminSession.deleteMany({ where: { expiresAt: { lt: new Date() } } });

  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production", // chỉ gửi qua HTTPS khi đưa lên mạng (localhost là HTTP)
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

/** Admin đang đăng nhập, hoặc null. cache(): nhiều chỗ gọi trong cùng 1 lượt tải trang chỉ hỏi DB 1 lần. */
export const getCurrentAdmin = cache(async (): Promise<CurrentAdmin | null> => {
  // Báo Next: luôn chạy theo từng lượt truy cập. Thiếu dòng này, lúc Next tải trước (prefetch) trang admin
  // có lần báo lỗi "encountered the unstable value `new Date()` while prerendering" ở dòng so hạn phiên bên dưới.
  await connection();
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const session = await db.adminSession.findUnique({
    where: { tokenHash: hashToken(token) },
    include: { admin: { select: { id: true, name: true, email: true } } },
  });
  if (!session || session.expiresAt < new Date()) return null;
  return session.admin;
});

/** Dùng ở đầu mọi trang / server action của admin: chưa đăng nhập → chuyển sang trang đăng nhập. */
export async function requireAdmin() {
  const admin = await getCurrentAdmin();
  if (!admin) redirect("/admin/login");
  return admin;
}

export async function deleteSession() {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) await db.adminSession.deleteMany({ where: { tokenHash: hashToken(token) } });
  store.delete(SESSION_COOKIE);
}
