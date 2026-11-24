import type { Metadata } from "next";
import { Breadcrumb } from "@/components/Breadcrumb";
import { CalibrationTool } from "@/features/stylist/CalibrationTool";

// Trang dành cho người làm dự án (không có trên menu): chạy AI Stylist trên nhiều ảnh, so với nhãn đúng,
// tìm ngưỡng tốt nhất và xuất bảng kết quả cho báo cáo — PLAN.md B6.
export const metadata: Metadata = { title: "Hiệu chỉnh AI Stylist", robots: { index: false } };

export default function CalibratePage() {
  return (
    <div className="container-shop">
      <Breadcrumb items={[{ label: "Phòng thử", href: "/try-on" }, { label: "Hiệu chỉnh AI Stylist" }]} />
      <h1 className="section-title mt-8">Hiệu chỉnh AI Stylist</h1>
      <CalibrationTool />
    </div>
  );
}
