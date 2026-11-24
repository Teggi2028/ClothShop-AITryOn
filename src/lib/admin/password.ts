import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

// Băm mật khẩu admin bằng scrypt — có sẵn trong Node, không cần cài thư viện.
// "Băm" = biến mật khẩu thành chuỗi không đảo ngược được. DB chỉ lưu chuỗi băm, lộ DB cũng không biết mật khẩu.
// scrypt cố ý chậm + tốn bộ nhớ → kẻ gian đoán thử hàng triệu mật khẩu sẽ rất tốn kém.
// "salt" (muối): chuỗi ngẫu nhiên riêng mỗi tài khoản → hai người cùng mật khẩu vẫn ra hai chuỗi băm khác nhau.
// Dùng chung cho server Next.js và lệnh `npm run admin:create` (nên không import "server-only").

const scryptAsync = promisify(scrypt) as (password: string, salt: Buffer, keylen: number) => Promise<Buffer>;
const KEY_LENGTH = 64;

export const MIN_PASSWORD_LENGTH = 10;

/** "mật khẩu" → "scrypt$<salt base64>$<hash base64>" */
export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  const hash = await scryptAsync(password.normalize("NFC"), salt, KEY_LENGTH);
  return `scrypt$${salt.toString("base64")}$${hash.toString("base64")}`;
}

export async function verifyPassword(password: string, stored: string) {
  const [algorithm, saltB64, hashB64] = stored.split("$");
  if (algorithm !== "scrypt" || !saltB64 || !hashB64) return false;
  const expected = Buffer.from(hashB64, "base64");
  const actual = await scryptAsync(password.normalize("NFC"), Buffer.from(saltB64, "base64"), expected.length);
  // So sánh "thời gian cố định": không để lộ mật khẩu đúng tới ký tự thứ mấy qua thời gian phản hồi
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}
