"use client";
import { useState } from "react";
import { Maximize2, Ruler } from "lucide-react";

export interface BlueprintSize {
  raw: string;
  widthMm: number;
  depthMm: number;
  heightMm: number;
}

// Pulls width/depth/height out of a dimensions string like
// "2000xD1800xH750 mm", "120x60x75 cm", or "1420*1420*1100MM" (admins type
// both "x" and "*" as the multiplication sign) regardless of the D/H
// prefixes, spacing, or where in a longer string it sits. Normalizes
// everything to mm so differently-unit sizes still scale correctly.
export function parseSizeDims(raw: string): BlueprintSize | null {
  const m = raw.match(/(\d+(?:\.\d+)?)\s*[x*]\s*d?\s*(\d+(?:\.\d+)?)\s*[x*]\s*h?\s*(\d+(?:\.\d+)?)\s*([a-zA-Z]*)/i);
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
  seats = 1,
  hasPartition = false,
  cornerDesk = false,
  t,
}: {
  sizes: BlueprintSize[];
  activeIndex: number;
  hasReturn: boolean;
  side: "left" | "right";
  orientationLabel?: string;
  // Real seat count (parsed from the product's own name, e.g. "2 ที่นั่ง") —
  // a shared partition desk's width is split into this many identical
  // work modules instead of drawing just one person's setup on the whole
  // footprint, which would misrepresent a 2+ seat product as a 1-seat one.
  seats?: number;
  // Whether to draw the partition-wall strip along the back edge — real
  // for this product (it's literally a "โต๊ะพาร์ทิชั่น"/partition desk),
  // not shown for product types that don't have one (e.g. a plain desk).
  hasPartition?: boolean;
  // Real product photos confirm these partition desks are genuinely
  // L-shaped corner cubicles (curved inner corner, pedestal cabinet) —
  // not plain rectangles. Draws that shape per seat module instead of a
  // flat box. Independent of `hasReturn` (the sharp-corner return-wing
  // layout used by desks with an admin-configured orientation picker).
  cornerDesk?: boolean;
  t: (th: string, en: string, zh: string) => string;
}) {
  const [view, setView] = useState<"top" | "front">("top");
  const active = sizes[activeIndex] ?? sizes[0];
  if (!active) return null;
  const maxWidthMm = Math.max(...sizes.map((s) => s.widthMm));
  const maxDepthMm = Math.max(...sizes.map((s) => s.depthMm));
  const maxHeightMm = Math.max(...sizes.map((s) => s.heightMm));

  const VIEW_W = 640;
  const TOP_Y = 100;
  const CENTER_X = VIEW_W / 2;
  const pxPerMm = (VIEW_W * 0.74) / maxWidthMm;

  // The canvas height is derived from content, not a fixed constant: most
  // desks are wide and shallow (width drives the scale, depth/height leave
  // plenty of headroom in a 420-tall box), but some real products are as
  // deep or as tall as they are wide (e.g. a square partition desk) — a
  // fixed height would silently clip the chair (top view) or the desk itself
  // off the top of the canvas (front view) for those. Take whichever of the
  // two views needs the most room, so switching views never clips either.
  const chairRPxForSizing = CHAIR_R * pxPerMm;
  const topViewNeededH = TOP_Y + maxDepthMm * pxPerMm + chairRPxForSizing * 2.75 + 28;
  const frontViewNeededH = MONITOR_W * pxPerMm * 0.42 + 60 + maxHeightMm * pxPerMm + 20;
  const VIEW_H = Math.max(420, topViewNeededH, frontViewNeededH);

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

  // Multi-seat partition desks only — never combined with the L-shaped
  // return layout above, which is its own single-seat case.
  const seatCount = hasReturn ? 1 : Math.max(1, Math.min(Math.round(seats), 6));
  const moduleWPx = wPx / seatCount;
  const seatCenters = Array.from({ length: seatCount }, (_, i) => leftX + moduleWPx * (i + 0.5));
  const partitionHPx = Math.max(8, dMainPx * 0.07);

  // Curved-corner cubicle shape, per seat module. Proportions (wing depth
  // ~41%, corner radius ~24% of the module's square-ish envelope) come
  // from measuring the real DP1420/DP2820 product photos, which show a
  // back band (where the pedestal cabinet sits) plus a narrower return
  // wing, with a curved transition at the inside corner where the chair
  // sits. Modules alternate orientation (mirrored in the right half) so
  // on a shared 2+ seat desk, both people's cabinets and chairs land next
  // to the shared center partition — the whole point of a "โต๊ะพาร์ทิชั่น"
  // is two people sitting across from each other, divided by that
  // partition — with each return wing extending outward into open room
  // space instead of toward the other person's side.
  const WING_DEPTH_RATIO = 580 / 1420;
  const CURVE_RADIUS_RATIO = 340 / 1420;
  const cornerModules =
    cornerDesk && !hasReturn
      ? seatCenters.map((_, i) => {
          const moduleLeftXAbs = leftX + moduleWPx * i;
          const moduleWidthPx = moduleWPx;
          const moduleDepthPx = dMainPx;
          const wingDPx = WING_DEPTH_RATIO * moduleDepthPx;
          const curveRPx = Math.max(0, Math.min(CURVE_RADIUS_RATIO * moduleDepthPx, moduleWidthPx - wingDPx - 8));
          const mirrored = seatCount > 1 && i >= seatCount / 2;
          const mapX = (lx: number) => moduleLeftXAbs + (mirrored ? moduleWidthPx - lx : lx);
          const toY = (ly: number) => TOP_Y + ly;

          const pathD =
            curveRPx > 2
              ? `M ${mapX(0)} ${toY(0)} L ${mapX(moduleWidthPx)} ${toY(0)} L ${mapX(moduleWidthPx)} ${toY(wingDPx)} L ${mapX(wingDPx + curveRPx)} ${toY(wingDPx)} Q ${mapX(wingDPx)} ${toY(wingDPx)} ${mapX(wingDPx)} ${toY(wingDPx + curveRPx)} L ${mapX(wingDPx)} ${toY(moduleDepthPx)} L ${mapX(0)} ${toY(moduleDepthPx)} Z`
              : `M ${mapX(0)} ${toY(0)} L ${mapX(moduleWidthPx)} ${toY(0)} L ${mapX(moduleWidthPx)} ${toY(wingDPx)} L ${mapX(wingDPx)} ${toY(wingDPx)} L ${mapX(wingDPx)} ${toY(moduleDepthPx)} L ${mapX(0)} ${toY(moduleDepthPx)} Z`;

          const pedW = Math.min(360 * pxPerMm, wingDPx * 0.68);
          const pedXA = mapX(moduleWidthPx - pedW - 6);
          const pedXB = mapX(moduleWidthPx - 6);
          const pedestalRect = {
            x: Math.min(pedXA, pedXB),
            w: Math.abs(pedXB - pedXA),
            y: toY(wingDPx * 0.16),
            h: wingDPx * 0.68,
          };

          const diagLocal = wingDPx * 0.44;
          const monitorX = mapX(diagLocal);
          const monitorY = toY(diagLocal);
          const mugLocal = diagLocal * 1.7;
          const mugX = mapX(mugLocal);
          const mugY = toY(mugLocal);
          const chairLocal = wingDPx + (moduleWidthPx - wingDPx) * 0.42;
          const chairX = mapX(chairLocal);
          const chairY = toY(chairLocal);

          return {
            pathD,
            pedestalRect,
            chairX,
            chairY,
            monitorX,
            monitorY,
            mugX,
            mugY,
            diagAngle: mirrored ? 45 : -45,
            mirrored,
            labelX: mapX(14),
            labelY: toY(moduleDepthPx - 14),
          };
        })
      : [];

  // Two-seat partition desks (DP2820) are not two mirrored L-corner
  // modules — the reference layout is a single continuous desktop: a
  // full-width back band (pedestal cabinets at the outer corners, the
  // partition strip along the top), narrowing into a shared center
  // "waist" where the partition divider runs, then flaring back out to
  // near-full width at the front into two broad bays where the chairs
  // sit centered and facing forward (not diagonal, not at the outer
  // corners). This replaces cornerModules for the seatCount===2 case
  // only; single-seat (DP1420) keeps its existing L-corner shape above.
  const isTwoSeatHourglass = cornerDesk && !hasReturn && seatCount === 2;
  const hourglass = isTwoSeatHourglass
    ? (() => {
        const y0 = TOP_Y;
        const y1 = TOP_Y + dMainPx * 0.3;
        const y2 = TOP_Y + dMainPx * 0.52;
        const y3 = TOP_Y + dMainPx * 0.74;
        const y4 = mainBottomY;
        const halfWaist = wPx * 0.19;
        const halfFront = wPx * 0.46;
        const lWaist = CENTER_X - halfWaist;
        const rWaist = CENTER_X + halfWaist;
        const lFront = CENTER_X - halfFront;
        const rFront = CENTER_X + halfFront;
        // Corner-anchored (not chord-midpoint) control points: a midpoint
        // control collapses a quadratic curve back into a straight line
        // (it sits exactly on the chord), which flattened the waist into
        // a sharp wedge-point on the first render instead of a visible
        // hourglass band. Anchoring each control point at the wide-side
        // corner keeps the curve hugging that wide edge before swinging
        // in/out, producing a real "shoulder" curve on each transition.
        const neckLCtrl = { x: leftX, y: y2 };
        const neckRCtrl = { x: rightX, y: y2 };
        const flareLCtrl = { x: lFront, y: y3 };
        const flareRCtrl = { x: rFront, y: y3 };

        const pathD =
          `M ${leftX} ${y0} ` +
          `L ${leftX} ${y1} ` +
          `Q ${neckLCtrl.x} ${neckLCtrl.y} ${lWaist} ${y2} ` +
          `L ${lWaist} ${y3} ` +
          `Q ${flareLCtrl.x} ${flareLCtrl.y} ${lFront} ${y4} ` +
          `L ${rFront} ${y4} ` +
          `Q ${flareRCtrl.x} ${flareRCtrl.y} ${rWaist} ${y3} ` +
          `L ${rWaist} ${y2} ` +
          `Q ${neckRCtrl.x} ${neckRCtrl.y} ${rightX} ${y1} ` +
          `L ${rightX} ${y0} Z`;

        const pedW = Math.min(300 * pxPerMm, wPx * 0.15);
        const pedH = (y1 - y0) * 0.72;
        const pedY = y0 + (y1 - y0) * 0.18;
        const pedestalRects = [
          { x: leftX + wPx * 0.045, w: pedW, y: pedY, h: pedH },
          { x: rightX - wPx * 0.045 - pedW, w: pedW, y: pedY, h: pedH },
        ];

        const monitorY = y1 + (y2 - y1) * 0.42;
        const seatXs = [leftX + wPx * 0.27, leftX + wPx * 0.73];
        const chairY = y3 + (y4 - y3) * 0.62;

        return {
          pathD,
          pedestalRects,
          monitors: [
            { x: seatXs[0], y: monitorY, angle: -22 },
            { x: seatXs[1], y: monitorY, angle: 22 },
          ],
          chairs: [
            { x: seatXs[0], y: chairY },
            { x: seatXs[1], y: chairY },
          ],
          mugs: [
            { x: seatXs[0] - chairRPx * 1.8, y: chairY - chairRPx * 0.2 },
            { x: seatXs[1] + chairRPx * 1.8, y: chairY - chairRPx * 0.2 },
          ],
          dividerY1: y0,
          dividerY2: y3,
          labelY: y3 - 10,
        };
      })()
    : null;

  // ~120cm clearance on top of the footprint, a generic ergonomic rule of
  // thumb (desk + chair pull-back) — not a spec for this specific product.
  const minRoomWCm = Math.round((active.widthMm + 1200) / 10);
  const minRoomDCm = Math.round(((hasReturn ? active.depthMm : mainDepthMm) + 1200) / 10);
  const cmPerPx = (1 / pxPerMm) * 10;

  // Front elevation — true-scale side-on view at the product's real height.
  // There's no slider: this product's height is fixed (not motorized), so
  // showing one would misrepresent it. We just draw it from the front instead.
  const FLOOR_Y = VIEW_H - 20;
  const deskHeightPx = active.heightMm * pxPerMm;
  const topThickPx = 14;
  const deskTopY = FLOOR_Y - deskHeightPx;
  const legWPx = Math.max(8, wPx * 0.02);

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-[#E8E5E0] overflow-hidden bg-white">
        {/* Toolbar */}
        <div className="px-4 py-2.5 bg-white/80 border-b border-[#E8E5E0] flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex p-0.5 rounded-full bg-[#F1F0EC] border border-[#E8E5E0]">
            <button
              type="button"
              onClick={() => setView("top")}
              className={`px-3 py-1 rounded-full text-[11px] font-semibold uppercase tracking-[0.08em] transition-colors ${
                view === "top" ? "bg-[#1A1A1A] text-white" : "text-[#6B6B6B] hover:text-[#1A1A1A]"
              }`}
            >
              {t("แปลนบน", "Top-Down", "俯视图")}
            </button>
            <button
              type="button"
              onClick={() => setView("front")}
              className={`px-3 py-1 rounded-full text-[11px] font-semibold uppercase tracking-[0.08em] transition-colors ${
                view === "front" ? "bg-[#1A1A1A] text-white" : "text-[#6B6B6B] hover:text-[#1A1A1A]"
              }`}
            >
              {t("มุมมองด้านหน้า", "Front View", "正视图")}
            </button>
          </div>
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
              {/* Light oak/maple grain — real desktop finish on the
                  partition desks (DP1420/DP2820), a warmer, lighter tone
                  than the dark slate fill used for other blueprint desks. */}
              <pattern id="sb-wood-light" width="16" height="16" patternUnits="userSpaceOnUse">
                <rect width="16" height="16" fill="#e9d8b4" />
                <path d="M0,5 Q8,2.5 16,5" stroke="#b08a5a" strokeOpacity="0.32" strokeWidth="1" fill="none" />
                <path d="M0,11.5 Q8,9 16,11.5" stroke="#b08a5a" strokeOpacity="0.22" strokeWidth="1" fill="none" />
              </pattern>
              <marker id="sb-arrow-start" viewBox="0 0 10 10" refX="2" refY="5" markerWidth="6" markerHeight="6" orient="auto">
                <path d="M10,1 L2,5 L10,9" fill="none" stroke="#b45309" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
              </marker>
              <marker id="sb-arrow-end" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
                <path d="M0,1 L8,5 L0,9" fill="none" stroke="#b45309" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
              </marker>
            </defs>

            {view === "top" && (
            <>
            {cornerDesk && !hasReturn ? (
              isTwoSeatHourglass ? (
                <path d={hourglass!.pathD} fill="#1c1917" fillOpacity="0.08" transform="translate(6, 8)" style={{ transition: "d 0.35s ease" }} />
              ) : (
                cornerModules.map((m, i) => (
                  <path key={i} d={m.pathD} fill="#1c1917" fillOpacity="0.08" transform="translate(6, 8)" style={{ transition: "d 0.35s ease" }} />
                ))
              )
            ) : (
              <path d={pathD} fill="#1c1917" fillOpacity="0.08" transform="translate(6, 8)" style={{ transition: "d 0.35s ease" }} />
            )}

            {/* Desk shape */}
            {cornerDesk && !hasReturn ? (
              isTwoSeatHourglass ? (
                <g>
                  <path d={hourglass!.pathD} fill="#e9d8b4" stroke="#8c7148" strokeWidth="1.6" strokeLinejoin="round" style={{ transition: "d 0.35s ease" }} />
                  <path d={hourglass!.pathD} fill="url(#sb-wood-light)" style={{ transition: "d 0.35s ease" }} />
                </g>
              ) : (
                cornerModules.map((m, i) => (
                  <g key={i}>
                    <path d={m.pathD} fill="#e9d8b4" stroke="#8c7148" strokeWidth="1.6" strokeLinejoin="round" style={{ transition: "d 0.35s ease" }} />
                    <path d={m.pathD} fill="url(#sb-wood-light)" style={{ transition: "d 0.35s ease" }} />
                  </g>
                ))
              )
            ) : (
              <>
                <path d={pathD} fill="#4b5563" stroke="#1c1917" strokeWidth="2" strokeLinejoin="round" style={{ transition: "d 0.35s ease" }} />
                <path d={pathD} fill="url(#sb-wood)" style={{ transition: "d 0.35s ease" }} />
              </>
            )}

            {/* Partition wall along the back edge — only for real partition
                desks (hasPartition), never fabricated onto a plain desk */}
            {hasPartition && (
              <rect x={leftX} y={TOP_Y} width={wPx} height={partitionHPx} fill="#e6edf2" fillOpacity="0.85" stroke="#9fb4c2" strokeWidth="1.2" />
            )}

            {/* Divider walls between seat modules (2+ seat partition desks).
                On a corner desk, each pair of modules puts its cabinets and
                chairs next to this shared boundary (facing each other,
                divided by the partition — the point of a "พาร์ทิชั่น" desk),
                so a full-depth line here is the real partition wall itself,
                not an overshoot past the desk outline. */}
            {isTwoSeatHourglass ? (
              <>
                <line x1={CENTER_X} y1={hourglass!.dividerY1} x2={CENTER_X} y2={hourglass!.dividerY2} stroke="#8c7148" strokeOpacity="0.5" strokeWidth="2.5" />
                <text x={CENTER_X} y={hourglass!.labelY} textAnchor="middle" fontSize="10" fontFamily="monospace" fontWeight="700" fill="#8c7148" fillOpacity="0.85">
                  S1 | S2
                </text>
              </>
            ) : (
              seatCount > 1 &&
              Array.from({ length: seatCount - 1 }, (_, i) => leftX + moduleWPx * (i + 1)).map((x, i) => (
                <line
                  key={i}
                  x1={x}
                  y1={TOP_Y}
                  x2={x}
                  y2={mainBottomY}
                  stroke={cornerDesk && !hasReturn ? "#8c7148" : "#1c1917"}
                  strokeOpacity={cornerDesk && !hasReturn ? 0.45 : 0.35}
                  strokeWidth="2.5"
                />
              ))
            )}

            {/* Pedestal cabinets + corner-nook chair/monitor/mug — real
                corner-cubicle furniture, per seat module (confirmed against
                real product photos), instead of the plain-rectangle layout
                below used for desks without a confirmed corner shape. */}
            {cornerDesk && !hasReturn && (isTwoSeatHourglass ? (
              <>
                {hourglass!.pedestalRects.map((r, i) => (
                  <g key={i}>
                    <rect x={r.x} y={r.y} width={r.w} height={r.h} rx="4" fill="#e3e0d8" stroke="#a39b8b" strokeWidth="1.2" />
                    <circle cx={i === 0 ? r.x + 8 : r.x + r.w - 8} cy={r.y + 8} r="2" fill="#9c8762" />
                  </g>
                ))}

                {hourglass!.monitors.map((mo, i) => (
                  <g key={i} style={{ transition: "transform 0.35s ease" }} transform={`translate(${mo.x}, ${mo.y}) rotate(${mo.angle})`}>
                    <rect x={-monitorWPx / 2.4} y={-6} width={monitorWPx / 1.2} height={12} rx="2" fill="#f4f3ef" stroke="#44403c" strokeWidth="1.3" />
                    <rect x={-monitorWPx / 2.4 + 2} y={-4} width={monitorWPx / 1.2 - 4} height={8} rx="1" fill="#44403c" fillOpacity="0.82" />
                    {i === 0 && (
                      <text x="0" y="-12" textAnchor="middle" fontSize="9" fill="#57534e" transform={`rotate(${-mo.angle}, 0, -12)`}>
                        27&quot; {t("จอ", "Monitor", "显示器")}
                      </text>
                    )}
                  </g>
                ))}

                {hourglass!.chairs.map((c, i) => (
                  <g key={i} style={{ transition: "transform 0.35s ease" }} transform={`translate(${c.x}, ${c.y})`}>
                    <ellipse cx="0" cy="8" rx={chairRPx * 1.15} ry={chairRPx * 0.9} fill="#1c1917" fillOpacity="0.05" />
                    <rect x={-chairRPx} y={-chairRPx * 0.7} width={chairRPx * 2} height={chairRPx * 1.5} rx={chairRPx * 0.4} fill="#ffffff" stroke="#44403c" strokeWidth="1.4" />
                    <path
                      d={`M ${-chairRPx * 0.9},${chairRPx * 0.65} C ${-chairRPx * 0.5},${chairRPx * 1.1} ${chairRPx * 0.5},${chairRPx * 1.1} ${chairRPx * 0.9},${chairRPx * 0.65} L ${chairRPx * 0.85},${chairRPx * 0.95} C ${chairRPx * 0.4},${chairRPx * 1.3} ${-chairRPx * 0.4},${chairRPx * 1.3} ${-chairRPx * 0.85},${chairRPx * 0.95} Z`}
                      fill="#44403c"
                    />
                    {i === 0 && (
                      <text x="0" y={chairRPx * 1.75} textAnchor="middle" fontSize="9.5" fontWeight="500" fill="#78716c">
                        {t("เก้าอี้ (สเกลคงที่)", "Chair (fixed scale)", "椅子（固定比例）")}
                      </text>
                    )}
                  </g>
                ))}

                {hourglass!.mugs.map((mg, i) => (
                  <g key={i} transform={`translate(${mg.x}, ${mg.y})`}>
                    <circle cx="0" cy="0" r={mugRPx} fill="#fafaf9" stroke="#44403c" strokeWidth="1.1" />
                    <circle cx="0" cy="0" r={mugRPx * 0.68} fill="#78350f" />
                  </g>
                ))}
              </>
            ) : (
              cornerModules.map((m, i) => (
                <g key={i}>
                  <rect x={m.pedestalRect.x} y={m.pedestalRect.y} width={m.pedestalRect.w} height={m.pedestalRect.h} rx="4" fill="#e3e0d8" stroke="#a39b8b" strokeWidth="1.2" />
                  <circle cx={m.mirrored ? m.pedestalRect.x + m.pedestalRect.w - 8 : m.pedestalRect.x + 8} cy={m.pedestalRect.y + 8} r="2" fill="#9c8762" />

                  <g style={{ transition: "transform 0.35s ease" }} transform={`translate(${m.chairX}, ${m.chairY}) rotate(${m.diagAngle})`}>
                    <ellipse cx="0" cy="8" rx={chairRPx * 1.15} ry={chairRPx * 0.9} fill="#1c1917" fillOpacity="0.05" />
                    <rect x={-chairRPx} y={-chairRPx * 0.7} width={chairRPx * 2} height={chairRPx * 1.5} rx={chairRPx * 0.4} fill="#ffffff" stroke="#44403c" strokeWidth="1.4" />
                    <path
                      d={`M ${-chairRPx * 0.9},${chairRPx * 0.65} C ${-chairRPx * 0.5},${chairRPx * 1.1} ${chairRPx * 0.5},${chairRPx * 1.1} ${chairRPx * 0.9},${chairRPx * 0.65} L ${chairRPx * 0.85},${chairRPx * 0.95} C ${chairRPx * 0.4},${chairRPx * 1.3} ${-chairRPx * 0.4},${chairRPx * 1.3} ${-chairRPx * 0.85},${chairRPx * 0.95} Z`}
                      fill="#44403c"
                    />
                    {i === 0 && (
                      <text x="0" y={chairRPx * 1.75} textAnchor="middle" fontSize="9.5" fontWeight="500" fill="#78716c" transform={`rotate(${-m.diagAngle}, 0, ${chairRPx * 1.75})`}>
                        {t("เก้าอี้ (สเกลคงที่)", "Chair (fixed scale)", "椅子（固定比例）")}
                      </text>
                    )}
                  </g>

                  <g style={{ transition: "transform 0.35s ease" }} transform={`translate(${m.monitorX}, ${m.monitorY}) rotate(${m.diagAngle})`}>
                    <rect x={-monitorWPx / 2.4} y={-6} width={monitorWPx / 1.2} height={12} rx="2" fill="#f4f3ef" stroke="#44403c" strokeWidth="1.3" />
                    <rect x={-monitorWPx / 2.4 + 2} y={-4} width={monitorWPx / 1.2 - 4} height={8} rx="1" fill="#44403c" fillOpacity="0.82" />
                    {i === 0 && (
                      <text x="0" y="-12" textAnchor="middle" fontSize="9" fill="#57534e" transform={`rotate(${-m.diagAngle}, 0, -12)`}>
                        27&quot; {t("จอ", "Monitor", "显示器")}
                      </text>
                    )}
                  </g>

                  <g transform={`translate(${m.mugX}, ${m.mugY})`}>
                    <circle cx="0" cy="0" r={mugRPx} fill="#fafaf9" stroke="#44403c" strokeWidth="1.1" />
                    <circle cx="0" cy="0" r={mugRPx * 0.68} fill="#78350f" />
                  </g>

                  {seatCount > 1 && (
                    <text x={m.labelX} y={m.labelY} fontSize="10" fontFamily="monospace" fontWeight="700" fill="#ffffff" fillOpacity="0.75">
                      S{i + 1}
                    </text>
                  )}
                </g>
              ))
            ))}

            {!(cornerDesk && !hasReturn) && seatCenters.map((cx, i) => (
              <g key={i}>
                {/* Chair (fixed scale) */}
                <g style={{ transition: "transform 0.35s ease" }} transform={`translate(${hasReturn ? mainWorkCenterX : cx}, ${mainBottomY + chairRPx + 18})`}>
                  <ellipse cx="0" cy="8" rx={chairRPx * 1.15} ry={chairRPx * 0.9} fill="#1c1917" fillOpacity="0.06" />
                  <rect x={-chairRPx} y={-chairRPx * 0.7} width={chairRPx * 2} height={chairRPx * 1.5} rx={chairRPx * 0.4} fill="#ffffff" stroke="#1c1917" strokeWidth="1.6" />
                  <path
                    d={`M ${-chairRPx * 0.9},${chairRPx * 0.65} C ${-chairRPx * 0.5},${chairRPx * 1.1} ${chairRPx * 0.5},${chairRPx * 1.1} ${chairRPx * 0.9},${chairRPx * 0.65} L ${chairRPx * 0.85},${chairRPx * 0.95} C ${chairRPx * 0.4},${chairRPx * 1.3} ${-chairRPx * 0.4},${chairRPx * 1.3} ${-chairRPx * 0.85},${chairRPx * 0.95} Z`}
                    fill="#1c1917"
                  />
                  {i === 0 && (
                    <text x="0" y={chairRPx * 1.75} textAnchor="middle" fontSize="9.5" fontWeight="500" fill="#78716c">
                      {t("เก้าอี้ (สเกลคงที่)", "Chair (fixed scale)", "椅子（固定比例）")}
                    </text>
                  )}
                </g>

                {/* Monitor + keyboard + mouse (fixed scale) */}
                <g style={{ transition: "transform 0.35s ease" }} transform={`translate(${hasReturn ? mainWorkCenterX : cx}, ${TOP_Y + dMainPx * 0.4})`}>
                  <rect x={-monitorWPx / 2} y={-6} width={monitorWPx} height={12} rx="2" fill="#1c1917" stroke="#57534e" strokeWidth="1" />
                  {i === 0 && (
                    <text x="0" y="-12" textAnchor="middle" fontSize="9" fill="#ffffff" fillOpacity="0.85">
                      27&quot; {t("จอ", "Monitor", "显示器")}
                    </text>
                  )}
                  <rect x={-keyboardWPx / 2} y={14} width={keyboardWPx} height={keyboardDPx} rx="2" fill="#fafaf9" stroke="#1c1917" strokeWidth="1.2" />
                  <rect x={keyboardWPx / 2 + 10} y={16} width={keyboardDPx * 0.6} height={keyboardDPx * 0.85} rx={keyboardDPx * 0.3} fill="#fafaf9" stroke="#1c1917" strokeWidth="1.2" />
                </g>

                {/* Mug (fixed scale) */}
                <g
                  style={{ transition: "transform 0.35s ease" }}
                  transform={`translate(${hasReturn ? mugX : cx + chairRPx * (isRight ? 1.4 : -1.4)}, ${TOP_Y + dMainPx * 0.65})`}
                >
                  <circle cx="0" cy="0" r={mugRPx} fill="#fafaf9" stroke="#1c1917" strokeWidth="1.2" />
                  <circle cx="0" cy="0" r={mugRPx * 0.68} fill="#78350f" />
                </g>

                {/* Module label (2+ seats only, matches each module's own work area) */}
                {seatCount > 1 && (
                  <text x={cx - moduleWPx / 2 + 14} y={mainBottomY - 12} fontSize="10" fontFamily="monospace" fontWeight="700" fill="#ffffff" fillOpacity="0.75">
                    S{i + 1}
                  </text>
                )}
              </g>
            ))}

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
            </>
            )}

            {view === "front" && (
            <>
            {/* Floor line */}
            <line x1="40" y1={FLOOR_Y} x2={VIEW_W - 40} y2={FLOOR_Y} stroke="#1c1917" strokeOpacity="0.2" strokeWidth="2" />

            {/* Desk legs */}
            <rect x={leftX + legWPx * 0.5} y={deskTopY + topThickPx} width={legWPx} height={FLOOR_Y - (deskTopY + topThickPx)} fill="#57534e" style={{ transition: "all 0.35s ease" }} />
            <rect x={rightX - legWPx * 1.5} y={deskTopY + topThickPx} width={legWPx} height={FLOOR_Y - (deskTopY + topThickPx)} fill="#57534e" style={{ transition: "all 0.35s ease" }} />

            {/* Desk top (side-on) */}
            <rect x={leftX} y={deskTopY} width={wPx} height={topThickPx} rx="2" fill="#4b5563" stroke="#1c1917" strokeWidth="1.6" style={{ transition: "all 0.35s ease" }} />
            <rect x={leftX} y={deskTopY} width={wPx} height={topThickPx} rx="2" fill="url(#sb-wood)" style={{ transition: "all 0.35s ease" }} />

            {/* Monitor (fixed scale) */}
            <g style={{ transition: "transform 0.35s ease" }} transform={`translate(${CENTER_X}, ${deskTopY})`}>
              <rect x={-monitorWPx / 2.6} y={-monitorWPx / 2.6} width={monitorWPx / 1.3} height={monitorWPx / 1.3 * 0.58} rx="2" fill="#1c1917" stroke="#57534e" strokeWidth="1" />
              <rect x="-4" y={-6} width="8" height="10" fill="#1c1917" />
              <text x="0" y={-monitorWPx / 2.6 - 8} textAnchor="middle" fontSize="9" fill="#57534e">
                27&quot; {t("จอ", "Monitor", "显示器")}
              </text>
            </g>

            {/* Chair (fixed scale) */}
            <g style={{ transition: "transform 0.35s ease" }} transform={`translate(${isRight ? leftX + chairRPx * 1.6 : rightX - chairRPx * 1.6}, ${FLOOR_Y})`}>
              <rect x={-chairRPx * 0.8} y={-chairRPx * 2.1} width={chairRPx * 1.6} height={chairRPx * 1.3} rx={chairRPx * 0.25} fill="#ffffff" stroke="#1c1917" strokeWidth="1.6" />
              <rect x={-chairRPx * 0.12} y={-chairRPx * 0.85} width={chairRPx * 0.24} height={chairRPx * 0.85} fill="#1c1917" fillOpacity="0.6" />
              <text x="0" y="16" textAnchor="middle" fontSize="9.5" fontWeight="500" fill="#78716c">
                {t("เก้าอี้ (สเกลคงที่)", "Chair (fixed scale)", "椅子（固定比例）")}
              </text>
            </g>

            {/* Width dimension */}
            <g style={{ transition: "all 0.35s ease" }}>
              <line x1={leftX} y1={deskTopY - 14} x2={leftX} y2={deskTopY - 38} stroke="#b45309" strokeOpacity="0.4" strokeWidth="1" strokeDasharray="3 3" />
              <line x1={rightX} y1={deskTopY - 14} x2={rightX} y2={deskTopY - 38} stroke="#b45309" strokeOpacity="0.4" strokeWidth="1" strokeDasharray="3 3" />
              <line
                x1={leftX + 4}
                y1={deskTopY - 28}
                x2={rightX - 4}
                y2={deskTopY - 28}
                stroke="#b45309"
                strokeWidth="1.6"
                markerStart="url(#sb-arrow-start)"
                markerEnd="url(#sb-arrow-end)"
              />
              <rect x={CENTER_X - 58} y={deskTopY - 41} width="116" height="24" rx="12" fill="#ffffff" stroke="#b45309" strokeWidth="1" />
              <text x={CENTER_X} y={deskTopY - 28} textAnchor="middle" dominantBaseline="middle" fontSize="11" fontFamily="monospace" fontWeight="600" fill="#b45309">
                {Math.round(active.widthMm)} mm
              </text>
            </g>

            {/* Height dimension (fixed, not adjustable) */}
            <g style={{ transition: "all 0.35s ease" }}>
              <line x1={rightX + 10} y1={deskTopY} x2={rightX + 34} y2={deskTopY} stroke="#78716c" strokeOpacity="0.4" strokeWidth="1" strokeDasharray="3 3" />
              <line x1={rightX + 10} y1={FLOOR_Y} x2={rightX + 34} y2={FLOOR_Y} stroke="#78716c" strokeOpacity="0.4" strokeWidth="1" strokeDasharray="3 3" />
              <line
                x1={rightX + 28}
                y1={deskTopY + 4}
                x2={rightX + 28}
                y2={FLOOR_Y - 4}
                stroke="#78716c"
                strokeWidth="1.4"
                markerStart="url(#sb-arrow-start)"
                markerEnd="url(#sb-arrow-end)"
              />
              <rect x={rightX + 6} y={(deskTopY + FLOOR_Y) / 2 - 11} width="66" height="22" rx="11" fill="#ffffff" stroke="#d6d3d1" strokeWidth="1" />
              <text
                x={rightX + 39}
                y={(deskTopY + FLOOR_Y) / 2}
                textAnchor="middle"
                dominantBaseline="middle"
                fontSize="10.5"
                fontFamily="monospace"
                fontWeight="500"
                fill="#57534e"
              >
                {Math.round(active.heightMm)} mm
              </text>
            </g>
            </>
            )}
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

      {view === "top" ? (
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
      ) : (
        <div className="bg-[#F8F7F5] rounded-xl border border-[#E8E5E0] p-3.5 flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-white border border-[#E8E5E0] flex items-center justify-center text-[#b45309] shrink-0">
            <Ruler size={15} />
          </div>
          <div className="flex-1 flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-[10px] text-[#6B6B6B] uppercase tracking-wider">
                {t("ความสูงรวม (คงที่)", "Overall height (fixed)", "总高度（固定）")}
              </p>
              <p className="font-mono font-semibold text-[#1A1A1A] mt-0.5">{Math.round(active.heightMm)} mm</p>
            </div>
            <p className="text-[11px] text-[#6B6B6B] text-right max-w-[55%]">
              {t("รุ่นนี้ไม่มีมอเตอร์ปรับระดับ ความสูงคงที่", "This model isn't motorized — height is fixed.", "此型号非电动款，高度固定。")}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
