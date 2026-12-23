"use client";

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

// Fixed-scale reference furniture, drawn at their real-world size (mm) so
// they shrink/grow correctly relative to the desk as its size changes —
// giving an at-a-glance sense of scale a bare number doesn't.
const MONITOR_W = 620;
const KEYBOARD_W = 430;
const KEYBOARD_D = 150;
const CHAIR_R = 230;

export function SizeBlueprint({
  sizes,
  activeIndex,
  hasReturn,
  side,
  t,
}: {
  sizes: BlueprintSize[];
  activeIndex: number;
  hasReturn: boolean;
  side: "left" | "right";
  t: (th: string, en: string, zh: string) => string;
}) {
  const active = sizes[activeIndex] ?? sizes[0];
  if (!active) return null;
  const maxWidthMm = Math.max(...sizes.map((s) => s.widthMm));

  const VIEW_W = 640;
  const VIEW_H = 400;
  const TOP_Y = 96;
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

  // ~120cm clearance on top of the footprint, a generic ergonomic rule of
  // thumb (desk + chair pull-back) — not a spec for this specific product.
  const minRoomWCm = Math.round((active.widthMm + 1200) / 10);
  const minRoomDCm = Math.round(((hasReturn ? active.depthMm : mainDepthMm) + 1200) / 10);

  return (
    <div className="space-y-4">
      <div className="bg-[#F8F7F5] rounded-xl border border-[#E8E5E0] overflow-hidden">
        <svg viewBox={`0 0 ${VIEW_W} ${VIEW_H}`} className="w-full h-auto" aria-hidden="true">
          <defs>
            <pattern id="sb-wood" width="10" height="10" patternUnits="userSpaceOnUse">
              <line x1="0" y1="5" x2="10" y2="5" stroke="#000" strokeOpacity="0.05" strokeWidth="1" />
            </pattern>
          </defs>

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
          </g>

          {/* Monitor + keyboard (fixed scale) */}
          <g style={{ transition: "transform 0.35s ease" }} transform={`translate(${mainWorkCenterX}, ${TOP_Y + dMainPx * 0.42})`}>
            <rect x={-monitorWPx / 2} y={-6} width={monitorWPx} height={12} rx="2" fill="#1c1917" stroke="#57534e" strokeWidth="1" />
            <rect x={-keyboardWPx / 2} y={14} width={keyboardWPx} height={keyboardDPx} rx="2" fill="#fafaf9" stroke="#1c1917" strokeWidth="1.2" />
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
            <line x1={leftX} y1={TOP_Y - 14} x2={leftX} y2={TOP_Y - 34} stroke="#b45309" strokeOpacity="0.4" strokeWidth="1" strokeDasharray="3 3" />
            <line x1={rightX} y1={TOP_Y - 14} x2={rightX} y2={TOP_Y - 34} stroke="#b45309" strokeOpacity="0.4" strokeWidth="1" strokeDasharray="3 3" />
            <line x1={leftX + 2} y1={TOP_Y - 24} x2={rightX - 2} y2={TOP_Y - 24} stroke="#b45309" strokeWidth="1.6" />
            <rect x={CENTER_X - 58} y={TOP_Y - 37} width="116" height="24" rx="12" fill="#ffffff" stroke="#b45309" strokeWidth="1" />
            <text x={CENTER_X} y={TOP_Y - 24} textAnchor="middle" dominantBaseline="middle" fontSize="11" fontFamily="monospace" fontWeight="600" fill="#b45309">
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
              y1={TOP_Y + 2}
              x2={(isRight ? rightX : leftX) + (isRight ? 28 : -28)}
              y2={(hasReturn ? retBottomY : mainBottomY) - 2}
              stroke="#78716c"
              strokeWidth="1.4"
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

      <div className="bg-[#F8F7F5] rounded-xl border border-[#E8E5E0] p-3.5 flex items-center justify-between gap-3">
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
  );
}
