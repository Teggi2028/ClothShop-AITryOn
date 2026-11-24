// Đo dáng người từ ảnh để gợi ý áo (PLAN.md mục 12.3).
// Chỉ gồm hàm tính toán thuần: nhận điểm khung xương + mặt nạ người (segmentation mask) do MediaPipe
// Pose Landmarker trả về, KHÔNG gọi mô hình, không đụng giao diện → dễ kiểm tra, dễ giải thích.
//
// Một ảnh 2D không đo được số cm (không biết người đứng xa hay gần) → chỉ đo TỈ LỆ rộng vai / rộng eo.

import type { NormalizedLandmark } from "@mediapipe/tasks-vision";

export const BODY_SHAPES = {
  v: { name: "Dáng chữ V", short: "Chữ V", note: "Vai rộng, eo gọn" },
  rectangle: {
    name: "Dáng chữ nhật",
    short: "Chữ nhật",
    note: "Vai và eo cân đối",
  },
  round: { name: "Dáng tròn", short: "Tròn", note: "Phần eo đầy đặn hơn vai" },
} as const;

export type BodyShape = keyof typeof BODY_SHAPES;

// Ngưỡng tỉ lệ vai/eo — GIẢ ĐỊNH BAN ĐẦU, sẽ chỉnh lại bằng ảnh thật (PLAN.md B6)
export const SHAPE_THRESHOLDS = { v: 1.35, rectangle: 1.15 };

/** Một đường đo ngang trên ảnh. Toạ độ 0–1 theo khung ảnh (giống toạ độ của MediaPipe). */
export type Span = { y: number; left: number; right: number };

export type BodyMeasurement = {
  shoulder: Span;
  waist: Span;
  ratio: number; // rộng vai / rộng eo
  shape: BodyShape;
  issue: string | null; // khác null = số đo có thể sai (tay áp vào thân, người bị cắt ở mép ảnh)
};

export type PersonMask = { data: Float32Array; width: number; height: number };

// Chỉ số điểm khung xương (xem hình 33 điểm trong tài liệu MediaPipe)
const LM = {
  leftShoulder: 11,
  rightShoulder: 12,
  leftElbow: 13,
  rightElbow: 14,
  leftHip: 23,
  rightHip: 24,
} as const;

// Vị trí 2 đường đo, tính theo đoạn từ vai (0) xuống hông (1)
const SHOULDER_ROW = 0.1; // ngay dưới vai, tránh phần cổ
const WAIST_ROW = 0.75;
const PERSON = 0.5; // điểm ảnh có giá trị mask ≥ 0.5 được coi là "người"
const SAMPLE_ROWS = 5; // đo trên vài hàng sát nhau rồi lấy trung vị → bớt nhiễu ở viền mask
const ROW_STEP = 0.005;

export function classifyShape(ratio: number): BodyShape {
  if (ratio >= SHAPE_THRESHOLDS.v) return "v";
  if (ratio >= SHAPE_THRESHOLDS.rectangle) return "rectangle";
  return "round";
}

/**
 * Ảnh có đủ để đo dáng không: thấy vai và đường đo eo nằm trong ảnh. Hông được phép nằm hơi ngoài
 * ảnh (MediaPipe vẫn đoán vị trí). Dùng điểm khung xương thường (không cần mask) nên kiểm tra được trước.
 */
export function waistInFrame(landmarks: NormalizedLandmark[]) {
  const [ls, rs, lh, rh] = [landmarks[LM.leftShoulder], landmarks[LM.rightShoulder], landmarks[LM.leftHip], landmarks[LM.rightHip]];
  if (!ls || !rs || !lh || !rh) return false;
  const shoulderY = (ls.y + rs.y) / 2;
  const hipY = (lh.y + rh.y) / 2;
  return shoulderY >= 0 && hipY > shoulderY && shoulderY + WAIST_ROW * (hipY - shoulderY) <= 1;
}

/** Trả về null nếu không đo được (không thấy người, vai hoặc đường đo eo nằm ngoài ảnh). */
export function measureBody(landmarks: NormalizedLandmark[], mask: PersonMask): BodyMeasurement | null {
  const ls = landmarks[LM.leftShoulder];
  const rs = landmarks[LM.rightShoulder];
  const lh = landmarks[LM.leftHip];
  const rh = landmarks[LM.rightHip];
  if (!ls || !rs || !lh || !rh) return null;

  if (!waistInFrame(landmarks)) return null;
  const shoulderY = (ls.y + rs.y) / 2;
  const hipY = (lh.y + rh.y) / 2;
  const rowY = (t: number) => shoulderY + t * (hipY - shoulderY);
  // Giữa thân: trung điểm của vai và hông (người hơi nghiêng vẫn đúng)
  const centerX = (ls.x + rs.x + lh.x + rh.x) / 4;

  const shoulder = spanAt(mask, rowY(SHOULDER_ROW), centerX);
  const waist = spanAt(mask, rowY(WAIST_ROW), centerX);
  if (!shoulder || !waist) return null;

  const ratio = (shoulder.right - shoulder.left) / (waist.right - waist.left);
  return {
    shoulder,
    waist,
    ratio,
    shape: classifyShape(ratio),
    issue: cutOffIssue(shoulder, waist) ?? armsIssue(landmarks, waist, centerX),
  };
}

// Từ giữa thân đi ra hai bên cho tới khi hết "người" → mép trái/phải của bóng người trên hàng đó
function spanAt(mask: PersonMask, y: number, centerX: number): Span | null {
  const { data, width, height } = mask;
  const cx = Math.round(centerX * (width - 1));
  const lefts: number[] = [];
  const rights: number[] = [];
  for (let i = 0; i < SAMPLE_ROWS; i++) {
    const row = Math.round((y + (i - (SAMPLE_ROWS - 1) / 2) * ROW_STEP) * (height - 1));
    if (row < 0 || row >= height || cx < 0 || cx >= width) continue;
    const at = (x: number) => data[row * width + x];
    if (at(cx) < PERSON) continue; // giữa thân mà không phải người → hàng này hỏng
    let l = cx;
    while (l > 0 && at(l - 1) >= PERSON) l--;
    let r = cx;
    while (r < width - 1 && at(r + 1) >= PERSON) r++;
    lefts.push(l / width);
    rights.push((r + 1) / width);
  }
  if (lefts.length === 0) return null;
  return { y, left: median(lefts), right: median(rights) };
}

function median(values: number[]) {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}

// Bóng người chạm mép ảnh → phần thân bị cắt, bề rộng đo được nhỏ hơn thật
function cutOffIssue(...spans: Span[]) {
  const EDGE = 0.005;
  return spans.some((s) => s.left <= EDGE || s.right >= 1 - EDGE) ? "Người bị cắt ở mép ảnh — hãy đứng vào giữa khung." : null;
}

// Tay buông áp vào thân thì ở hàng eo, bóng tay dính liền bóng thân → eo "to" ra.
// Nhận biết: mép bóng người ở hàng eo vươn ra tới (hoặc quá) khuỷu tay cùng bên.
function armsIssue(landmarks: NormalizedLandmark[], waist: Span, centerX: number) {
  for (const elbow of [landmarks[LM.leftElbow], landmarks[LM.rightElbow]]) {
    if (!elbow || (elbow.visibility ?? 0) < 0.5) continue;
    const touching = elbow.x < centerX ? waist.left <= elbow.x : waist.right >= elbow.x;
    if (touching) return "Tay đang áp vào thân — hãy dang tay ra một chút (tư thế chữ A).";
  }
  return null;
}

// ===== Vóc người từ chiều cao / cân nặng (tuỳ chọn) =====

export const BUILDS = {
  lean: { name: "Vóc người mảnh" },
  balanced: { name: "Vóc người cân đối" },
  full: { name: "Vóc người đầy đặn" },
} as const;

export type Build = keyof typeof BUILDS;

/** BMI theo ngưỡng cho người châu Á (WHO). Trả về null nếu số nhập không hợp lý. */
export function buildFromBmi(heightCm: number, weightKg: number): Build | null {
  if (!(heightCm >= 120 && heightCm <= 220 && weightKg >= 30 && weightKg <= 200)) return null;
  const bmi = weightKg / (heightCm / 100) ** 2;
  if (bmi < 18.5) return "lean";
  if (bmi < 23) return "balanced";
  return "full";
}
