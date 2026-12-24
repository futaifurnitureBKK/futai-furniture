"use client";
import { LayoutGrid, ArrowLeft } from "lucide-react";

// Illustrative only — DP2820-X2 has no real SKU, photo, or price. Four
// identical corner-desk modules (the same curved-corner shape confirmed
// against the real DP1420/DP2820 product photos, reused here at a fixed
// schematic scale rather than any product's real dimensions) arranged in
// a pinwheel, each rotated 90° from the last, backs meeting at a shared
// center partition — showing that 2× real DP2820 units can be joined
// corner-to-corner into a 4-seat cross, without claiming this is a
// purchasable product in its own right.
const WING_DEPTH_RATIO = 580 / 1420;
const CURVE_RADIUS_RATIO = 340 / 1420;
const MODULE_SIZE = 150;
const CANVAS_SIZE = 340;

export function ConceptCrossBlueprint({
  onBack,
  t,
}: {
  onBack: () => void;
  t: (th: string, en: string, zh: string) => string;
}) {
  const wingD = MODULE_SIZE * WING_DEPTH_RATIO;
  const curveR = Math.min(MODULE_SIZE * CURVE_RADIUS_RATIO, MODULE_SIZE - wingD - 8);
  const path = `M 0 0 L ${MODULE_SIZE} 0 L ${MODULE_SIZE} ${wingD} L ${wingD + curveR} ${wingD} Q ${wingD} ${wingD} ${wingD} ${wingD + curveR} L ${wingD} ${MODULE_SIZE} L 0 ${MODULE_SIZE} Z`;
  const chairLocal = wingD + (MODULE_SIZE - wingD) * 0.42;
  const center = CANVAS_SIZE / 2;

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-dashed border-[#C9A876] overflow-hidden bg-white">
        <div className="px-4 py-2.5 bg-[#FBF8F2] border-b border-[#C9A876]/40 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <LayoutGrid size={14} className="text-[#C9A876]" />
            <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#8a6d3b]">
              {t("แนวคิดจัดวาง · ไม่ใช่สินค้าจริง", "Layout idea · not a real product", "布局方案 · 非真实商品")}
            </span>
          </div>
          <button
            type="button"
            onClick={onBack}
            className="flex items-center gap-1 text-[11px] font-semibold text-[#6B6B6B] hover:text-[#1A1A1A]"
          >
            <ArrowLeft size={12} />
            {t("กลับไปแผนผังจริง", "Back to real blueprint", "返回真实尺寸图")}
          </button>
        </div>

        <div
          className="relative p-4 sm:p-6"
          style={{
            backgroundColor: "#F8F7F5",
            backgroundImage: "radial-gradient(#D6D3D1 1.1px, transparent 1.1px)",
            backgroundSize: "18px 18px",
          }}
        >
          <svg viewBox={`0 0 ${CANVAS_SIZE} ${CANVAS_SIZE}`} className="w-full h-auto" aria-hidden="true">
            <g transform={`translate(${center}, ${center})`}>
              {[0, 90, 180, 270].map((angle) => (
                <g key={angle} transform={`rotate(${angle})`}>
                  <path d={path} fill="#e9d8b4" stroke="#8c7148" strokeWidth="1.6" strokeLinejoin="round" />
                  <rect x={wingD * 0.15} y="2" width={MODULE_SIZE - wingD * 0.15 - 6} height="9" rx="2" fill="#f4f3ef" stroke="#44403c" strokeWidth="1" />
                  <circle cx={chairLocal} cy={chairLocal} r="13" fill="#ffffff" stroke="#44403c" strokeWidth="1.3" />
                </g>
              ))}
              <line x1={-20} y1="0" x2="20" y2="0" stroke="#9fb4c2" strokeWidth="7" strokeLinecap="round" />
              <line x1="0" y1={-20} x2="0" y2="20" stroke="#9fb4c2" strokeWidth="7" strokeLinecap="round" />
            </g>
          </svg>
        </div>

        <div className="px-4 sm:px-6 py-2.5 bg-[#FBF8F2] border-t border-[#C9A876]/40 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#6B6B6B]">
          <span>{t("DP2820 × 2 ชุด วางชนมุมเป็นรูปกากบาท", "2× DP2820 units joined corner-to-corner", "两套DP2820十字形拼接")}</span>
          <span className="px-2 py-0.5 rounded bg-white border border-[#E8E5E0] text-[#1A1A1A] font-mono font-medium">
            ~2820 × 2820 mm
          </span>
        </div>
      </div>

      <div className="bg-[#FBF8F2] rounded-xl border border-dashed border-[#C9A876]/60 p-3.5 flex items-center gap-3">
        <div className="w-8 h-8 rounded-lg bg-white border border-[#E8E5E0] flex items-center justify-center text-[#C9A876] shrink-0">
          <LayoutGrid size={15} />
        </div>
        <p className="text-[11px] text-[#6B6B6B] flex-1">
          {t(
            "แผนผังนี้เป็นแนวคิดจัดวางเท่านั้น ไม่ใช่สินค้าชิ้นเดียวและไม่มี SKU แยก — ประกอบจาก DP2820 จำนวน 2 ชุด วางชนมุมกัน กรุณาขอใบเสนอราคาแยกเป็น DP2820 x2",
            "This diagram is a layout idea only — not a single product, no separate SKU. It's built from 2× DP2820 units joined at the corner. Please request a quote as 2× DP2820.",
            "此图仅为布局方案，非单一商品，无独立SKU——由2套DP2820拼接而成。请按2套DP2820单独报价。"
          )}
        </p>
      </div>
    </div>
  );
}
