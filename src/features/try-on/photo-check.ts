// Kiểm tra ảnh TRƯỚC khi gửi cho AI: trong ảnh có người không?
// Trước 24/11/2026 (mô hình IDM-VTON) phải thấy rõ vai và bụng vì AI cần khoanh vùng áo. Gemini không cần
// khoanh vùng nên chỉ còn chặn ảnh không có người (đỡ tốn tiền vô ích). Các mô hình ở đây cũng dùng để đo dáng.
// Dùng MediaPipe Pose Landmarker (của Google), chạy NGAY TRÊN TRÌNH DUYỆT, không gửi ảnh đi đâu.
// Tài liệu: https://ai.google.dev/edge/mediapipe/solutions/vision/pose_landmarker/web_js

import { FaceLandmarker, FilesetResolver, type NormalizedLandmark, PoseLandmarker } from "@mediapipe/tasks-vision";

// MediaPipe (bản WASM) in MỌI thông báo qua console.error, kể cả thông báo bình thường như
// "INFO: Created TensorFlow Lite XNNPACK delegate for CPU." → Next.js (chế độ dev) tưởng là lỗi và hiện khung đỏ.
// Hạ mức các dòng thông tin/cảnh báo đó (INFO:…, I0000/W0000 … của thư viện glog) xuống console.info/warn;
// lỗi thật (E…, F…, chữ khác) vẫn đi console.error như cũ. Chỉ chạy trên trình duyệt, cài một lần.
if (typeof window !== "undefined" && !(console.error as { mediapipeFiltered?: boolean }).mediapipeFiltered) {
  const original = console.error.bind(console);
  const filtered = (...args: unknown[]) => {
    const first = args[0];
    if (typeof first === "string" && /^(INFO:|I\d{4} )/.test(first)) return console.info(...args);
    if (typeof first === "string" && /^(WARNING:|W\d{4} )/.test(first)) return console.warn(...args);
    original(...args);
  };
  console.error = Object.assign(filtered, { mediapipeFiltered: true });
}

// Phiên bản phải trùng với package.json để file .wasm khớp với code JS
const WASM_URL = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.2.0/wasm";
// Bản "lite": nhẹ (~5MB), đủ chính xác để biết vai/hông có trong ảnh hay không
const MODEL_URL =
  "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task";

export type RunningMode = "VIDEO" | "IMAGE";

export async function createPoseLandmarker(runningMode: RunningMode, { segmentation = false } = {}) {
  const vision = await FilesetResolver.forVisionTasks(WASM_URL);
  const options = (delegate: "GPU" | "CPU") => ({
    baseOptions: { modelAssetPath: MODEL_URL, delegate },
    runningMode,
    numPoses: 1,
    // Xuất thêm mặt nạ người (segmentation mask) để đo dáng — chỉ bản dùng cho việc đo dáng mới bật,
    // vì bật thì nặng máy (features/stylist/analyze-photo.ts)
    outputSegmentationMasks: segmentation,
  });
  // Bản có mask chạy bằng CPU: mỗi ảnh chỉ nhận diện 1 lần nên vẫn nhanh, và trên một số máy việc chép
  // mask từ card đồ hoạ về bị lỗi (WebGL báo "glReadPixels: Invalid format and type combination").
  if (segmentation) return PoseLandmarker.createFromOptions(vision, options("CPU"));
  try {
    // Ưu tiên chạy bằng card đồ hoạ (nhanh hơn nhiều)
    return await PoseLandmarker.createFromOptions(vision, options("GPU"));
  } catch {
    // Máy không hỗ trợ WebGL → chạy bằng CPU
    return await PoseLandmarker.createFromOptions(vision, options("CPU"));
  }
}

// 478 điểm trên khuôn mặt — dùng để tìm vùng má khi đo tông da (features/stylist/skin-tone.ts).
// Chỉ chạy trên ảnh tĩnh (CPU, cùng lý do như trên). Model ~3.6MB, chỉ tải khi có ảnh cần phân tích.
const FACE_MODEL_URL =
  "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task";

export async function createFaceLandmarker() {
  const vision = await FilesetResolver.forVisionTasks(WASM_URL);
  return FaceLandmarker.createFromOptions(vision, {
    baseOptions: { modelAssetPath: FACE_MODEL_URL, delegate: "CPU" },
    runningMode: "IMAGE",
    numFaces: 1,
  });
}

/** Trả về câu nhắc nếu ảnh không dùng được, hoặc null nếu ảnh dùng được. */
export function framingIssue(landmarks: NormalizedLandmark[] | undefined): string | null {
  // MediaPipe không tìm thấy dáng người nào (ảnh phong cảnh, ảnh áo, quá tối…)
  if (!landmarks) return "Không thấy người trong ảnh.";
  return null;
}
