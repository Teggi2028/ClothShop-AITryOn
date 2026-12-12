import "server-only";
import raw from "@/data/ml-predictions.json";
import { db } from "@/lib/db";

// Kết quả học máy "dự đoán áo bán chạy" (Giai đoạn 9). File JSON do Python tạo ra (`npm run ml:train`, xem ml/README.md);
// web chỉ đọc file này, không chạy Python. Nối với sản phẩm trong DB theo slug.

export type Prediction = {
  probability: number; // 0–1: khả năng bán chạy
  predicted: boolean; // mô hình đoán bán chạy (probability ≥ 0,5)
  actual: boolean | null; // thực tế trên savani.vn; null = áo admin tự thêm (chưa có lịch sử bán)
};

type PredictionsFile = {
  trainedAt: string;
  model: string;
  rows: number;
  metrics: { f1: number; f1Std: number; auc: number; aucStd: number; accuracy: number; baselineF1: number; baselineAuc: number };
  importance: { feature: string; label: string; value: number }[];
  products: Record<string, Prediction>;
};

const data = raw as unknown as PredictionsFile;

export const MODEL_NAMES: Record<string, string> = {
  RandomForest: "Rừng ngẫu nhiên",
  LogisticRegression: "Hồi quy logistic",
  DecisionTree: "Cây quyết định",
};

export const predictionSummary = {
  trainedAt: new Date(data.trainedAt),
  model: data.model,
  rows: data.rows,
  metrics: data.metrics,
  importance: data.importance,
};

export function getPrediction(slug: string): Prediction | null {
  return data.products[slug] ?? null;
}

export const PREDICTION_PAGE_SIZE = 20;
export type PredictionFilter = "bestseller" | "wrong" | "new";

/** Áo trong DB kèm dự đoán, xếp theo khả năng bán chạy (cao → thấp; áo chưa dự đoán ở cuối) */
export async function listPredictions({ filter, page }: { filter?: PredictionFilter; page: number }) {
  const products = await db.product.findMany({
    select: {
      id: true,
      slug: true,
      name: true,
      active: true,
      category: { select: { name: true } },
      colors: { orderBy: { position: "asc" }, take: 1, select: { image: true } },
    },
  });

  const rows = products
    .map((p) => ({ ...p, image: p.colors[0]?.image ?? null, prediction: getPrediction(p.slug) }))
    .sort((a, b) => (b.prediction?.probability ?? -1) - (a.prediction?.probability ?? -1) || a.id - b.id);

  const isNew = (r: (typeof rows)[number]) => !r.prediction || r.prediction.actual === null;
  const isWrong = (r: (typeof rows)[number]) => !!r.prediction && r.prediction.actual !== null && r.prediction.actual !== r.prediction.predicted;
  const counts = {
    all: rows.length,
    bestseller: rows.filter((r) => r.prediction?.predicted).length,
    wrong: rows.filter(isWrong).length,
    new: rows.filter(isNew).length,
  };

  const matched =
    filter === "bestseller" ? rows.filter((r) => r.prediction?.predicted)
    : filter === "wrong" ? rows.filter(isWrong)
    : filter === "new" ? rows.filter(isNew)
    : rows;

  const pages = Math.max(1, Math.ceil(matched.length / PREDICTION_PAGE_SIZE));
  const current = Math.min(page, pages);
  return {
    counts,
    total: matched.length,
    pages,
    page: current,
    items: matched.slice((current - 1) * PREDICTION_PAGE_SIZE, current * PREDICTION_PAGE_SIZE),
  };
}
