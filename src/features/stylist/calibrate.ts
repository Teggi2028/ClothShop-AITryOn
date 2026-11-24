// Hiệu chỉnh ngưỡng của AI Stylist bằng ảnh đã gắn nhãn (PLAN.md B6).
// Hàm thuần: nhận các cặp (giá trị AI đo, nhãn đúng do người gắn) → tìm 2 ngưỡng chia 3 nhóm khớp nhãn nhất.
// Dùng cho cả dáng người (tỉ lệ vai/eo: tròn < chữ nhật < chữ V) và tông da (ITA°: ngăm < trung bình < sáng).

export type Sample<K extends string> = { value: number; label: K };

export type ThresholdFit<K extends string> = {
  total: number; // số ảnh đã gắn nhãn
  currentCorrect: number; // số ảnh đúng với ngưỡng đang dùng
  cuts: [number, number]; // ngưỡng đề xuất
  correct: number; // số ảnh đúng với ngưỡng đề xuất
  missing: K[]; // nhóm chưa có ảnh nào → ngưỡng giáp nhóm đó giữ nguyên
};

/**
 * classes xếp từ giá trị thấp đến cao. Giá trị < cuts[0] → nhóm 1, < cuts[1] → nhóm 2, còn lại → nhóm 3.
 * Thử mọi cặp điểm cắt (trung điểm giữa 2 giá trị liền kề) — vài chục ảnh thì chạy tức thì.
 * Nhiều cặp cùng đúng nhiều nhất thì chọn cặp gần ngưỡng hiện tại nhất (thay đổi ít nhất).
 * Một ngưỡng chỉ được dời khi CẢ HAI nhóm hai bên đều có ảnh; thiếu nhóm thì giữ nguyên
 * (nếu không, chỉ vì chưa có ảnh dáng tròn mà thuật toán "xoá" luôn nhóm tròn).
 */
export function fitThresholds<K extends string>(
  samples: Sample<K>[],
  classes: readonly [K, K, K],
  current: readonly [number, number],
): ThresholdFit<K> | null {
  if (samples.length === 0) return null;
  const classify = (value: number, [a, b]: readonly [number, number]) => (value < a ? classes[0] : value < b ? classes[1] : classes[2]);
  const countCorrect = (cuts: readonly [number, number]) => samples.filter((s) => classify(s.value, cuts) === s.label).length;
  const present = classes.map((c) => samples.some((s) => s.label === c));

  const values = [...new Set(samples.map((s) => s.value))].sort((a, b) => a - b);
  // Điểm cắt: dưới giá trị nhỏ nhất, giữa từng cặp liền kề, trên giá trị lớn nhất
  const candidates = [values[0] - 1, ...values.slice(1).map((v, i) => (v + values[i]) / 2), values[values.length - 1] + 1];
  const candidatesA = present[0] && present[1] ? candidates : [current[0]];
  const candidatesB = present[1] && present[2] ? candidates : [current[1]];

  let best = { cuts: [current[0], current[1]] as [number, number], correct: countCorrect(current), distance: 0 };
  for (const a of candidatesA) {
    for (const b of candidatesB) {
      if (b < a) continue;
      const correct = countCorrect([a, b]);
      const distance = Math.abs(a - current[0]) + Math.abs(b - current[1]);
      if (correct > best.correct || (correct === best.correct && distance < best.distance)) {
        best = { cuts: [a, b], correct, distance };
      }
    }
  }
  return {
    total: samples.length,
    currentCorrect: countCorrect(current),
    cuts: best.cuts,
    correct: best.correct,
    missing: classes.filter((_, i) => !present[i]),
  };
}
