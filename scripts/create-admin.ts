// Tạo (hoặc đổi mật khẩu) tài khoản admin. Chạy: npm run admin:create
// Hỏi email, tên, mật khẩu ngay trong terminal — mật khẩu gõ vào KHÔNG hiện ra màn hình.
// Không có tài khoản mặc định: ai có quyền chạy lệnh này trên máy (có quyền vào database) mới tạo được admin.
//
// Chạy không hỏi (dùng cho kiểm thử tự động): đặt biến môi trường ADMIN_EMAIL, ADMIN_NAME, ADMIN_PASSWORD.
// Xoá tài khoản: npm run admin:create -- --delete email@vd.com

import { PrismaClient } from "@prisma/client";
import { createInterface } from "node:readline/promises";
import { Writable } from "node:stream";
import { MIN_PASSWORD_LENGTH, hashPassword } from "../src/lib/admin/password";

const prisma = new PrismaClient();

// Ô nhập "câm": khi muted = true, ký tự gõ vào không in ra terminal (giống lệnh sudo)
let muted = false;
const output = new Writable({
  write(chunk, _encoding, done) {
    if (!muted) process.stdout.write(chunk);
    done();
  },
});
const rl = createInterface({ input: process.stdin, output, terminal: true });

async function ask(question: string, { hidden = false } = {}) {
  process.stdout.write(question);
  muted = hidden;
  const answer = await rl.question("");
  muted = false;
  if (hidden) process.stdout.write("\n");
  return answer.trim();
}

async function main() {
  const deleteIndex = process.argv.indexOf("--delete");
  if (deleteIndex !== -1) {
    const email = process.argv[deleteIndex + 1]?.toLowerCase();
    const { count } = await prisma.adminUser.deleteMany({ where: { email } });
    console.log(count ? `Đã xoá admin ${email}.` : `Không có admin ${email}.`);
    return;
  }

  const email = (process.env.ADMIN_EMAIL ?? (await ask("Email: "))).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("Email không hợp lệ.");
  const name = process.env.ADMIN_NAME ?? ((await ask("Tên hiển thị: ")) || email.split("@")[0]);

  let password = process.env.ADMIN_PASSWORD ?? "";
  if (!password) {
    password = await ask(`Mật khẩu (ít nhất ${MIN_PASSWORD_LENGTH} ký tự): `, { hidden: true });
    if ((await ask("Nhập lại mật khẩu: ", { hidden: true })) !== password) throw new Error("Hai lần nhập không khớp.");
  }
  if (password.length < MIN_PASSWORD_LENGTH) throw new Error(`Mật khẩu cần ít nhất ${MIN_PASSWORD_LENGTH} ký tự.`);

  const passwordHash = await hashPassword(password);
  const existing = await prisma.adminUser.findUnique({ where: { email } });
  await prisma.adminUser.upsert({
    where: { email },
    create: { email, name, passwordHash },
    update: { name, passwordHash },
  });
  if (existing) {
    // Đổi mật khẩu → đăng xuất mọi nơi đang đăng nhập bằng mật khẩu cũ
    await prisma.adminSession.deleteMany({ where: { adminId: existing.id } });
    console.log(`Đã đổi mật khẩu cho ${email} và đăng xuất các phiên cũ.`);
  } else {
    console.log(`Đã tạo admin ${email}. Đăng nhập ở /admin/login`);
  }
}

main()
  .catch((e) => {
    console.error("Lỗi:", e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(async () => {
    rl.close();
    await prisma.$disconnect();
  });
