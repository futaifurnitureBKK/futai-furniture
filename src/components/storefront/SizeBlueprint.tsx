"use client";
import { Maximize2 } from "lucide-react";

export interface BlueprintSize {
  raw: string;
  widthMm: number;
  depthMm: number;
  heightMm: number;
}

// Pulls width/depth/height out of a dimensions string like
// "2000xD1800xH750 mm" or "120x60x75 cm" regardless of the D/H prefixes,
// spacing, or where in a longer string it sits. Normalizes everything to mm
// so differently-unit sizes still scale correctly against each other.
export function parseSizeDims(raw: string): BlueprintSize | null {
  const m = raw.match(/(\d+(?:\.\d+)?)\s*x\s*d?\s*(\d+(?:\.\d+)?)\s*x\s*h?\s*(\d+(?:\.\d+)?)\s*([a-zA-Z]*)/i);
  if (!m) return null;
  const unit = (m[4] || "mm").toLowerCase();
  const scale = unit.startsWith("cm") ? 10 : 1;
  return {
    raw,
    widthMm: parseFloat(m[1]) * scale,
    depthMm: parseFloat(m[2]) * scale,
    heightMm: parseFloat(m[3]) * scale,
  };
}

// Formats a width like the reference design's size picker: "5'11"" —
// feet-and-inches as the bold headline, cm as the subdued detail line.
export function mmToFeetInches(mm: number): string {
  const totalInches = mm / 25.4;
  let feet = Math.floor(totalInches / 12);
  let inches = Math.round(totalInches % 12);
  if (inches === 12) {
    feet += 1;
    inches = 0;
  }
  return `${feet}'${inches}"`;
}

// Fixed-scale reference furniture, drawn at their real-world size (mm) so
// they shrink/grow correctly relative to the desk as its size changes —
// giving an at-a-glance sense of scale a bare number doesn't.
const MONITOR_W = 620;
const KEYBOARD_W = 430;
const KEYBOARD_D = 150;
const CHAIR_R = 230;
const MUG_R = 45;

export function SizeBlueprint({
  sizes,
  activeIndex,
  hasReturn,
  side,
  orientationLabel,
  t,
}: {
  sizes: BlueprintSize[];
  activeIndex: number;
  hasReturn: boolean;
  side: "left" | "right";
  orientationLabel?: string;
  t: (th: string, en: string, zh: string) => string;
}) {
  const active = sizes[activeIndex] ?? sizes[0];
  if (!active) return null;
  const maxWidthMm = Math.max(...sizes.map((s) => s.widthMm));

  const VIEW_W = 640;
  const VIEW_H = 420;
  const TOP_Y = 100;
  const CENTER_X = VIEW_W / 2;
  const pxPerMm = (VIEW_W * 0.74) / maxWidthMm;

  const wPx = active.widthMm * pxPerMm;
  const mainDepthMm = hasReturn ? Math.min(active.depthMm, active.widthMm * 0.45) : active.depthMm;
  const dMainPx = mainDepthMm * pxPerMm;
  const dReturnPx = active.depthMm * pxPerMm;
  const retWMm = Math.min(active.depthMm * 0.38, 700);
  const retWPx = retWMm * pxPerMm;

  const leftX = CENTER_X - wPx / 2;
  const rightX = CENTER_X + wPx / 2;
  const mainBottomY = TOP_Y + dMainPx;
  const retBottomY = TOP_Y + dReturnPx;
  const isRight = side === "right";

  let pathD: string;
  if (!hasReturn) {
    pathD = `M ${leftX} ${TOP_Y} H ${rightX} V ${mainBottomY} H ${leftX} Z`;
  } else if (isRight) {
    pathD = `M ${leftX} ${TOP_Y} H ${rightX} V ${retBottomY} H ${rightX - retWPx} V ${mainBottomY} H ${leftX} Z`;
  } else {
    pathD = `M ${leftX} ${TOP_Y} H ${rightX} V ${mainBottomY} H ${leftX + retWPx} V ${retBottomY} H ${leftX} Z`;
  }

  const mainWorkCenterX = hasReturn
    ? isRight
      ? (leftX + (rightX - retWPx)) / 2
      : (leftX + retWPx + rightX) / 2
    : CENTER_X;

  const monitorWPx = MONITOR_W * pxPerMm;
  const keyboardWPx = KEYBOARD_W * pxPerMm;
  const keyboardDPx = KEYBOARD_D * pxPerMm;
  const chairRPx = CHAIR_R * pxPerMm;
  const mugRPx = MUG_R * pxPerMm;
  const mugX = isRight ? leftX + chairRPx * 1.4 : rightX - chairRPx * 1.4;

  // ~120cm clearance on top of the footprint, a generic ergonomic rule of
  // thumb (desk + chair pull-back) — not a spec for this specific product.
  const minRoomWCm = Math.round((active.widthMm + 1200) / 10);
  const minRoomDCm = Math.round(((hasReturn ? active.depthMm : mainDepthMm) + 1200) / 10);
  const cmPerPx = (1 / pxPerMm) * 10;

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-[#E8E5E0] overflow-hidden bg-white">
        {/* Toolbar */}
        <div className="px-4 py-2.5 bg-white/80 border-b border-[#E8E5E0] flex flex-wrap items-center justify-between gap-2">
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#6B6B6B]">
            {t("แปลนบน", "Top-Down Plan", "俯视平面图")}
          </p>
          <div className="flex items-center gap-2 text-[11px] font-mono">
            <span className="px-2 py-0.5 rounded bg-[#F8F7F5] border border-[#E8E5E0] text-[#1A1A1A] font-medium">
              {Math.round(active.widthMm)} × {Math.round(hasReturn ? active.depthMm : mainDepthMm)} mm
            </span>
            {hasReturn && orientationLabel && (
              <span className="px-2 py-0.5 rounded bg-[#C9A876]/15 text-[#7a6040] font-medium">{orientationLabel}</span>
            )}
          </div>
        </div>

        {/* Dot-grid canvas */}
        <div
          className="relative p-4 sm:p-6"
          style={{
            backgroundColor: "#F8F7F5",
            backgroundImage: "radial-gradient(#D6D3D1 1.1px, transparent 1.1px)",
            backgroundSize: "18px 18px",
          }}
        >
          <svg viewBox={`0 0 ${VIEW_W} ${VIEW_H}`} className="w-full h-auto" aria-hidden="true">
            <defs>
              <pattern id="sb-wood" width="10" height="10" patternUnits="userSpaceOnUse">
                <line x1="0" y1="5" x2="10" y2="5" stroke="#000" strokeOpacity="0.05" strokeWidth="1" />
              </pattern>
              <marker id="sb-arrow-start" viewBox="0 0 10 10" refX="2" refY="5" markerWidth="6" markerHeight="6" orient="auto">
                <path d="M10,1 L2,5 L10,9" fill="none" stroke="#b45309" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
              </marker>
              <marker id="sb-arrow-end" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
                <path d="M0,1 L8,5 L0,9" fill="none" stroke="#b45309" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
              </marker>
            </defs>

            {/* Floor shadow */}
            <path d={pathD} fill="#1c1917" fillOpacity="0.08" transform="translate(6, 8)" style={{ transition: "d 0.35s ease" }} />

            {/* Desk shape */}
            <path d={pathD} fill="#4b5563" stroke="#1c1917" strokeWidth="2" strokeLinejoin="round" style={{ transition: "d 0.35s ease" }} />
            <path d={pathD} fill="url(#sb-wood)" style={{ transition: "d 0.35s ease" }} />

            {/* Chair (fixed scale) */}
            <g style={{ transition: "transform 0.35s ease" }} transform={`translate(${mainWorkCenterX}, ${mainBottomY + chairRPx + 18})`}>
              <ellipse cx="0" cy="8" rx={chairRPx * 1.15} ry={chairRPx * 0.9} fill="#1c1917" fillOpacity="0.06" />
              <rect x={-chairRPx} y={-chairRPx * 0.7} width={chairRPx * 2} height={chairRPx * 1.5} rx={chairRPx * 0.4} fill="#ffffff" stroke="#1c1917" strokeWidth="1.6" />
              <path
                d={`M ${-chairRPx * 0.9},${chairRPx * 0.65} C ${-chairRPx * 0.5},${chairRPx * 1.1} ${chairRPx * 0.5},${chairRPx * 1.1} ${chairRPx * 0.9},${chairRPx * 0.65} L ${chairRPx * 0.85},${chairRPx * 0.95} C ${chairRPx * 0.4},${chairRPx * 1.3} ${-chairRPx * 0.4},${chairRPx * 1.3} ${-chairRPx * 0.85},${chairRPx * 0.95} Z`}
                fill="#1c1917"
              />
              <text x="0" y={chairRPx * 1.75} textAnchor="middle" fontSize="9.5" fontWeight="500" fill="#78716c">
                {t("เก้าอี้ (สเกลคงที่)", "Chair (fixed scale)", "椅子（固定比例）")}
              </text>
            </g>

            {/* Monitor + keyboard + mouse (fixed scale) */}
            <g style={{ transition: "transform 0.35s ease" }} transform={`translate(${mainWorkCenterX}, ${TOP_Y + dMainPx * 0.4})`}>
              <rect x={-monitorWPx / 2} y={-6} width={monitorWPx} height={12} rx="2" fill="#1c1917" stroke="#57534e" strokeWidth="1" />
              <text x="0" y="-12" textAnchor="middle" fontSize="9" fill="#ffffff" fillOpacity="0.85">
                27&quot; {t("จอ", "Monitor", "显示器")}
              </text>
              <rect x={-keyboardWPx / 2} y={14} width={keyboardWPx} height={keyboardDPx} rx="2" fill="#fafaf9" stroke="#1c1917" strokeWidth="1.2" />
              <rect x={keyboardWPx / 2 + 10} y={16} width={keyboardDPx * 0.6} height={keyboardDPx * 0.85} rx={keyboardDPx * 0.3} fill="#fafaf9" stroke="#1c1917" strokeWidth="1.2" />
            </g>

            {/* Mug (fixed scale) */}
            <g style={{ transition: "transform 0.35s ease" }} transform={`translate(${mugX}, ${TOP_Y + dMainPx * 0.65})`}>
              <circle cx="0" cy="0" r={mugRPx} fill="#fafaf9" stroke="#1c1917" strokeWidth="1.2" />
              <circle cx="0" cy="0" r={mugRPx * 0.68} fill="#78350f" />
            </g>

            {/* Return cabinet label */}
            {hasReturn && (
              <text
                x={isRight ? rightX - retWPx / 2 : leftX + retWPx / 2}
                y={(mainBottomY + retBottomY) / 2 + 36}
                textAnchor="middle"
                fontSize="10"
                fontWeight="600"
                fill="#ffffff"
                fillOpacity="0.85"
                style={{ transition: "x 0.35s ease, y 0.35s ease" }}
              >
                {t("ตู้ข้าง", "Return", "侧柜")}
              </text>
            )}

            {/* Width dimension */}
            <g style={{ transition: "all 0.35s ease" }}>
              <line x1={leftX} y1={TOP_Y - 14} x2={leftX} y2={TOP_Y - 38} stroke="#b45309" strokeOpacity="0.4" strokeWidth="1" strokeDasharray="3 3" />
              <line x1={rightX} y1={TOP_Y - 14} x2={rightX} y2={TOP_Y - 38} stroke="#b45309" strokeOpacity="0.4" strokeWidth="1" strokeDasharray="3 3" />
              <line
                x1={leftX + 4}
                y1={TOP_Y - 28}
                x2={rightX - 4}
                y2={TOP_Y - 28}
                stroke="#b45309"
                strokeWidth="1.6"
                markerStart="url(#sb-arrow-start)"
                markerEnd="url(#sb-arrow-end)"
              />
              <rect x={CENTER_X - 58} y={TOP_Y - 41} width="116" height="24" rx="12" fill="#ffffff" stroke="#b45309" strokeWidth="1" />
              <text x={CENTER_X} y={TOP_Y - 28} textAnchor="middle" dominantBaseline="middle" fontSize="11" fontFamily="monospace" fontWeight="600" fill="#b45309">
                {Math.round(active.widthMm)} mm
              </text>
            </g>

            {/* Depth dimension (return side if applicable, else main depth) */}
            <g style={{ transition: "all 0.35s ease" }}>
              <line
                x1={isRight ? rightX + 10 : leftX - 10}
                y1={TOP_Y}
                x2={(isRight ? rightX : leftX) + (isRight ? 34 : -34)}
                y2={TOP_Y}
                stroke="#78716c"
                strokeOpacity="0.4"
                strokeWidth="1"
                strokeDasharray="3 3"
              />
              <line
                x1={isRight ? rightX + 10 : leftX - 10}
                y1={hasReturn ? retBottomY : mainBottomY}
                x2={(isRight ? rightX : leftX) + (isRight ? 34 : -34)}
                y2={hasReturn ? retBottomY : mainBottomY}
                stroke="#78716c"
                strokeOpacity="0.4"
                strokeWidth="1"
                strokeDasharray="3 3"
              />
              <line
                x1={(isRight ? rightX : leftX) + (isRight ? 28 : -28)}
                y1={TOP_Y + 4}
                x2={(isRight ? rightX : leftX) + (isRight ? 28 : -28)}
                y2={(hasReturn ? retBottomY : mainBottomY) - 4}
                stroke="#78716c"
                strokeWidth="1.4"
                markerStart="url(#sb-arrow-start)"
                markerEnd="url(#sb-arrow-end)"
              />
              <rect
                x={(isRight ? rightX : leftX) + (isRight ? 6 : -72)}
                y={(TOP_Y + (hasReturn ? retBottomY : mainBottomY)) / 2 - 11}
                width="66"
                height="22"
                rx="11"
                fill="#ffffff"
                stroke="#d6d3d1"
                strokeWidth="1"
              />
              <text
                x={(isRight ? rightX : leftX) + (isRight ? 39 : -39)}
                y={(TOP_Y + (hasReturn ? retBottomY : mainBottomY)) / 2}
                textAnchor="middle"
                dominantBaseline="middle"
                fontSize="10.5"
                fontFamily="monospace"
                fontWeight="500"
                fill="#57534e"
              >
                {Math.round(hasReturn ? active.depthMm : mainDepthMm)} mm
              </text>
            </g>
          </svg>
        </div>

        {/* Legend footer */}
        <div className="px-4 sm:px-6 py-2.5 bg-white/80 border-t border-[#E8E5E0] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#6B6B6B]">
          <div className="flex items-center gap-4 flex-wrap">
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#b45309] inline-block" />
              {t("เส้นบอกขนาดจริง", "Real dimensions", "真实尺寸标注")}
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full border border-[#1c1917] bg-white inline-block" />
              {t("วัตถุอ้างอิงสเกลคงที่", "Fixed-scale reference", "固定比例参照物")}
            </span>
          </div>
          <span className="font-mono text-[10px]">1 cm ≈ {cmPerPx.toFixed(2)} px</span>
        </div>
      </div>

      <div className="bg-[#F8F7F5] rounded-xl border border-[#E8E5E0] p-3.5 flex items-center gap-3">
        <div className="w-8 h-8 rounded-lg bg-white border border-[#E8E5E0] flex items-center justify-center text-[#b45309] shrink-0">
          <Maximize2 size={15} />
        </div>
        <div className="flex-1 flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-[10px] text-[#6B6B6B] uppercase tracking-wider">
              {t("พื้นที่แนะนำขั้นต่ำ (ประมาณ)", "Suggested min. space (approx.)", "建议最小空间（约）")}
            </p>
            <p className="font-mono font-semibold text-[#1A1A1A] mt-0.5">
              {minRoomWCm} × {minRoomDCm} cm
            </p>
          </div>
          <p className="text-[11px] text-[#6B6B6B] text-right max-w-[55%]">
            {t("เผื่อระยะเดินและดึงเก้าอี้ด้านหลังราว 120 ซม.", "Allows ~120cm clearance for walking and pulling out the chair.", "预留约120厘米的走动和拉椅空间。")}
          </p>
        </div>
      </div>
    </div>
  );
}
