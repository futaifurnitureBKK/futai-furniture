"use client";
import { useState, type ReactNode } from "react";
import { Maximize2, Ruler } from "lucide-react";
import { Defs, WidthAndSideDims } from "@/components/storefront/PartitionBlueprint";
import { benchLayout, type BlueprintPlan, type BlueprintSize, type Side } from "@/lib/product-blueprint";

// Everything below is in mm and multiplied by the view's own scale when drawn.
const CHAIR_R = 230;
const DESK_TOP = 750; // usual desktop height, for desks whose listed height is the screen's
const TOP_THICK = 30;
const SCREEN = 40;
const RETURN_W = 450;
const SHELF_D = 400;
const ARM = 600; // desktop depth of each arm of a corner desk
const PERSON_H = 1700;

const VIEW_W = 640;
const CENTER_X = 335; // leaves room for the depth/height pill on the left
const TOP = 66;

const INK = "#1c1917";
const WOOD = { fill: "#e8d5b5", stroke: "#b89f78", strokeWidth: 1.6, strokeLinejoin: "round" as const };
const BODY = { fill: "#e5e7eb", stroke: "#64748b", strokeWidth: 1.4, strokeLinejoin: "round" as const };
const SOFT = { fill: "#f1ece3", stroke: "#8a7f70", strokeWidth: 1.4 };
const GLASS = { fill: "#bae6fd", stroke: "#0284c7", strokeWidth: 1 };
const LINE = { stroke: "#94a3b8", strokeWidth: 1 };

type T = (th: string, en: string, zh: string) => string;
interface ViewProps {
  size: BlueprintSize;
  plan: BlueprintPlan;
  s: number;
}

// Whole view is drawn in a group whose origin is the product's back-left
// corner (top view) or its bottom-left corner on the floor, y up (front view).
function Box({ x, y, w, h, s, r = 2, ...rest }: { x: number; y: number; w: number; h: number; s: number; r?: number } & Record<string, unknown>) {
  return <rect x={x * s} y={y * s} width={Math.max(0, w * s)} height={Math.max(0, h * s)} rx={r} {...rest} />;
}

function Seat({ x, y, s, turn = 0, r = CHAIR_R }: { x: number; y: number; s: number; turn?: number; r?: number }) {
  const p = r * s;
  return (
    <g transform={`translate(${x * s}, ${y * s}) rotate(${turn})`}>
      <circle r={p} fill="#ffffff" stroke={INK} strokeWidth="1.3" />
      <path d={`M ${-p * 0.85} ${p * 0.2} Q 0 ${p * 1.15} ${p * 0.85} ${p * 0.2}`} fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" />
    </g>
  );
}

// Monitor and keyboard for someone sitting below (x, y), facing up.
function Computer({ x, y, s, turn = 0 }: { x: number; y: number; s: number; turn?: number }) {
  return (
    <g transform={`translate(${x * s}, ${y * s}) rotate(${turn})`}>
      <rect x={-310 * s} y={-20 * s} width={620 * s} height={40 * s} rx="1" fill={INK} />
      <rect x={-215 * s} y={85 * s} width={430 * s} height={150 * s} rx="1.5" fill="#fafaf9" stroke={INK} />
    </g>
  );
}

const path = (s: number, points: number[][]) => `M ${points.map(([x, y]) => `${x * s} ${y * s}`).join(" L ")} Z`;

// A main desk along the back plus a lower cabinet running toward the user.
export function lDeskShape(size: BlueprintSize) {
  const mainD = Math.min(size.depthMm * 0.55, 900);
  const returnW = Math.min(RETURN_W, size.widthMm * 0.35);
  return { mainD, returnW };
}

function TopShape({ size, plan, s }: ViewProps) {
  const { widthMm: w, depthMm: d } = size;
  switch (plan.kind) {
    case "desk":
      return (
        <>
          <Box x={0} y={0} w={w} h={d} s={s} {...WOOD} />
          {plan.screen && <Box x={0} y={0} w={w} h={SCREEN} s={s} {...GLASS} />}
          {plan.monitor && <Computer x={w / 2} y={d * 0.3} s={s} />}
          <Seat x={w / 2} y={d + CHAIR_R * 0.7} s={s} />
        </>
      );
    case "l-desk": {
      const { mainD, returnW } = lDeskShape(size);
      const onRight = plan.side === "right";
      const rx = onRight ? w - returnW : 0;
      const cx = onRight ? (w - returnW) / 2 : (w + returnW) / 2;
      return (
        <>
          <Box x={rx} y={0} w={returnW} h={d} s={s} {...BODY} />
          {plan.shelf ? (
            <Box x={onRight ? 0 : returnW} y={0} w={w - returnW} h={mainD} s={s} {...WOOD} />
          ) : (
            <Box x={onRight ? 0 : returnW * 0.35} y={0} w={w - returnW * 0.35} h={mainD} s={s} {...WOOD} />
          )}
          {plan.screen && (
            <>
              <Box x={0} y={0} w={w - returnW} h={SCREEN} s={s} {...GLASS} />
              <Box x={0} y={0} w={SCREEN} h={mainD} s={s} {...GLASS} />
            </>
          )}
          <Computer x={cx} y={mainD * 0.3} s={s} />
          <Seat x={cx} y={mainD + CHAIR_R * 0.9} s={s} />
        </>
      );
    }
    case "corner-desk": {
      const cut = 260;
      const chair = w - ARM - CHAIR_R * 1.1;
      return (
        <>
          <path d={path(s, [[0, 0], [w, 0], [w, d], [w - ARM, d], [w - ARM, ARM + cut], [w - ARM - cut, ARM], [0, ARM]])} {...WOOD} />
          <Box x={0} y={0} w={w} h={SCREEN} s={s} {...GLASS} />
          <Box x={w - SCREEN} y={0} w={SCREEN} h={d} s={s} {...GLASS} />
          <Computer x={w - 330} y={330} s={s} turn={45} />
          <Seat x={chair} y={ARM + CHAIR_R * 1.1} s={s} turn={45} />
        </>
      );
    }
    case "cabinet-bench": {
      const deskD = Math.min(1200, d);
      const y0 = d - deskD;
      const mid = y0 + deskD / 2;
      const cx = (SHELF_D + w) / 2;
      return (
        <>
          <Box x={0} y={0} w={SHELF_D} h={d} s={s} {...BODY} />
          <Box x={SHELF_D} y={y0} w={w - SHELF_D} h={deskD} s={s} {...WOOD} />
          <Box x={SHELF_D} y={mid - SCREEN / 2} w={(w - SHELF_D) * 0.85} h={SCREEN} s={s} {...GLASS} />
          <Computer x={cx} y={mid + 160} s={s} />
          <Computer x={cx} y={mid - 160} s={s} turn={180} />
          <Seat x={cx} y={d + CHAIR_R * 0.7} s={s} />
          <Seat x={cx} y={y0 - CHAIR_R * 0.7} s={s} turn={180} />
        </>
      );
    }
    case "bench": {
      const { cols, rows } = benchLayout(size);
      const unit = w / cols;
      const rowD = d / rows;
      const mid = rows === 2 ? d / 2 : 0;
      return (
        <>
          <Box x={0} y={0} w={w} h={d} s={s} {...WOOD} />
          <Box x={0} y={rows === 2 ? mid - SCREEN / 2 : 0} w={w} h={SCREEN} s={s} {...GLASS} />
          {Array.from({ length: cols }, (_, i) => {
            const cx = unit * (i + 0.5);
            return (
              <g key={i}>
                {i > 0 && <line x1={unit * i * s} x2={unit * i * s} y1={0} y2={d * s} stroke={WOOD.stroke} strokeWidth="1.4" />}
                <Computer x={cx} y={mid + rowD * 0.28} s={s} />
                <Seat x={cx} y={d + CHAIR_R * 0.7} s={s} />
                {rows === 2 && (
                  <>
                    <Computer x={cx} y={mid - rowD * 0.28} s={s} turn={180} />
                    <Seat x={cx} y={-CHAIR_R * 0.7} s={s} turn={180} />
                  </>
                )}
              </g>
            );
          })}
        </>
      );
    }
    case "star": {
      // Three arms 120° apart; this length fills the listed width and depth.
      const len = (w - ARM / 2) / Math.sqrt(3);
      const cy = len;
      return (
        <>
          {[0, 120, 240].map((turn) => (
            <g key={turn} transform={`translate(${(w / 2) * s}, ${cy * s}) rotate(${turn})`}>
              <Box x={-ARM / 2} y={-len} w={ARM} h={len} s={s} fill={WOOD.fill} stroke={WOOD.stroke} strokeWidth="1.4" />
            </g>
          ))}
          <circle cx={(w / 2) * s} cy={cy * s} r={(ARM / 2) * s} fill={WOOD.fill} />
          {[0, 120, 240].map((turn) => (
            <g key={turn} transform={`translate(${(w / 2) * s}, ${cy * s}) rotate(${turn})`}>
              <Box x={-SCREEN / 2} y={-len} w={SCREEN} h={len} s={s} {...GLASS} />
              <g transform="rotate(60)">
                <Seat x={0} y={-ARM - CHAIR_R * 1.1} s={s} turn={180} />
              </g>
            </g>
          ))}
        </>
      );
    }
    case "conference": {
      const perSide = Math.max(1, Math.floor(w / 750));
      return (
        <>
          {Array.from({ length: perSide }, (_, i) => {
            const cx = (w / perSide) * (i + 0.5);
            return (
              <g key={i}>
                <Seat x={cx} y={-CHAIR_R * 0.7} s={s} turn={180} />
                <Seat x={cx} y={d + CHAIR_R * 0.7} s={s} />
              </g>
            );
          })}
          <Box x={0} y={0} w={w} h={d} s={s} {...WOOD} r={8} />
          <Box x={w * 0.2} y={d / 2 - 90} w={w * 0.6} h={180} s={s} fill="#d6c29d" stroke={WOOD.stroke} />
        </>
      );
    }
    case "table": {
      // Even chairs split over both long sides; an odd one sits at the head.
      // Four around a square table take one side each.
      const square = isSquareSet(plan.chairs, size);
      const pairs = square ? 1 : Math.floor(plan.chairs / 2);
      return (
        <>
          {Array.from({ length: pairs }, (_, i) => {
            const cx = (w / pairs) * (i + 0.5);
            return (
              <g key={i}>
                <Seat x={cx} y={-CHAIR_R * 0.7} s={s} turn={180} />
                <Seat x={cx} y={d + CHAIR_R * 0.7} s={s} />
              </g>
            );
          })}
          {(square || plan.chairs % 2 === 1) && <Seat x={w + CHAIR_R * 0.7} y={d / 2} s={s} turn={-90} />}
          {square && <Seat x={-CHAIR_R * 0.7} y={d / 2} s={s} turn={90} />}
          <Box x={0} y={0} w={w} h={d} s={s} {...WOOD} r={4} />
        </>
      );
    }
    case "chair": {
      const unit = w / plan.seats;
      return (
        <>
          {Array.from({ length: plan.seats }, (_, i) => (
            <g key={i}>
              <Box x={unit * i + unit * 0.04} y={d * 0.14} w={unit * 0.92} h={d * 0.86} s={s} r={16} {...SOFT} />
              <Box x={unit * i} y={0} w={unit * (plan.seats > 1 ? 0.97 : 1)} h={d * 0.16} s={s} r={8} fill="#57534e" />
            </g>
          ))}
        </>
      );
    }
    case "stool":
      return <Box x={0} y={0} w={w} h={d} s={s} r={14} {...SOFT} />;
    case "sofa": {
      const arm = Math.min(180, w * 0.12);
      const back = d * 0.25;
      const unit = (w - arm * 2) / plan.seats;
      return (
        <>
          <Box x={0} y={0} w={w} h={d} s={s} r={12} {...SOFT} />
          {Array.from({ length: plan.seats }, (_, i) => (
            <Box key={i} x={arm + unit * i} y={back} w={unit} h={d - back} s={s} r={8} fill="#ffffff" stroke={SOFT.stroke} />
          ))}
        </>
      );
    }
    case "bed": {
      // Drawn as listed: some beds are typed length first, so the pillows go
      // on whichever side is the short one.
      const lengthwise = w > d;
      const across = lengthwise ? d : w;
      const n = across >= 1400 ? 2 : 1;
      const pw = Math.min(600, (across * 0.86) / n);
      return (
        <>
          <Box x={0} y={0} w={w} h={d} s={s} r={6} {...SOFT} />
          {Array.from({ length: n }, (_, i) => {
            const a = (across / n) * (i + 0.5) - pw / 2;
            return lengthwise ? (
              <Box key={i} x={90} y={a} w={340} h={pw} s={s} r={8} fill="#ffffff" stroke={SOFT.stroke} />
            ) : (
              <Box key={i} x={a} y={90} w={pw} h={340} s={s} r={8} fill="#ffffff" stroke={SOFT.stroke} />
            );
          })}
        </>
      );
    }
    case "counter":
      return (
        <>
          <Box x={0} y={0} w={w} h={d} s={s} {...BODY} />
          <Box x={0} y={0} w={w} h={d * 0.45} s={s} {...WOOD} />
          <Seat x={w / 2} y={d + CHAIR_R * 0.7} s={s} />
        </>
      );
    case "cabinet":
    case "shelf":
    case "outline":
      return <Box x={0} y={0} w={w} h={d} s={s} {...BODY} />;
  }
}

function isSquareSet(chairs: number, size: BlueprintSize) {
  return chairs === 4 && Math.abs(size.widthMm - size.depthMm) < 100;
}

// How far chairs reach past the product's own footprint in the top view.
function overhang(plan: BlueprintPlan, size: BlueprintSize): { above: number; below: number; left: number; right: number } {
  const none = { above: 0, below: 0, left: 0, right: 0 };
  const chair = CHAIR_R * 2;
  switch (plan.kind) {
    case "desk":
    case "counter":
      return { ...none, below: chair };
    case "bench":
      return { above: benchLayout(size).rows === 2 ? chair : 0, below: chair, left: 0, right: 0 };
    case "conference":
    case "cabinet-bench":
      return { ...none, above: chair, below: chair };
    case "table":
      if (plan.chairs === 0) return none;
      if (isSquareSet(plan.chairs, size)) return { above: chair, below: chair, left: chair, right: chair };
      return { ...none, above: chair, below: chair, right: plan.chairs % 2 ? chair : 0 };
    case "star":
      return { ...none, below: 250 };
    default:
      return none;
  }
}

function FrontShape({ size, plan, s }: ViewProps) {
  const { widthMm: w, heightMm: h } = size;
  // Taller than any desktop, so the listed height is the screen's or shelf's.
  const top = h >= 900 ? DESK_TOP : h;
  const up = (x: number, low: number, bw: number, high: number, props: Record<string, unknown>, key?: number) => (
    <Box key={key} x={x} y={-high} w={bw} h={high - low} s={s} {...props} />
  );
  const legs = (from: number, to: number) => (
    <>
      {up(from + 30, 0, 50, top - TOP_THICK, { fill: "#78716c" })}
      {up(to - 80, 0, 50, top - TOP_THICK, { fill: "#78716c" })}
    </>
  );
  const board = (from = 0, to = w) => up(from, top - TOP_THICK, to - from, top, WOOD);
  const monitor = (cx: number) => (
    <>
      {up(cx - 30, top, 60, top + 90, { fill: "#9ca3af" })}
      {up(cx - 310, top + 90, 620, top + 440, { fill: INK })}
    </>
  );

  switch (plan.kind) {
    case "desk":
      return (
        <>
          {plan.screen && up(0, 0, w, h, { ...GLASS, fillOpacity: 0.45 })}
          {legs(0, w)}
          {board()}
          {plan.monitor && monitor(w / 2)}
        </>
      );
    case "l-desk": {
      const { returnW } = lDeskShape(size);
      const onRight = plan.side === "right";
      const x = onRight ? w - returnW : 0;
      return (
        <>
          {plan.screen && up(0, 0, w - returnW, h, { ...GLASS, fillOpacity: 0.45 })}
          {onRight ? legs(0, w - returnW) : legs(returnW, w)}
          {up(x, 0, returnW, plan.shelf ? h : Math.min(620, top - TOP_THICK), BODY)}
          {plan.shelf ? board(onRight ? 0 : returnW, onRight ? w - returnW : w) : board()}
          {monitor(onRight ? (w - returnW) / 2 : (w + returnW) / 2)}
        </>
      );
    }
    case "corner-desk":
      return (
        <>
          {up(0, 0, w, h, { ...GLASS, fillOpacity: 0.45 })}
          {legs(0, w)}
          {board()}
          {monitor(w - 450)}
        </>
      );
    case "cabinet-bench":
      return (
        <>
          {up(SHELF_D, top, (w - SHELF_D) * 0.85, Math.max(top, h - 60), { ...GLASS, fillOpacity: 0.45 })}
          {legs(SHELF_D, w)}
          {up(0, 0, SHELF_D, h, BODY)}
          {board(SHELF_D, w)}
          {monitor((SHELF_D + w) / 2)}
        </>
      );
    case "bench": {
      const { cols } = benchLayout(size);
      const unit = w / cols;
      return (
        <>
          {h > top && up(0, top, w, h, { ...GLASS, fillOpacity: 0.45 })}
          {Array.from({ length: cols }, (_, i) => (
            <g key={i}>
              {legs(unit * i, unit * (i + 1))}
              {monitor(unit * (i + 0.5))}
            </g>
          ))}
          {board()}
        </>
      );
    }
    case "star":
      return (
        <>
          {up(w * 0.1, top, w * 0.8, h, { ...GLASS, fillOpacity: 0.45 })}
          {legs(0, w)}
          {up(w / 2 - 25, 0, 50, top - TOP_THICK, { fill: "#78716c" })}
          {board()}
        </>
      );
    case "conference":
    case "table":
      return (
        <>
          {legs(w * 0.05, w * 0.95)}
          {board()}
        </>
      );
    case "chair": {
      const unit = w / plan.seats;
      const seat = plan.bar ? h * 0.68 : Math.min(450, h * 0.5);
      return (
        <>
          {Array.from({ length: plan.seats }, (_, i) => {
            const x = unit * i;
            return (
              <g key={i}>
                {up(x + unit * 0.08, seat, unit * 0.84, h, { ...SOFT, r: 10 })}
                {up(x + unit * 0.12, 0, unit * 0.06, seat, { fill: "#78716c" })}
                {up(x + unit * 0.82, 0, unit * 0.06, seat, { fill: "#78716c" })}
                {up(x, seat - 80, unit * (plan.seats > 1 ? 0.97 : 1), seat, { fill: "#57534e", r: 5 })}
              </g>
            );
          })}
        </>
      );
    }
    case "stool":
      return up(0, 0, w, h, { ...SOFT, r: 10 });
    case "sofa": {
      const arm = Math.min(180, w * 0.12);
      const seat = h * 0.55;
      const unit = (w - arm * 2) / plan.seats;
      return (
        <>
          {up(arm * 0.5, 60, w - arm, h, { ...SOFT, r: 10 })}
          {Array.from({ length: plan.seats }, (_, i) => up(arm + unit * i, seat * 0.55, unit, seat, { fill: "#ffffff", stroke: SOFT.stroke, r: 6 }, i))}
          {up(0, 0, arm, h * 0.75, { ...SOFT, r: 7 })}
          {up(w - arm, 0, arm, h * 0.75, { ...SOFT, r: 7 })}
        </>
      );
    }
    case "bed":
      if (plan.bunk) {
        return (
          <>
            {up(0, 0, 50, h, { fill: "#78716c" })}
            {up(w - 50, 0, 50, h, { fill: "#78716c" })}
            {up(0, 300, w, 450, SOFT)}
            {up(0, h * 0.66, w, h * 0.66 + 150, SOFT)}
          </>
        );
      }
      return h <= 300 ? (
        up(0, 0, w, h, { ...SOFT, r: 5 })
      ) : (
        <>
          {up(0, 0, w, h, BODY)}
          {up(0, 120, w, Math.min(500, h), { ...SOFT, r: 6 })}
        </>
      );
    case "cabinet": {
      return (
        <>
          {up(0, 0, w, h, BODY)}
          {Array.from({ length: Math.max(0, plan.doors - 1) }, (_, i) => {
            const x = (w / plan.doors) * (i + 1) * s;
            return <line key={i} x1={x} x2={x} y1={-(h - 40) * s} y2={-60 * s} {...LINE} />;
          })}
        </>
      );
    }
    case "shelf":
      return (
        <>
          {up(0, 0, 50, h, BODY)}
          {up(w - 50, 0, 50, h, BODY)}
          {[0.08, 0.36, 0.64, 0.95].map((f, i) => up(0, h * f, w, h * f + 50, BODY, i))}
        </>
      );
    case "counter":
      return (
        <>
          {up(0, 0, w, h, BODY)}
          {up(0, h - 50, w, h, WOOD)}
        </>
      );
    case "outline":
      return up(0, 0, w, h, BODY);
  }
}

function Person({ s }: { s: number }) {
  const p = (n: number) => n * s;
  return (
    <g fill="#d6d3d1">
      <circle cx={0} cy={-p(PERSON_H - 115)} r={p(115)} />
      <path
        d={`M ${-p(220)} ${-p(1180)} Q ${-p(220)} ${-p(1430)} 0 ${-p(1430)} Q ${p(220)} ${-p(1430)} ${p(220)} ${-p(1180)} V ${-p(800)} H ${p(140)} V 0 H ${p(20)} V ${-p(760)} H ${-p(20)} V 0 H ${-p(140)} V ${-p(800)} H ${-p(220)} Z`}
      />
    </g>
  );
}

// Seated work needs room behind each chair; everything else just needs its
// own footprint.
function clearance(plan: BlueprintPlan): { w: number; d: number } | null {
  switch (plan.kind) {
    case "desk":
    case "l-desk":
    case "corner-desk":
    case "counter":
      return { w: 1200, d: 1200 };
    case "bench":
    case "cabinet-bench":
    case "star":
    case "conference":
      return { w: 1200, d: 2400 };
    case "table":
      return plan.chairs > 0 ? { w: 1200, d: 2400 } : null;
    default:
      return null;
  }
}

function hasMonitor(plan: BlueprintPlan) {
  if (plan.kind === "desk") return plan.monitor;
  return ["l-desk", "corner-desk", "cabinet-bench", "bench"].includes(plan.kind);
}

function hasChairs(plan: BlueprintPlan) {
  return clearance(plan) !== null;
}

// Shapes whose inner proportions aren't listed anywhere, only their overall size.
function isApproximate(plan: BlueprintPlan) {
  return !["desk", "table", "conference", "outline"].includes(plan.kind);
}

export function SizeBlueprint({
  sizes,
  activeIndex,
  plan: basePlan,
  side,
  orientationLabel,
  t,
}: {
  sizes: BlueprintSize[];
  activeIndex: number;
  plan: BlueprintPlan;
  // Set when the customer picked a left/right version of an L-shaped desk.
  side?: Side;
  orientationLabel?: string;
  t: T;
}) {
  const [view, setView] = useState<"top" | "front">("top");
  const active = sizes[activeIndex] ?? sizes[0];
  if (!active) return null;
  const plan: BlueprintPlan = basePlan.kind === "l-desk" && side ? { ...basePlan, side } : basePlan;

  // Scaled to the largest listed size, so switching sizes shows the change.
  const maxW = Math.max(...sizes.map((v) => v.widthMm));
  const maxD = Math.max(...sizes.map((v) => v.depthMm));
  const maxH = Math.max(...sizes.map((v) => v.heightMm));
  const over = overhang(plan, active);

  const topS = Math.min(470 / (maxW + over.left + over.right), 400 / (maxD + over.above + over.below));
  const topLeft = CENTER_X - ((active.widthMm + over.left + over.right) * topS) / 2 + over.left * topS;
  const topY = TOP + over.above * topS;
  const topBottom = topY + active.depthMm * topS;

  const personSpace = 600;
  const frontH = Math.max(maxH, PERSON_H, active.heightMm + 200);
  const frontS = Math.min(470 / (maxW + personSpace), 320 / frontH);
  const frontLeft = CENTER_X - ((active.widthMm + personSpace) * frontS) / 2;
  const floorY = TOP + frontH * frontS;

  const room = clearance(plan);
  const w = Math.round(active.widthMm);
  const d = Math.round(active.depthMm);
  const h = Math.round(active.heightMm);

  const tabs: { id: "top" | "front"; label: string }[] = [
    { id: "top", label: t("แปลนบน", "Top-Down", "俯视图") },
    { id: "front", label: t("ด้านหน้า", "Front", "正视图") },
  ];
  const svg = (height: number, children: ReactNode) => (
    <svg viewBox={`0 0 ${VIEW_W} ${height}`} className="w-full h-auto" aria-hidden="true">
      <Defs />
      {children}
    </svg>
  );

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
          <div className="flex items-center gap-2 text-[11px] font-mono">
            <span className="px-2 py-0.5 rounded bg-[#F8F7F5] border border-[#E8E5E0] text-[#1A1A1A] font-medium">
              {`${w} × ${d} × ${h} mm`}
            </span>
            {orientationLabel && (
              <span className="px-2 py-0.5 rounded bg-[#C9A876]/15 text-[#7a6040] font-medium">{orientationLabel}</span>
            )}
          </div>
        </div>

        <div
          className="p-3 sm:p-5"
          style={{
            backgroundColor: "#F8F7F5",
            backgroundImage: "radial-gradient(#D6D3D1 1.1px, transparent 1.1px)",
            backgroundSize: "18px 18px",
          }}
        >
          {view === "top"
            ? svg(
                topBottom + over.below * topS + 30,
                <>
                  <g transform={`translate(${topLeft}, ${topY})`}>
                    <TopShape size={active} plan={plan} s={topS} />
                  </g>
                  {/* Width line sits above any chairs behind the product */}
                  <WidthAndSideDims left={topLeft} right={topLeft + active.widthMm * topS} top={topY} bottom={topBottom} width={w} side={d} lift={over.above * topS} outset={over.left * topS} />
                </>
              )
            : svg(
                floorY + 26,
                <>
                  <line x1="40" y1={floorY} x2={VIEW_W - 20} y2={floorY} stroke={INK} strokeOpacity="0.2" strokeWidth="2" />
                  <g transform={`translate(${frontLeft + (active.widthMm + 350) * frontS}, ${floorY})`}>
                    <Person s={frontS} />
                  </g>
                  <g transform={`translate(${frontLeft}, ${floorY})`}>
                    <FrontShape size={active} plan={plan} s={frontS} />
                  </g>
                  <WidthAndSideDims
                    left={frontLeft}
                    right={frontLeft + active.widthMm * frontS}
                    top={floorY - active.heightMm * frontS}
                    bottom={floorY}
                    width={w}
                    side={h}
                    lift={hasMonitor(plan) ? Math.max(0, DESK_TOP + 440 - active.heightMm) * frontS : 0}
                  />
                </>
              )}
        </div>

        <div className="px-4 sm:px-6 py-2.5 border-t border-[#E8E5E0] flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[#6B6B6B]">
          <span className="flex items-center gap-1.5">
            <span className="w-3 h-1.5 rounded-sm bg-[#b45309]" />
            {t("เส้นบอกขนาด (mm)", "Dimensions (mm)", "尺寸标注 (mm)")}
          </span>
          {view === "front" && (
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#d6d3d1]" />
              {t("คนสูง 170 ซม. ใช้เทียบขนาด", "170 cm person for scale", "170厘米人形，供比例参考")}
            </span>
          )}
          {view === "top" && hasChairs(plan) && (
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full border border-[#1c1917] bg-white" />
              {plan.kind === "table"
                ? t("เก้าอี้ในชุด วาดโดยประมาณ", "Chairs in the set, drawn approximately", "套装内椅子，仅为示意")
                : t("เก้าอี้และจอ ใช้เทียบขนาด ไม่รวมในชุด", "Chairs and monitors for scale, not included", "椅子和显示器仅供比例参考，不含在内")}
            </span>
          )}
          {isApproximate(plan) && (
            <span>
              {t("รูปทรงด้านในวาดโดยประมาณ", "Inner proportions are approximate", "内部比例仅为示意")}
            </span>
          )}
        </div>
      </div>

      <div className="bg-[#F8F7F5] rounded-xl border border-[#E8E5E0] p-3.5 flex items-center gap-3">
        <div className="w-8 h-8 rounded-lg bg-white border border-[#E8E5E0] flex items-center justify-center text-[#b45309] shrink-0">
          {view === "top" ? <Maximize2 size={15} /> : <Ruler size={15} />}
        </div>
        <div className="flex-1 flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-[10px] text-[#6B6B6B]">
              {view === "front"
                ? t("ความสูงรวม", "Overall height", "总高度")
                : room
                  ? t("พื้นที่แนะนำขั้นต่ำ (ประมาณ)", "Suggested min. space (approx.)", "建议最小空间（约）")
                  : t("พื้นที่วาง", "Footprint", "占地尺寸")}
            </p>
            <p className="font-mono font-semibold text-[#1A1A1A] mt-0.5">
              {view === "front"
                ? `${h} mm`
                : `${Math.round((w + (room?.w ?? 0)) / 10)} × ${Math.round((d + (room?.d ?? 0)) / 10)} cm`}
            </p>
          </div>
          {view === "top" && room && (
            <p className="text-[11px] text-[#6B6B6B]">
              {t("เผื่อระยะเดินและดึงเก้าอี้แล้ว", "Includes room to walk and pull out chairs.", "已预留走动和拉椅空间。")}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
