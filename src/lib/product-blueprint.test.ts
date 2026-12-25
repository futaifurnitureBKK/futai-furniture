import { describe, expect, it } from "vitest";
import { benchLayout, blueprintPlan, parseSizeDims, productSize } from "./product-blueprint";

const dims = (raw: string) => {
  const s = parseSizeDims(raw);
  return s && [s.widthMm, s.depthMm, s.heightMm];
};
const kind = (sku: string, category_slug: string, name_th: string) => blueprintPlan({ sku, category_slug, name_th }).kind;

describe("parseSizeDims", () => {
  it("reads the separators admins type", () => {
    expect(dims("1200 x 600 x 750 mm")).toEqual([1200, 600, 750]);
    expect(dims("1420*1420*1100MM")).toEqual([1420, 1420, 1100]);
    expect(dims("(กว้าง×ลึก×สูง) 720 × 720 × 1170 มม.")).toEqual([720, 720, 1170]);
  });

  it("converts centimetres, including Thai units and small sizes with no unit", () => {
    expect(dims("120x60x75 cm")).toEqual([1200, 600, 750]);
    expect(dims("90 x 35 x 180 ซม.")).toEqual([900, 350, 1800]);
    expect(dims("48*59*81.5")).toEqual([480, 590, 815]);
    expect(dims("760 x 600 x 400 mm")).toEqual([760, 600, 400]);
  });

  it("trusts W/D/H letters over position", () => {
    expect(dims("D720 x W595 x H790 mm")).toEqual([595, 720, 790]);
    expect(dims("2400Wx1825Dx760 mm")).toEqual([2400, 1825, 760]);
    expect(dims("2000xD1800xH750 mm")).toEqual([2000, 1800, 750]);
    expect(dims("W1800*D1600*H750 W2000*D1650*H750")).toEqual([1800, 1600, 750]);
  });

  it("rejects sizes it can't read whole", () => {
    expect(dims("1200 x 2000 mm")).toBeNull();
    expect(dims("1320×600×430/650 มม.")).toBeNull();
    expect(dims("ขนาดมาตรฐาน")).toBeNull();
  });
});

it("turns height-first listings the right way round", () => {
  const s = productSize("DM-W136", "1800 x 850 x 420 mm")!;
  expect([s.widthMm, s.depthMm, s.heightMm]).toEqual([850, 420, 1800]);
});

it("draws each product as what it is", () => {
  expect(kind("CB-02", "executive-desk", "โต๊ะผู้บริหาร")).toBe("l-desk");
  expect(kind("SJ-205", "office-desk", "โต๊ะพับมีล้อ")).toBe("desk");
  expect(kind("HJ-783", "office-chair", "เก้าอี้สำนักงานตาข่าย")).toBe("chair");
  expect(kind("VC-2405", "dining-table", "เก้าอี้ทานอาหาร")).toBe("chair");
  expect(kind("T-836", "sofa", "โซฟาผ้า 2 ที่นั่ง")).toBe("sofa");
  expect(kind("MC-LY1808", "apartment", "ตู้เสื้อผ้า 2 บาน")).toBe("cabinet");
  expect(kind("QT2401", "office-desk", "เคาน์เตอร์ต้อนรับ")).toBe("counter");
  expect(kind("X", "new-category", "สินค้าใหม่")).toBe("outline");
  expect(blueprintPlan({ sku: "ML02048", category_slug: "dining-table", name_th: "ชุดโต๊ะอาหาร 1 โต๊ะ 4 เก้าอี้" })).toEqual({ kind: "table", chairs: 4 });
});

it("seats a face-to-face desk by its footprint", () => {
  expect(benchLayout(parseSizeDims("3600x1200x750 mm")!)).toEqual({ cols: 3, rows: 2 });
  expect(benchLayout(parseSizeDims("1200*600*1050mm")!)).toEqual({ cols: 1, rows: 1 });
});
