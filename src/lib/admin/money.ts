import { z } from "zod";

/** Ô nhập tiền ở form admin: "440.000" / "440000" / "440,000" → 440000 (gõ kiểu nào cũng được) */
export const money = z.preprocess((v) => (typeof v === "string" ? v.replace(/\D/g, "") : v), z.coerce.number().int());
