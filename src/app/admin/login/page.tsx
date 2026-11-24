import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Logo } from "@/components/Logo";
import { getCurrentAdmin } from "@/lib/admin/session";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = { title: "Đăng nhập quản trị" };

export default function AdminLoginPage({ searchParams }: PageProps<"/admin/login">) {
  return (
    <div className="grid flex-1 place-items-center bg-surface px-4 py-16">
      <div className="w-full max-w-sm rounded-md border border-line bg-white p-8">
        <Logo />
        <p className="mt-2 text-center text-xs font-bold tracking-[0.2em] text-muted uppercase">Quản trị</p>
        {/* Đọc cookie + searchParams là dữ liệu theo từng lượt truy cập → phải nằm trong Suspense (Cache Components) */}
        <Suspense fallback={<div className="mt-8 h-[156px]" />}>
          <LoginGate searchParams={searchParams} />
        </Suspense>
      </div>
    </div>
  );
}

async function LoginGate({ searchParams }: Pick<PageProps<"/admin/login">, "searchParams">) {
  if (await getCurrentAdmin()) redirect("/admin"); // đã đăng nhập rồi thì vào thẳng trang quản trị
  const { next } = await searchParams;
  return <LoginForm next={typeof next === "string" ? next : undefined} />;
}
