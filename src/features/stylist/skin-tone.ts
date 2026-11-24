// Đo tông da từ ảnh để gợi ý màu áo (PLAN.md mục 12.4).
// Chỉ gồm hàm tính toán thuần: nhận điểm khuôn mặt do MediaPipe Face Landmarker trả về + điểm ảnh,
// KHÔNG gọi mô hình, không đụng giao diện.
//
// Cách đo: lấy màu 2 vùng má → cân bằng trắng → đổi sang hệ màu CIELAB → góc ITA°
// (Individual Typology Angle — chỉ số da liễu dùng để phân loại độ sáng của da).
// Ảnh webcam phụ thuộc ánh sáng rất nhiều → kết quả chỉ để GỢI Ý, khách luôn sửa lại được.

import type { NormalizedLandmark } from "@mediapipe/tasks-vision";

export const SKIN_TONES = {
  light: { name: "Tông da sáng", short: "Sáng" },
  medium: { name: "Tông da trung bình", short: "Trung bình" },
  tan: { name: "Tông da ngăm", short: "Ngăm" },
} as const;

export type SkinTone = keyof typeof SKIN_TONES;

// Ngưỡng ITA° theo thang Chardon (sáng > 41°, trung bình 28–41°, ngăm < 28°) — chỉnh lại ở PLAN.md B6
export const ITA_THRESHOLDS = { light: 41, medium: 28 };

/** Vùng lấy mẫu, toạ độ 0–1 theo khung ảnh (để vẽ lên lớp debug). r tính theo chiều rộng ảnh. */
export type Patch = { x: number; y: number; r: number };

export type SkinToneMeasurement = {
  ita: number;
  tone: SkinTone | null; // null = ánh sáng quá xấu (ngược sáng, ám xanh) → không đoán, để khách tự chọn
  hex: string; // màu da đo được (sau cân bằng trắng)
  faceBrightness: number; // độ sáng vùng má / độ sáng trung bình cả ảnh (thấp = ngược sáng)
  patches: Patch[];
  issue: string | null; // khác null = kết quả có thể sai (mặt quá nhỏ, ảnh quá tối…)
};

export type Pixels = { data: Uint8ClampedArray; width: number; height: number }; // giống ImageData

// Chỉ số điểm khuôn mặt (xem hình 478 điểm Face Mesh của MediaPipe)
const FACE = {
  leftCheek: 50,
  rightCheek: 280,
  leftEdge: 234,
  rightEdge: 454,
} as const;

const PATCH_RADIUS = 0.07; // bán kính vùng má, tính theo bề rộng khuôn mặt
const MIN_FACE_PX = 80; // mặt nhỏ hơn 80 pixel thì vùng má quá ít điểm ảnh, dễ lẫn tóc/nền
const KEEP = [0.2, 0.8]; // chỉ giữ 20%–80% điểm ảnh theo độ sáng: bỏ vùng bóng tối và vùng loá
// Giới hạn cân bằng trắng (xem grayWorldGains). Thử 14/11: với 1.25, ảnh nền cỏ xanh bị chỉnh quá tay
// (ITA 86°, các ảnh khác 42–63°) → hạ còn 1.1: chỉ sửa nhẹ ánh đèn vàng, khách sửa phần còn lại.
const MAX_GAIN = 1.1;
// Ngược sáng: má tối hơn mức này so với độ sáng trung bình cả ảnh (cửa sổ/đèn sau lưng → máy ảnh
// chỉnh theo nền, mặt bị tối). Giả định ban đầu, xem số đo thật ở trang hiệu chỉnh rồi chỉnh.
const BACKLIT_RATIO = 0.8;

export function classifyTone(ita: number): SkinTone {
  if (ita > ITA_THRESHOLDS.light) return "light";
  if (ita >= ITA_THRESHOLDS.medium) return "medium";
  return "tan";
}

/** Trả về null nếu không đo được (không có khuôn mặt, vùng má nằm ngoài ảnh). */
export function measureSkinTone(face: NormalizedLandmark[], pixels: Pixels): SkinToneMeasurement | null {
  const left = face[FACE.leftEdge];
  const right = face[FACE.rightEdge];
  if (!left || !right) return null;
  const faceWidth = Math.hypot(right.x - left.x, ((right.y - left.y) * pixels.height) / pixels.width); // theo bề rộng ảnh
  const r = faceWidth * PATCH_RADIUS;
  const patches = [face[FACE.leftCheek], face[FACE.rightCheek]].map((p) => ({
    x: p.x,
    y: p.y,
    r,
  }));

  const samples = patches.flatMap((p) => samplePatch(pixels, p));
  if (samples.length < 20) return null;

  // Bỏ điểm ảnh quá tối (bóng) và quá sáng (loá đèn) rồi lấy trung vị từng kênh màu
  samples.sort((a, b) => luma(a) - luma(b));
  const kept = samples.slice(Math.floor(samples.length * KEEP[0]), Math.ceil(samples.length * KEEP[1]));
  const raw = [0, 1, 2].map((c) => median(kept.map((s) => s[c]))) as Rgb;
  const gains = grayWorldGains(pixels);
  const rgb = raw.map((v, c) => Math.min(255, v * gains[c])) as Rgb;

  const [L, , b] = rgbToLab(rgb);
  const ita = (Math.atan2(L - 50, b) * 180) / Math.PI;
  const faceBrightness = luma(raw) / meanLuma(pixels);
  const backlit = faceBrightness < BACKLIT_RATIO;
  // Da người luôn hơi ngả vàng (b* > 0). b* ≤ 0 = ảnh bị ám xanh/lạnh (đèn, tường màu hắt lên mặt):
  // công thức ITA cho ra số vô nghĩa (thử 14/11: ảnh webcam phòng tường xanh, ngược sáng → ITA −101°)
  const colorCast = b <= 0;
  return {
    ita,
    tone: backlit || colorCast ? null : classifyTone(ita),
    hex: "#" + rgb.map((v) => Math.round(v).toString(16).padStart(2, "0")).join(""),
    patches,
    faceBrightness,
    issue: backlit
      ? "Bạn đang ngồi ngược sáng (mặt tối hơn nền) nên AI chưa đo được tông da — quay mặt về phía cửa sổ hoặc bật đèn trước mặt rồi chụp lại, hoặc bấm chọn giúp."
      : colorCast
        ? "Ánh sáng làm da bị ám xanh nên AI chưa đo được tông da — chụp chỗ có ánh sáng trắng hơn, hoặc bấm chọn giúp."
        : faceWidth * pixels.width < MIN_FACE_PX
          ? "Khuôn mặt quá nhỏ trong ảnh — tông da có thể chưa chính xác."
          : L < 25
            ? "Ảnh hơi tối — bật thêm đèn để đo tông da chính xác hơn."
            : null,
  };
}

type Rgb = [number, number, number];

// Các điểm ảnh nằm trong hình tròn của vùng má
function samplePatch({ data, width, height }: Pixels, patch: Patch): Rgb[] {
  const cx = patch.x * width;
  const cy = patch.y * height;
  const rad = patch.r * width;
  const out: Rgb[] = [];
  for (let y = Math.max(0, Math.floor(cy - rad)); y <= Math.min(height - 1, Math.ceil(cy + rad)); y++) {
    for (let x = Math.max(0, Math.floor(cx - rad)); x <= Math.min(width - 1, Math.ceil(cx + rad)); x++) {
      if ((x - cx) ** 2 + (y - cy) ** 2 > rad ** 2) continue;
      const i = (y * width + x) * 4;
      out.push([data[i], data[i + 1], data[i + 2]]);
    }
  }
  return out;
}

const luma = ([r, g, b]: Rgb) => 0.299 * r + 0.587 * g + 0.114 * b;

// Độ sáng trung bình cả ảnh (lấy 1/16 số điểm ảnh là đủ)
function meanLuma({ data }: Pixels) {
  let sum = 0;
  let n = 0;
  for (let i = 0; i < data.length; i += 4 * 16) {
    sum += luma([data[i], data[i + 1], data[i + 2]]);
    n++;
  }
  return Math.max(sum / n, 1);
}

function median(values: number[]) {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}

// Cân bằng trắng kiểu "gray world": giả định trung bình màu cả ảnh là xám trung tính,
// kênh nào trội hơn (vd: đèn vàng → đỏ/lục trội) thì giảm bớt. Ảnh có nền một màu mạnh
// (phông xanh…) làm giả định sai → giới hạn hệ số trong khoảng 1/MAX_GAIN–MAX_GAIN.
function grayWorldGains({ data }: Pixels): Rgb {
  const sum = [0, 0, 0];
  const STEP = 4 * 16; // lấy 1/16 số điểm ảnh là đủ
  for (let i = 0; i < data.length; i += STEP) {
    sum[0] += data[i];
    sum[1] += data[i + 1];
    sum[2] += data[i + 2];
  }
  const gray = (sum[0] + sum[1] + sum[2]) / 3;
  return sum.map((s) => Math.min(MAX_GAIN, Math.max(1 / MAX_GAIN, gray / Math.max(s, 1)))) as Rgb;
}

// sRGB (0–255) → CIELAB (ánh sáng chuẩn D65). L*: độ sáng 0–100, b*: vàng (+) / lam (−)
// Công thức: https://en.wikipedia.org/wiki/SRGB và https://en.wikipedia.org/wiki/CIELAB_color_space
export function rgbToLab(rgb: Rgb): Rgb {
  const [r, g, b] = rgb.map((v) => {
    const c = v / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  const x = (0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047;
  const y = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const z = (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883;
  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  return [116 * f(y) - 16, 500 * (f(x) - f(y)), 200 * (f(y) - f(z))];
}
