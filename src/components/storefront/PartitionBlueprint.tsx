"use client";
import { useState } from "react";
import { Maximize2, Ruler } from "lucide-react";
import {
  PARTITION_DESK_TOP_MM,
  PARTITION_MODELS,
  dimsText,
  pick,
  roomFit,
  type FabricFinish,
  type PartitionModel,
  type WoodFinish,
} from "@/lib/partition-desk";

// Everything below is in mm and multiplied by the view's own scale when drawn.
// Desk proportions follow the owner's reference configurator.
const PANEL = 40; // partition thickness
const WING = 580; // desktop depth of each arm of the L
const CURVE = 340; // inner corner radius
const CABINET_W = 360;
const CABINET_D = 394;
const CABINET_INSET = 30;
const MONITOR_POS = 290;
const CHAIR_R = 230;
const TOP_THICK = 40;

const VIEW_W = 640;
const CENTER_X = 335; // leaves room for the depth/height pill on the left
const AMBER = "#b45309";
const NAVY = "#1e3a5f";

type T = (th: string, en: string, zh: string) => string;
type View = "top" | "front" | "room";

// One seat, top-down. Origin is the corner where the center partition meets
// the back partition; x runs outward, y toward the open side.
function DeskUnit({
  w,
  d,
  s,
  wood,
  fabric,
}: {
  w: number;
  d: number;
  s: number;
  wood: WoodFinish;
  fabric: FabricFinish;
}) {
  const path = `M 0 0 H ${w * s} V ${WING * s} H ${(WING + CURVE) * s} Q ${WING * s} ${WING * s} ${WING * s} ${(WING + CURVE) * s} V ${d * s} H 0 Z`;
  const cabinetX = (w - CABINET_INSET - CABINET_W) * s;
  const cabinetY = 93 * s;
  const chair = (WING + (w - WING) * 0.42) * s;
  const r = CHAIR_R * s;
  return (
    <>
      <path d={path} fill="#1c1917" fillOpacity="0.07" transform="translate(4, 5)" />
      <path d={path} fill={wood.fill} stroke={wood.stroke} strokeWidth="1.6" strokeLinejoin="round" />
      <path d={path} fill="url(#pd-wood)" />
      <rect x={cabinetX} y={cabinetY} width={CABINET_W * s} height={CABINET_D * s} rx="2" fill="#e5e7eb" stroke="#64748b" strokeDasharray="3 2" />
      <circle cx={cabinetX + 7} cy={cabinetY + 7} r="2" fill="#475569" />
      <rect width={w * s} height={PANEL * s} fill={fabric.fill} stroke={fabric.stroke} />
      <rect x={w * 0.18 * s} y={PANEL * 0.2 * s} width={w * 0.74 * s} height={PANEL * 0.6 * s} fill="url(#pd-glass)" stroke="#0284c7" strokeOpacity="0.5" strokeWidth="0.6" />
      <g transform={`translate(${MONITOR_POS * s}, ${MONITOR_POS * s}) rotate(-45)`}>
        <rect x={-310 * s} y={-20 * s} width={620 * s} height={40 * s} rx="2" fill="#1c1917" />
        <rect x={-215 * s} y={85 * s} width={430 * s} height={150 * s} rx="2" fill="#fafaf9" stroke="#1c1917" />
      </g>
      <g transform={`translate(${chair}, ${chair}) rotate(-45)`}>
        <circle r={r} fill="#ffffff" stroke="#1c1917" strokeWidth="1.3" />
        <path d={`M ${-r * 0.85} ${r * 0.2} Q 0 ${r * 1.15} ${r * 0.85} ${r * 0.2}`} fill="none" stroke="#1c1917" strokeWidth="4" strokeLinecap="round" />
      </g>
    </>
  );
}

// One seat, seen from the open side. dir = 1 runs right from the center
// partition, -1 left.
function FrontUnit({
  x0,
  dir,
  w,
  h,
  floorY,
  s,
  wood,
  fabric,
}: {
  x0: number;
  dir: 1 | -1;
  w: number;
  h: number;
  floorY: number;
  s: number;
  wood: WoodFinish;
  fabric: FabricFinish;
}) {
  const box = (from: number, to: number, low: number, high: number) => ({
    x: dir === 1 ? x0 + from * s : x0 - to * s,
    y: floorY - high * s,
    width: (to - from) * s,
    height: (high - low) * s,
  });
  const under = PARTITION_DESK_TOP_MM - TOP_THICK;
  const cabinet = box(w - CABINET_INSET - CABINET_W, w - CABINET_INSET, 0, under);
  const drawerY = floorY - 530 * s;
  return (
    <>
      <rect {...box(0, w, 0, h)} fill={fabric.fill} stroke={fabric.stroke} strokeWidth="1.2" />
      <rect {...box(60, w - 40, h - 288, h - 40)} rx="1.5" fill="#e0f2fe" stroke="#38bdf8" strokeWidth="1.2" />
      <rect {...box(PANEL / 2, WING, 0, under)} fill="#e5e7eb" stroke="#9ca3af" strokeWidth="1.2" />
      <rect {...cabinet} fill="#e5e7eb" stroke="#9ca3af" strokeWidth="1.2" />
      <line x1={cabinet.x} x2={cabinet.x + cabinet.width} y1={drawerY} y2={drawerY} stroke="#9ca3af" />
      <circle cx={cabinet.x + cabinet.width / 2} cy={floorY - 620 * s} r="2" fill="#475569" />
      <rect {...box(0, w, under, PARTITION_DESK_TOP_MM)} rx="1.5" fill={wood.fill} stroke={wood.stroke} strokeWidth="1.2" />
      <rect {...box(510, 570, PARTITION_DESK_TOP_MM, 810)} fill="#9ca3af" />
      <rect {...box(300, 780, 810, 1080)} rx="2" fill="#1c1917" />
    </>
  );
}

function Pill({ x, y, w, color = AMBER, children }: { x: number; y: number; w: number; color?: string; children: string }) {
  return (
    <>
      <rect x={x - w / 2} y={y - 12} width={w} height="24" rx="12" fill="#ffffff" stroke={color} strokeWidth="1.1" />
      <text x={x} y={y + 4} textAnchor="middle" fontFamily="monospace" fontSize="11" fontWeight="600" fill={color}>
        {children}
      </text>
    </>
  );
}

export function WidthAndSideDims({ left, right, top, bottom, width, side, lift = 0, outset = 0 }: { left: number; right: number; top: number; bottom: number; width: number; side: number; lift?: number; outset?: number }) {
  const guide = { stroke: AMBER, strokeOpacity: 0.45, strokeDasharray: "3 3" };
  const line = { stroke: AMBER, strokeWidth: 1.6, markerStart: "url(#pd-arrow-start)", markerEnd: "url(#pd-arrow-end)" };
  // lift and outset move the lines clear of anything drawn around the product.
  const sideX = left - 46 - outset;
  const widthY = top - 32 - lift;
  return (
    <>
      <line x1={left} y1={top - 6} x2={left} y2={widthY - 10} {...guide} />
      <line x1={right} y1={top - 6} x2={right} y2={widthY - 10} {...guide} />
      <line x1={left + 2} y1={widthY} x2={right - 2} y2={widthY} {...line} />
      <Pill x={(left + right) / 2} y={widthY} w={104}>{`${width} mm`}</Pill>
      <line x1={left - 6} y1={top} x2={sideX - 4} y2={top} {...guide} />
      <line x1={left - 6} y1={bottom} x2={sideX - 4} y2={bottom} {...guide} />
      <line x1={sideX} y1={top + 2} x2={sideX} y2={bottom - 2} {...line} />
      <Pill x={sideX} y={(top + bottom) / 2} w={78}>{`${side} mm`}</Pill>
    </>
  );
}

export function Defs() {
  return (
    <defs>
      <marker id="pd-arrow-start" viewBox="0 0 10 10" refX="2" refY="5" markerWidth="6" markerHeight="6" orient="auto">
        <path d="M10,1 L2,5 L10,9" fill="none" stroke={AMBER} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      </marker>
      <marker id="pd-arrow-end" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
        <path d="M0,1 L8,5 L0,9" fill="none" stroke={AMBER} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      </marker>
      <pattern id="pd-wood" width="14" height="14" patternUnits="userSpaceOnUse">
        <line x1="0" y1="7" x2="14" y2="7" stroke="#000000" strokeOpacity="0.05" />
      </pattern>
      <pattern id="pd-glass" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
        <line x1="0" y1="0" x2="0" y2="8" stroke="#0284c7" strokeOpacity="0.45" strokeWidth="2" />
      </pattern>
    </defs>
  );
}

function TopView({ model, wood, fabric }: { model: PartitionModel; wood: WoodFinish; fabric: FabricFinish }) {
  const { widthMm: w, depthMm: d, layout } = model;
  const s = Math.min(470 / w, 400 / d);
  const top = 66;
  const left = CENTER_X - (w * s) / 2;
  const right = CENTER_X + (w * s) / 2;
  const bottom = top + d * s;
  const midY = layout === "cross" ? (top + bottom) / 2 : top;
  const unitW = layout === "single" ? w : w / 2;
  const unitD = layout === "cross" ? d / 2 : d;
  const originX = layout === "single" ? left : CENTER_X;
  const units: [number, number][] =
    layout === "single"
      ? [[1, 1]]
      : layout === "double"
        ? [[-1, 1], [1, 1]]
        : [[-1, -1], [1, -1], [-1, 1], [1, 1]];
  // Centered on the shared seam; a single desk keeps it inside its own edge.
  const wallX = layout === "single" ? left : CENTER_X - (PANEL * s) / 2;

  return (
    <svg viewBox={`0 0 ${VIEW_W} ${bottom + 30}`} className="w-full h-auto" aria-hidden="true">
      <Defs />
      {units.map(([sx, sy], i) => (
        <g key={i} transform={`translate(${originX}, ${midY}) scale(${sx}, ${sy})`}>
          <DeskUnit w={unitW} d={unitD} s={s} wood={wood} fabric={fabric} />
        </g>
      ))}
      <rect x={wallX} y={top} width={PANEL * s} height={d * s} fill={fabric.fill} stroke={fabric.stroke} />
      {/* Outside the mirrored groups, so the text never comes out reversed */}
      {units.length > 1 &&
        units.map(([sx, sy], i) => (
          <text
            key={i}
            x={originX + sx * 300 * s}
            y={midY + sy * (unitD * s - 14) + 4}
            textAnchor="middle"
            fontFamily="monospace"
            fontSize="11"
            fontWeight="700"
            fill={wood.label}
          >
            {`S${i + 1}`}
          </text>
        ))}
      <WidthAndSideDims left={left} right={right} top={top} bottom={bottom} width={w} side={d} />
    </svg>
  );
}

function FrontView({ model, wood, fabric }: { model: PartitionModel; wood: WoodFinish; fabric: FabricFinish }) {
  const { widthMm: w, heightMm: h, layout } = model;
  const s = Math.min(470 / w, 290 / h);
  const top = 66;
  const floorY = top + h * s;
  const left = CENTER_X - (w * s) / 2;
  const right = CENTER_X + (w * s) / 2;
  const unit = { h, floorY, s, wood, fabric };
  const deskTopY = floorY - PARTITION_DESK_TOP_MM * s;

  return (
    <svg viewBox={`0 0 ${VIEW_W} ${floorY + 26}`} className="w-full h-auto" aria-hidden="true">
      <Defs />
      <line x1="40" y1={floorY} x2={VIEW_W - 16} y2={floorY} stroke="#1c1917" strokeWidth="2" />
      {layout === "single" ? (
        <FrontUnit x0={left} dir={1} w={w} {...unit} />
      ) : (
        <>
          <FrontUnit x0={CENTER_X} dir={-1} w={w / 2} {...unit} />
          <FrontUnit x0={CENTER_X} dir={1} w={w / 2} {...unit} />
        </>
      )}
      <rect
        x={layout === "single" ? left : CENTER_X - (PANEL * s) / 2}
        y={top}
        width={PANEL * s}
        height={h * s}
        fill={fabric.fill}
        stroke={fabric.stroke}
      />
      <WidthAndSideDims left={left} right={right} top={top} bottom={floorY} width={w} side={h} />
      <line x1={right + 32} y1={deskTopY} x2={right + 32} y2={floorY} stroke={NAVY} strokeWidth="1.6" />
      <Pill x={right + 32} y={(deskTopY + floorY) / 2} w={64} color={NAVY}>{`${PARTITION_DESK_TOP_MM} mm`}</Pill>
    </svg>
  );
}

function RoomFit({ model, t }: { model: PartitionModel; t: T }) {
  return (
    <div className="p-4 sm:p-6 space-y-4">
      <div>
        <p className="text-sm font-semibold text-[#1A1A1A]">
          {t("พื้นที่ห้องขั้นต่ำที่แนะนำ", "Recommended room size", "建议房间尺寸")}
        </p>
        <p className="text-xs text-[#6B6B6B] mt-0.5">
          {t(
            "เผื่อระยะเลื่อนเก้าอี้และทางเดินรอบชุดโต๊ะ 900–1200 mm ต่อด้าน",
            "Allows 900–1200 mm per side for chairs and walkways.",
            "每侧预留900–1200毫米用于拉椅和走动。"
          )}
        </p>
      </div>
      <div className="overflow-x-auto rounded-xl border border-[#E8E5E0]">
        <table className="w-full text-left text-xs whitespace-nowrap">
          <thead>
            <tr className="bg-[#F8F7F5] border-b border-[#E8E5E0] text-[#6B6B6B]">
              <th className="py-2.5 px-3 font-semibold">{t("รุ่น", "Model", "型号")}</th>
              <th className="py-2.5 px-3 font-semibold">{t("ที่นั่ง", "Seats", "座位")}</th>
              <th className="py-2.5 px-3 font-semibold">{t("ขั้นต่ำ (mm)", "Minimum (mm)", "最小 (mm)")}</th>
              <th className="py-2.5 px-3 font-semibold">{t("สบาย (mm)", "Comfortable (mm)", "舒适 (mm)")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E8E5E0]">
            {PARTITION_MODELS.map((m) => {
              const room = roomFit(m);
              const active = m.id === model.id;
              return (
                <tr key={m.id} className={active ? "bg-[#fef3c7]/50 font-semibold" : "bg-white"}>
                  <td className="py-2.5 px-3 text-[#1A1A1A]">
                    {m.id}
                    {active && (
                      <span className="ml-1.5 text-[10px] px-1.5 py-0.5 rounded bg-[#b45309] text-white">
                        {t("กำลังดู", "Viewing", "正在查看")}
                      </span>
                    )}
                  </td>
                  <td className="py-2.5 px-3 text-[#6B6B6B]">{m.seats}</td>
                  <td className="py-2.5 px-3 font-mono text-[#1e3a5f]">{`${room.minW} × ${room.minD}`}</td>
                  <td className="py-2.5 px-3 font-mono text-[#1A1A1A]">{`${room.comfortW} × ${room.comfortD}`}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function PartitionBlueprint({
  model,
  wood,
  fabric,
  t,
}: {
  model: PartitionModel;
  wood: WoodFinish;
  fabric: FabricFinish;
  t: T;
}) {
  const [view, setView] = useState<View>("top");
  const room = roomFit(model);
  const tabs: { id: View; label: string }[] = [
    { id: "top", label: t("แปลนบน", "Top-Down", "俯视图") },
    { id: "front", label: t("ด้านหน้า", "Front", "正视图") },
    { id: "room", label: t("พื้นที่ห้อง", "Room Fit", "房间空间") },
  ];

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-[#E8E5E0] overflow-hidden bg-white">
        <div className="px-4 py-2.5 border-b border-[#E8E5E0] flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex p-0.5 rounded-full bg-[#F1F0EC] border border-[#E8E5E0]">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                aria-pressed={view === tab.id}
                onClick={() => setView(tab.id)}
                className={`px-3 py-1 rounded-full text-[11px] font-semibold transition-colors ${
                  view === tab.id ? "bg-[#1A1A1A] text-white" : "text-[#6B6B6B] hover:text-[#1A1A1A]"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <span className="px-2 py-0.5 rounded bg-[#F8F7F5] border border-[#E8E5E0] text-[#1A1A1A] text-[11px] font-mono font-medium">
            {dimsText(model)}
          </span>
        </div>

        {view === "room" ? (
          <RoomFit model={model} t={t} />
        ) : (
          <div
            className="p-3 sm:p-5"
            style={{
              backgroundColor: "#F8F7F5",
              backgroundImage: "radial-gradient(#D6D3D1 1.1px, transparent 1.1px)",
              backgroundSize: "18px 18px",
            }}
          >
            {view === "top" ? (
              <TopView model={model} wood={wood} fabric={fabric} />
            ) : (
              <FrontView model={model} wood={wood} fabric={fabric} />
            )}
          </div>
        )}

        {view !== "room" && (
          <div className="px-4 sm:px-6 py-2.5 border-t border-[#E8E5E0] flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[#6B6B6B]">
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-1.5 rounded-sm bg-[#b45309]" />
              {t("เส้นบอกขนาด (mm)", "Dimensions (mm)", "尺寸标注 (mm)")}
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-1.5 rounded-sm bg-[#bae6fd] border border-[#0284c7]" />
              {t("พาร์ทิชั่น + กระจก", "Partition + glass", "屏风 + 玻璃")}
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full border border-[#1c1917] bg-white" />
              {t("เก้าอี้และจอ ใช้เทียบขนาด ไม่รวมในชุด", "Chair and monitor for scale, not included", "椅子和显示器仅供比例参考，不含在内")}
            </span>
          </div>
        )}
      </div>

      {view !== "room" && (
        <div className="bg-[#F8F7F5] rounded-xl border border-[#E8E5E0] p-3.5 flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-white border border-[#E8E5E0] flex items-center justify-center text-[#b45309] shrink-0">
            {view === "top" ? <Maximize2 size={15} /> : <Ruler size={15} />}
          </div>
          <div className="flex-1 flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-[10px] text-[#6B6B6B]">
                {view === "top"
                  ? t("ห้องแนะนำขั้นต่ำ", "Recommended minimum room", "建议最小房间")
                  : t("ความสูงท็อปโต๊ะ / พาร์ทิชั่น", "Desktop / partition height", "桌面 / 屏风高度")}
              </p>
              <p className="font-mono font-semibold text-[#1A1A1A] mt-0.5">
                {view === "top" ? `${room.minW / 10} × ${room.minD / 10} cm` : `${PARTITION_DESK_TOP_MM} / ${model.heightMm} mm`}
              </p>
            </div>
            {view === "top" && (
              <p className="text-[11px] text-[#6B6B6B]">
                {t("เผื่อทางเดินด้านละ 90 ซม.", "Allows 90 cm on each side.", "每侧预留90厘米。")}
              </p>
            )}
          </div>
        </div>
      )}
      <span className="sr-only">{`${model.id} ${pick(model.title, t)}`}</span>
    </div>
  );
}
