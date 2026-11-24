// Dịp mặc cho AI gợi ý áo — dùng chung giữa trình duyệt (nút chọn) và server (câu lệnh gửi AI).

export const OCCASIONS = {
  daily: { name: "Hằng ngày", prompt: "everyday casual wear" },
  work: { name: "Đi làm", prompt: "going to the office / smart casual work" },
  out: { name: "Đi chơi", prompt: "hanging out with friends, weekend outings" },
  date: { name: "Hẹn hò", prompt: "a date — neat, attractive, not too formal" },
  sport: { name: "Thể thao", prompt: "sport, gym or outdoor activities" },
} as const;

export type Occasion = keyof typeof OCCASIONS;

export const isOccasion = (value: unknown): value is Occasion => typeof value === "string" && value in OCCASIONS;

/** Kết quả AI gợi ý gửi về trình duyệt (đã đối chiếu với danh sách áo thật của shop). */
export type AiSuggestion = {
  summary: string; // 1–2 câu nhận xét về khách
  picks: { slug: string; colorKey: string; reason: string }[];
};
