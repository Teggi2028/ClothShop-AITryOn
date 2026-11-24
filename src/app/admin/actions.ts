"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { hashPassword, verifyPassword } from "@/lib/admin/password";
import { createSession, deleteSession } from "@/lib/admin/session";

// Server action đăng nhập / đăng xuất admin.

export type LoginState = { error?: string; email?: string };

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1).max(200),
  next: z.string().optional(),
});

// ----- Chặn đoán mật khẩu: sai 5 lần trong 15 phút (theo IP + email) → khoá 15 phút -----
// Lưu trong bộ nhớ server: đủ cho đồ án chạy 1 máy. Khởi động lại server thì bộ đếm về 0.
const MAX_FAILS = 5;
const WINDOW_MS = 15 * 60 * 1000;
const fails = new Map<string, { count: number; since: number }>();

function lockedMinutes(key: string) {
  const entry = fails.get(key);
  if (!entry || Date.now() - entry.since > WINDOW_MS) return 0;
  return entry.count >= MAX_FAILS ? Math.ceil((entry.since + WINDOW_MS - Date.now()) / 60_000) : 0;
}

function recordFail(key: string) {
  const entry = fails.get(key);
  if (!entry || Date.now() - entry.since > WINDOW_MS) fails.set(key, { count: 1, since: Date.now() });
  else entry.count++;
}

// Email không tồn tại vẫn chạy scrypt với chuỗi băm giả → thời gian phản hồi như nhau,
// kẻ gian không đoán được email nào là tài khoản thật
let dummyHash: Promise<string> | null = null;

// Chỉ cho quay lại trang trong /admin (chặn ?next=https://trang-gia-mao…)
const safeNext = (next?: string) => (next?.startsWith("/admin") && !next.startsWith("//") ? next : "/admin");

export async function login(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
    next: formData.get("next") ?? undefined,
  });
  if (!parsed.success) return { error: "Nhập email và mật khẩu.", email: String(formData.get("email") ?? "") };
  const { email, password, next } = parsed.data;

  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0].trim() || "local";
  const key = `${ip}|${email}`;
  const wait = lockedMinutes(key);
  if (wait) return { error: `Sai quá nhiều lần. Thử lại sau ${wait} phút.`, email };

  const admin = await db.adminUser.findUnique({ where: { email } });
  dummyHash ??= hashPassword("khong-phai-mat-khau-that");
  const ok = await verifyPassword(password, admin?.passwordHash ?? (await dummyHash));
  if (!admin || !ok) {
    recordFail(key);
    return { error: "Sai email hoặc mật khẩu.", email };
  }

  fails.delete(key);
  await createSession(admin.id);
  redirect(safeNext(next));
}

export async function logout() {
  await deleteSession();
  redirect("/admin/login");
}
