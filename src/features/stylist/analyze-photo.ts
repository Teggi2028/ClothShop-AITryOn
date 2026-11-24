// Phân tích một ảnh bằng MediaPipe: khung xương (kiểm tra khung hình) + dáng người + tông da.
// Dùng chung cho phòng thử (TryOnStudio) và trang hiệu chỉnh (/try-on/calibrate) để hai nơi đo giống hệt nhau.
// Chỉ chạy trên trình duyệt (cần canvas). Các mô hình được tạo ở features/try-on/photo-check.ts.

import type { FaceLandmarker, NormalizedLandmark, PoseLandmarker } from "@mediapipe/tasks-vision";
import { createFaceLandmarker, createPoseLandmarker } from "@/features/try-on/photo-check";
import { type BodyMeasurement, measureBody, waistInFrame } from "./body-shape";
import { type Pixels, type SkinToneMeasurement, measureSkinTone } from "./skin-tone";

export type PhotoAnalyzer = ReturnType<typeof createPhotoAnalyzer>;

/**
 * Bộ phân tích ảnh: giữ 3 mô hình (tạo lần đầu cần dùng) và đo từng phần riêng rẽ.
 * MediaPipe 1.2.0 có lúc SẬP HẲN khi xuất mask cho ảnh chụp quá gần, thân người tràn khỏi khung
 * ("Check failed: 1 == ChannelSize() (1 vs. 4)" rồi "Aborted()" — gặp 14/11 với ảnh webcam thật). Vì vậy:
 *  - kiểm tra khung hình dùng bản KHÔNG mask; bản có mask chỉ chạy khi ảnh thấy tới eo (waistInFrame);
 *  - phần nào lỗi thì phần đó null, không kéo theo phần khác;
 *  - mô hình đã sập thì hỏng luôn → bỏ đi, lần sau tạo lại.
 */
export function createPhotoAnalyzer() {
  const pose = lazy(() => createPoseLandmarker("IMAGE"));
  const mask = lazy(() => createPoseLandmarker("IMAGE", { segmentation: true }));
  const face = lazy(createFaceLandmarker);

  return {
    /** Điểm khung xương — để kiểm tra khung hình. Lỗi (mất mạng, mô hình hỏng…) thì ném ra cho nơi gọi. */
    async detectPose(img: HTMLImageElement) {
      try {
        return (await pose.get()).detect(img).landmarks[0];
      } catch (e) {
        pose.drop();
        throw e;
      }
    },

    /** Dáng người + tông da từ ảnh đã có khung xương. Không ném lỗi: phần nào hỏng thì trả null phần đó. */
    async detectStyle(img: HTMLImageElement, points: NormalizedLandmark[]) {
      let body: BodyMeasurement | null = null;
      let skin: SkinToneMeasurement | null = null;
      if (waistInFrame(points)) {
        try {
          body = detectBody(await mask.get(), img);
        } catch (e) {
          console.warn("[body-shape]", e);
          mask.drop();
        }
      }
      try {
        skin = detectSkin(await face.get(), img, points);
      } catch (e) {
        console.warn("[skin-tone]", e);
        face.drop();
      }
      return { body, skin };
    },

    close() {
      pose.drop();
      mask.drop();
      face.drop();
    },
  };
}

// Tạo mô hình lần đầu cần dùng; tạo lỗi (mất mạng) thì lần sau thử lại; drop() bỏ mô hình hỏng
function lazy<T extends { close(): void }>(create: () => Promise<T>) {
  let current: Promise<T> | null = null;
  return {
    get: () =>
      (current ??= create().catch((e) => {
        current = null;
        throw e;
      })),
    drop() {
      current?.then((m) => m.close()).catch(() => {});
      current = null;
    },
  };
}

// Pose Landmarker bản có mask → số đo dáng người
function detectBody(landmarker: PoseLandmarker, img: HTMLImageElement) {
  let body = null as BodyMeasurement | null;
  // Dạng có callback: mask chỉ dùng được BÊN TRONG callback, ra khỏi đó MediaPipe tự giải phóng bộ nhớ
  landmarker.detect(img, (result) => {
    const points = result.landmarks[0];
    const m = result.segmentationMasks?.[0];
    if (points && m) body = measureBody(points, { data: m.getAsFloat32Array(), width: m.width, height: m.height });
  });
  return body;
}

/**
 * Đo tông da. Mô hình khuôn mặt chỉ nhận ra mặt chụp gần (cỡ ảnh selfie); ảnh từ đầu đến bụng thì mặt
 * có thể quá nhỏ → cắt riêng vùng đầu (nhờ điểm mũi + vai của khung xương), nhận diện trên vùng đó,
 * rồi đổi toạ độ các điểm trên mặt về lại ảnh gốc để đo màu.
 */
function detectSkin(landmarker: FaceLandmarker, img: HTMLImageElement, pose: NormalizedLandmark[]): SkinToneMeasurement | null {
  const head = headBox(pose, img);
  if (!head) return null;
  const face = landmarker.detect(cropSquare(img, head)).faceLandmarks[0];
  if (!face) return null;
  const toImage = (p: NormalizedLandmark) => ({
    ...p,
    x: (head.x + p.x * head.size) / img.naturalWidth,
    y: (head.y + p.y * head.size) / img.naturalHeight,
  });
  return measureSkinTone(face.map(toImage), readPixels(img));
}

type Square = { x: number; y: number; size: number }; // pixel của ảnh gốc

// Ô vuông quanh đầu: tâm ở mũi (điểm 0), cạnh bằng bề rộng vai (11–12) → mặt chiếm ~1/2 ô
function headBox(pose: NormalizedLandmark[], img: HTMLImageElement): Square | null {
  const [nose, ls, rs] = [pose[0], pose[11], pose[12]];
  if (!nose || !ls || !rs) return null;
  const size = Math.hypot((ls.x - rs.x) * img.naturalWidth, (ls.y - rs.y) * img.naturalHeight);
  if (size < 20) return null;
  return { x: nose.x * img.naturalWidth - size / 2, y: nose.y * img.naturalHeight - size / 2, size };
}

// Cắt một ô vuông của ảnh ra canvas riêng (phần nằm ngoài ảnh để trống)
function cropSquare(img: HTMLImageElement, box: Square) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = Math.round(Math.min(box.size, 512));
  canvas.getContext("2d")!.drawImage(img, box.x, box.y, box.size, box.size, 0, 0, canvas.width, canvas.height);
  return canvas;
}

// Đọc điểm ảnh của ảnh để đo màu (thu nhỏ còn cạnh dài tối đa 1024px cho nhanh)
function readPixels(img: HTMLImageElement): Pixels {
  const scale = Math.min(1, 1024 / Math.max(img.naturalWidth, img.naturalHeight));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(img.naturalWidth * scale);
  canvas.height = Math.round(img.naturalHeight * scale);
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return ctx.getImageData(0, 0, canvas.width, canvas.height);
}
