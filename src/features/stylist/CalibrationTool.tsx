"use client";

import { Download, ImageUp, Loader2, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { type PhotoAnalyzer, createPhotoAnalyzer } from "./analyze-photo";
import { BODY_SHAPES, type BodyMeasurement, type BodyShape, SHAPE_THRESHOLDS } from "./body-shape";
import { type Sample, type ThresholdFit, fitThresholds } from "./calibrate";
import { ITA_THRESHOLDS, SKIN_TONES, type SkinTone, type SkinToneMeasurement } from "./skin-tone";

// Trang hiệu chỉnh AI Stylist (PLAN.md B6): thả nhiều ảnh → AI đo dáng + tông da từng ảnh (giống hệt phòng thử)
// → người làm dự án chọn nhãn đúng → xem tỉ lệ đúng, ngưỡng đề xuất, xuất CSV cho báo cáo.
// Mọi thứ chạy trên trình duyệt, ảnh không gửi đi đâu và mất khi tải lại trang.

type Row = {
  id: number;
  name: string;
  url: string;
  status: "pending" | "done" | "error";
  body: BodyMeasurement | null;
  skin: SkinToneMeasurement | null;
  trueShape: BodyShape | "";
  trueTone: SkinTone | "";
};

const SHAPE_ORDER = ["round", "rectangle", "v"] as const; // tỉ lệ vai/eo thấp → cao
const TONE_ORDER = ["tan", "medium", "light"] as const; // ITA° thấp → cao

export function CalibrationTool() {
  const [rows, setRows] = useState<Row[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Ảnh có cảnh báo (tay áp thân, mặt quá nhỏ…) cho số đo kém tin cậy → mặc định không tính vào ngưỡng
  const [skipWarned, setSkipWarned] = useState(true);
  const analyzerRef = useRef<PhotoAnalyzer | null>(null);
  const nextId = useRef(1);
  const rowsRef = useRef<Row[]>([]);

  useEffect(() => {
    rowsRef.current = rows;
  }, [rows]);

  // Rời trang: giải phóng ảnh tạm và mô hình
  useEffect(() => {
    return () => {
      rowsRef.current.forEach((r) => URL.revokeObjectURL(r.url));
      analyzerRef.current?.close();
    };
  }, []);

  const update = (id: number, patch: Partial<Row>) => setRows((list) => list.map((r) => (r.id === id ? { ...r, ...patch } : r)));

  async function addFiles(files: File[]) {
    if (files.length === 0 || busy) return;
    setBusy(true);
    setError(null);
    const added = files.map((file) => ({
      id: nextId.current++,
      name: file.name,
      url: URL.createObjectURL(file),
      status: "pending" as const,
      body: null,
      skin: null,
      trueShape: "" as const,
      trueTone: "" as const,
    }));
    setRows((list) => [...list, ...added]);
    analyzerRef.current ??= createPhotoAnalyzer();
    const analyzer = analyzerRef.current;
    // Làm lần lượt từng ảnh (mô hình chạy CPU), nhường trình duyệt vẽ lại giữa các ảnh.
    // Ảnh nào lỗi thì chỉ dòng đó báo lỗi (bộ phân tích tự tạo lại mô hình hỏng cho ảnh sau)
    for (const row of added) {
      try {
        const img = new window.Image();
        img.src = row.url;
        await img.decode();
        const points = await analyzer.detectPose(img);
        const { body, skin } = points ? await analyzer.detectStyle(img, points) : { body: null, skin: null };
        update(row.id, { status: "done", body, skin });
      } catch (e) {
        console.warn("[calibrate]", row.name, e);
        update(row.id, { status: "error" });
        setError("Có ảnh không phân tích được (ảnh hỏng, mất mạng hoặc mô hình gặp lỗi) — xem dòng báo lỗi bên dưới.");
      }
      await new Promise((r) => setTimeout(r));
    }
    setBusy(false);
  }

  function clearAll() {
    rows.forEach((r) => URL.revokeObjectURL(r.url));
    setRows([]);
  }

  // ----- Thống kê: chỉ tính ảnh đã gắn nhãn và AI đo được -----
  const shapeSamples: Sample<BodyShape>[] = rows.flatMap((r) =>
    r.body && r.trueShape && !(skipWarned && r.body.issue) ? [{ value: r.body.ratio, label: r.trueShape }] : [],
  );
  const toneSamples: Sample<SkinTone>[] = rows.flatMap((r) =>
    r.skin && r.trueTone && !(skipWarned && r.skin.issue) ? [{ value: r.skin.ita, label: r.trueTone }] : [],
  );
  const shapeFit = fitThresholds(shapeSamples, SHAPE_ORDER, [SHAPE_THRESHOLDS.rectangle, SHAPE_THRESHOLDS.v]);
  const toneFit = fitThresholds(toneSamples, TONE_ORDER, [ITA_THRESHOLDS.medium, ITA_THRESHOLDS.light]);

  function exportCsv() {
    const header = ["file", "vai_eo", "dang_ai", "dang_dung", "canh_bao_dang", "ita", "mau_da", "tong_da_ai", "tong_da_dung", "do_sang_mat", "canh_bao_da"];
    const lines = rows.map((r) =>
      [
        r.name,
        r.body?.ratio.toFixed(3) ?? "",
        r.body?.shape ?? "",
        r.trueShape,
        r.body?.issue ?? "",
        r.skin ? Math.round(r.skin.ita) : "",
        r.skin?.hex ?? "",
        r.skin?.tone ?? "",
        r.trueTone,
        r.skin?.faceBrightness.toFixed(2) ?? "",
        r.skin?.issue ?? "",
      ]
        .map((v) => `"${String(v).replaceAll('"', '""')}"`)
        .join(","),
    );
    // "﻿" để Excel đọc đúng tiếng Việt (UTF-8)
    const blob = new Blob(["﻿" + [header.join(","), ...lines].join("\n")], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `hieu-chinh-ai-stylist-${rows.length}-anh.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  return (
    <div className="mt-6 pb-16">
      <ol className="list-inside list-decimal space-y-1 text-sm text-muted">
        <li>Chọn 15–20 ảnh của nhiều người (đủ dáng chữ V / chữ nhật / tròn, đủ tông da), chụp giống ở phòng thử, thấy tới eo và tay dang nhẹ (để đo được dáng).</li>
        <li>AI đo từng ảnh. Bạn chọn nhãn đúng ở cột “Đúng là”.</li>
        <li>Xem tỉ lệ đúng và ngưỡng đề xuất bên dưới; muốn dùng ngưỡng mới thì sửa SHAPE_THRESHOLDS / ITA_THRESHOLDS.</li>
        <li>Bấm “Tải CSV” để đưa bảng kết quả vào báo cáo. Ảnh chỉ xử lý trên máy này, tải lại trang là mất.</li>
      </ol>

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <label className={`btn btn-accent ${busy ? "pointer-events-none opacity-50" : ""}`}>
          {busy ? <Loader2 size={16} className="animate-spin" /> : <ImageUp size={16} />} {busy ? "Đang phân tích…" : "Thêm ảnh"}
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            className="hidden"
            onChange={(e) => {
              addFiles([...(e.target.files ?? [])]);
              e.target.value = "";
            }}
          />
        </label>
        <button onClick={exportCsv} disabled={rows.length === 0} className="btn btn-outline">
          <Download size={16} /> Tải CSV
        </button>
        <button onClick={clearAll} disabled={rows.length === 0 || busy} className="btn text-muted hover:text-ink">
          <Trash2 size={16} /> Xoá hết
        </button>
        <label className="flex items-center gap-2 text-sm text-muted">
          <input type="checkbox" checked={skipWarned} onChange={(e) => setSkipWarned(e.target.checked)} />
          Không tính ảnh có cảnh báo
        </label>
      </div>
      {error && <p className="mt-3 text-sm text-sale">{error}</p>}

      {rows.length > 0 && (
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          <Summary
            title="Dáng người — tỉ lệ vai/eo"
            fit={shapeFit}
            current={[SHAPE_THRESHOLDS.rectangle, SHAPE_THRESHOLDS.v]}
            format={(v) => v.toFixed(2)}
            names={{ round: "Tròn", rectangle: "Chữ nhật", v: "Chữ V" }}
            constant="SHAPE_THRESHOLDS trong body-shape.ts"
          />
          <Summary
            title="Tông da — góc ITA°"
            fit={toneFit}
            current={[ITA_THRESHOLDS.medium, ITA_THRESHOLDS.light]}
            format={(v) => `${Math.round(v)}°`}
            names={{ tan: "Ngăm", medium: "Trung bình", light: "Sáng" }}
            constant="ITA_THRESHOLDS trong skin-tone.ts"
          />
        </div>
      )}

      {rows.length > 0 && (
        <div className="mt-6 overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="border-b border-line text-xs text-muted uppercase">
              <tr>
                <th className="py-2 pr-3">Ảnh</th>
                <th className="py-2 pr-3">Vai/eo → AI đoán</th>
                <th className="py-2 pr-3">Dáng đúng là</th>
                <th className="py-2 pr-3">ITA° → AI đoán</th>
                <th className="py-2 pr-3">Tông da đúng là</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-b border-line align-top">
                  <td className="py-2 pr-3">
                    {/* eslint-disable-next-line @next/next/no-img-element -- ảnh blob tạm thời */}
                    <img src={r.url} alt={r.name} className="h-20 w-15 bg-surface object-cover" />
                    <p className="mt-1 max-w-32 truncate text-xs text-subtle" title={r.name}>
                      {r.name}
                    </p>
                  </td>
                  <td className="py-2 pr-3">
                    {r.status === "pending" ? (
                      <Loader2 size={16} className="animate-spin text-muted" />
                    ) : r.body ? (
                      <Measured value={r.body.ratio.toFixed(2)} guess={BODY_SHAPES[r.body.shape].short} ok={!r.trueShape || r.trueShape === r.body.shape} issue={r.body.issue} />
                    ) : (
                      <span className="text-subtle">{r.status === "error" ? "Lỗi đọc ảnh" : "Không đo được"}</span>
                    )}
                  </td>
                  <td className="py-2 pr-3">
                    <LabelSelect options={BODY_SHAPES} value={r.trueShape} onChange={(v) => update(r.id, { trueShape: v })} />
                  </td>
                  <td className="py-2 pr-3">
                    {r.status === "pending" ? (
                      <Loader2 size={16} className="animate-spin text-muted" />
                    ) : r.skin ? (
                      <Measured
                        value={`${Math.round(r.skin.ita)}° · sáng ${r.skin.faceBrightness.toFixed(2)}`}
                        swatch={r.skin.hex}
                        guess={r.skin.tone ? SKIN_TONES[r.skin.tone].short : "Không chắc"}
                        ok={!r.trueTone || r.trueTone === r.skin.tone}
                        issue={r.skin.issue}
                      />
                    ) : (
                      <span className="text-subtle">{r.status === "error" ? "Lỗi đọc ảnh" : "Không đo được"}</span>
                    )}
                  </td>
                  <td className="py-2 pr-3">
                    <LabelSelect options={SKIN_TONES} value={r.trueTone} onChange={(v) => update(r.id, { trueTone: v })} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// Số AI đo + nhóm AI đoán; đã gắn nhãn mà đoán sai thì tô đỏ
function Measured({ value, guess, ok, issue, swatch }: { value: string; guess: string; ok: boolean; issue: string | null; swatch?: string }) {
  return (
    <div>
      <p className="flex items-center gap-2">
        {swatch && <span className="size-3 rounded-full border border-line" style={{ background: swatch }} />}
        <span className="font-mono">{value}</span> → <span className={ok ? "font-bold" : "font-bold text-sale"}>{guess}</span>
      </p>
      {issue && <p className="mt-1 max-w-56 text-xs text-sale">{issue}</p>}
    </div>
  );
}

function LabelSelect<K extends string>({
  options,
  value,
  onChange,
}: {
  options: Record<K, { short: string }>;
  value: K | "";
  onChange: (value: K | "") => void;
}) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value as K | "")} className="input h-9 w-36 text-sm">
      <option value="">— Chưa gắn —</option>
      {(Object.keys(options) as K[]).map((k) => (
        <option key={k} value={k}>
          {options[k].short}
        </option>
      ))}
    </select>
  );
}

function Summary({
  title,
  fit,
  current,
  format,
  names,
  constant,
}: {
  title: string;
  fit: ThresholdFit<string> | null;
  current: readonly [number, number];
  format: (v: number) => string;
  names: Record<string, string>; // khoá theo thứ tự thấp → cao
  constant: string;
}) {
  const [low, mid, high] = Object.values(names);
  const percent = (n: number) => (fit ? `${Math.round((n / fit.total) * 100)}%` : "");
  const ranges = (cuts: readonly [number, number]) => `${low} < ${format(cuts[0])} ≤ ${mid} < ${format(cuts[1])} ≤ ${high}`;
  return (
    <div className="rounded-md border border-line p-4 text-sm">
      <p className="font-bold">{title}</p>
      {!fit ? (
        <p className="mt-2 text-muted">Chưa có ảnh nào được gắn nhãn.</p>
      ) : (
        <>
          <p className="mt-2">
            Ngưỡng hiện tại: <span className="font-mono">{ranges(current)}</span>
            <br />→ đúng <b>{fit.currentCorrect}</b>/{fit.total} ảnh ({percent(fit.currentCorrect)})
          </p>
          <p className="mt-2">
            Ngưỡng đề xuất: <span className="font-mono">{ranges(fit.cuts)}</span>
            <br />→ đúng <b>{fit.correct}</b>/{fit.total} ảnh ({percent(fit.correct)})
          </p>
          {fit.missing.length > 0 && (
            <p className="mt-2 text-xs text-sale">
              Chưa có ảnh nhóm {fit.missing.map((k) => names[k]).join(", ")} → giữ nguyên ngưỡng giáp nhóm đó.
            </p>
          )}
          <p className="mt-2 text-xs text-muted">
            {fit.total < 15
              ? `Mới có ${fit.total} ảnh — cần khoảng 15 ảnh trở lên (đủ cả 3 nhóm) thì ngưỡng đề xuất mới đáng tin.`
              : `Muốn dùng ngưỡng đề xuất: sửa ${constant}.`}
          </p>
        </>
      )}
    </div>
  );
}
