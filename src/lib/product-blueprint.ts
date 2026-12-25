import type { Product } from "@/types";

export interface BlueprintSize {
  raw: string;
  widthMm: number;
  depthMm: number;
  heightMm: number;
}

const NUM = String.raw`([wdh]?)\s*(\d+(?:\.\d+)?)\s*([wdh]?)`;
const DIMS = new RegExp(String.raw`${NUM}\s*[x*×]\s*${NUM}\s*[x*×]\s*${NUM}(?![\d.]|\s*\/)\s*(cm|mm|ซม|มม)?`, "i");

// Below this, a size typed without a unit can only be centimetres: no product
// is under 40 cm on its longest side.
const UNITLESS_CM_MAX = 400;

// Pulls width/depth/height out of a dimensions string like
// "2000xD1800xH750 mm", "90 x 35 x 180 ซม.", "D720 x W595 x H790 mm" or
// "1420*1420*1100MM", wherever in a longer string it sits. W/D/H letters win
// over position. Everything is normalized to mm.
export function parseSizeDims(raw: string): BlueprintSize | null {
  const m = raw.match(DIMS);
  if (!m) return null;
  const values = [m[2], m[5], m[8]].map(parseFloat);
  const labels = [m[1] || m[3], m[4] || m[6], m[7] || m[9]].map((l) => l.toLowerCase());
  const unit = (m[10] ?? "").toLowerCase();
  const isCm = unit === "cm" || unit === "ซม" || (!unit && Math.max(...values) < UNITLESS_CM_MAX);
  const mm = values.map((v) => v * (isCm ? 10 : 1));

  const at = { w: labels.indexOf("w"), d: labels.indexOf("d"), h: labels.indexOf("h") };
  const labelled = at.w >= 0 && at.d >= 0 && at.w !== at.d;
  const w = labelled ? at.w : 0;
  const d = labelled ? at.d : 1;
  return { raw, widthMm: mm[w], depthMm: mm[d], heightMm: mm[3 - w - d] };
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

export type BlueprintPlan =
  | { kind: "desk"; screen: boolean; monitor: boolean }
  | { kind: "l-desk"; side: Side; shelf: boolean; screen: boolean }
  | { kind: "corner-desk" }
  | { kind: "cabinet-bench" }
  | { kind: "bench" }
  | { kind: "star" }
  | { kind: "conference" }
  | { kind: "table"; chairs: number }
  | { kind: "chair"; seats: number; bar: boolean }
  | { kind: "stool" }
  | { kind: "sofa"; seats: number }
  | { kind: "bed"; bunk: boolean }
  | { kind: "cabinet"; doors: number }
  | { kind: "shelf" }
  | { kind: "counter" }
  | { kind: "outline" };

export type Side = "left" | "right";

// The catalog has no "shape" field, so these were read off each product's
// photo. Side is where the return sits for the person using the desk.
const L_DESKS: Record<string, { side: Side; shelf?: boolean; screen?: boolean }> = {
  "QC-A1503": { side: "right", shelf: true, screen: true },
  H256: { side: "left", shelf: true },
  "QC-D1801": { side: "right" },
  "FL-ZZ-104": { side: "right" },
  "FL-ZZ-70B": { side: "right" },
  "FL-MD-T02": { side: "right" },
  "FL-RG-T10A": { side: "right" },
  wy63d1808: { side: "left" },
  Y2505220: { side: "right" },
  "UHY-D0318": { side: "left" },
  T02: { side: "right" },
  T03A: { side: "right" },
  "HS-B02-1816": { side: "right" },
  "UMK-D0118": { side: "left" },
  "CB-02": { side: "right" },
  G605: { side: "right" },
  "QS-02": { side: "right" },
};
const CORNER_DESKS = new Set(["FT-PF006", "FT-PF008", "FT-PF012", "FT-PF019", "Y2505216-1", "H224L"]);
const CABINET_BENCHES = new Set(["UMK-D1015", "QC-A1508"]);
const BENCHES = new Set([
  "9006", "DZ2404", "YN-K620", "KY-T01", "YN-05", "QC-A2401", "YN-01-4", "FL-TS-PO5", "GC-P05S-4", "P01-4", "B-P02-4",
]);
const SCREENED_DESKS = new Set(["Y2505214", "K26-KK101-12S", "UMK-D0912", "DZ1201", "H220", "SM-A1202"]);

// Listed as height x width x depth instead of width x depth x height.
const HEIGHT_FIRST = new Set([
  "DM-W138", "DM-W136", "DM-W038", "DM-W147", "DM-W073", "DM-W067", "DM-W700", "DM-W045", "AFT-018", "TSL-TB128", "HF-317",
]);

export function productSize(sku: string, raw: string): BlueprintSize | null {
  const size = parseSizeDims(raw);
  if (!size || !HEIGHT_FIRST.has(sku)) return size;
  return { raw, heightMm: size.widthMm, widthMm: size.depthMm, depthMm: size.heightMm };
}

function countIn(name: string, pattern: RegExp): number {
  const m = name.match(pattern);
  return m ? parseInt(m[1], 10) : 0;
}

export function blueprintPlan(product: Pick<Product, "sku" | "category_slug" | "name_th">): BlueprintPlan {
  const { sku, category_slug: category, name_th: name } = product;

  const l = L_DESKS[sku];
  if (l) return { kind: "l-desk", side: l.side, shelf: l.shelf ?? false, screen: l.screen ?? false };
  if (CORNER_DESKS.has(sku)) return { kind: "corner-desk" };
  if (CABINET_BENCHES.has(sku)) return { kind: "cabinet-bench" };
  if (BENCHES.has(sku)) return { kind: "bench" };
  if (sku === "G633") return { kind: "star" };
  // Its listed 1500 x 600 mm can't hold the two seats and cabinet in its photo.
  if (sku === "MZ513") return { kind: "outline" };

  const seats = countIn(name, /(\d+)\s*ที่นั่ง/);
  if (/เคาน์เตอร์/.test(name)) return { kind: "counter" };
  if (/นักเรียน/.test(name)) return { kind: "desk", screen: false, monitor: false };
  if (/^(ชุดโต๊ะ|โต๊ะไพ่)|โต๊ะน้ำชา/.test(name)) {
    return { kind: "table", chairs: countIn(name, /(\d+)\s*เก้าอี้/) || countIn(name, /เก้าอี้\s*(\d+)/) };
  }

  switch (category) {
    case "office-desk":
    case "executive-desk":
    case "workstation":
      return { kind: "desk", screen: SCREENED_DESKS.has(sku), monitor: true };
    case "conference-table":
      return { kind: "conference" };
    case "office-chair":
      return { kind: "chair", seats: Math.max(1, seats), bar: /บาร์/.test(name) };
    case "lounge-chair":
      return /^สตูล/.test(name) ? { kind: "stool" } : { kind: "chair", seats: Math.max(1, seats), bar: /บาร์/.test(name) };
    case "dining-table":
      return /^เก้าอี้/.test(name) ? { kind: "chair", seats: 1, bar: false } : { kind: "table", chairs: 0 };
    case "tea-table":
      return { kind: "table", chairs: 0 };
    case "sofa":
      if (/corner/i.test(name)) return { kind: "outline" };
      return /ม้านั่ง|พัฟ/.test(name) ? { kind: "stool" } : { kind: "sofa", seats: seats || (/เดี่ยว/.test(name) ? 1 : 2) };
    case "bed-mattress":
      return { kind: "bed", bunk: /สองชั้น/.test(name) };
    case "wood-cabinet":
    case "metal-cabinet":
      return { kind: "cabinet", doors: countIn(name, /(\d+)\s*บาน/) };
    case "shelf":
      return { kind: "shelf" };
    case "apartment":
      if (/^ตู้|^โต๊ะข้าง/.test(name)) return { kind: "cabinet", doors: countIn(name, /(\d+)\s*บาน/) };
      return /^โต๊ะทำงาน/.test(name) ? { kind: "desk", screen: false, monitor: true } : { kind: "outline" };
    default:
      return { kind: "outline" };
  }
}

// Face-to-face desks: how many work places the footprint really holds.
export function benchLayout(size: BlueprintSize): { cols: number; rows: number } {
  return { cols: Math.max(1, Math.round(size.widthMm / 1200)), rows: size.depthMm >= 1000 ? 2 : 1 };
}
