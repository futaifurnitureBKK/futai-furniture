import type { CartItemColor, Product } from "@/types";

type Translate = (th: string, en: string, zh: string) => string;
type Label = { th: string; en: string; zh: string };

// The DP partition-desk series as the owner wants it presented: three
// standard layouts, plus a desktop and a partition finish. DP1420 and DP2820
// are real catalog products. DP2820-X2 has no products row — it is two DP2820
// units joined back to back, so it is always ordered as DP2820 × 2.
export type PartitionLayout = "single" | "double" | "cross";

export interface PartitionModel {
  id: "DP1420" | "DP2820" | "DP2820-X2";
  // Catalog SKU that is actually added to the cart / quoted, and how many
  // of it make up one set of this model.
  orderSku: "DP1420" | "DP2820";
  unitsPerSet: number;
  layout: PartitionLayout;
  seats: number;
  widthMm: number;
  depthMm: number;
  heightMm: number;
  title: Label;
  desc: Label;
}

export const PARTITION_MODELS: PartitionModel[] = [
  {
    id: "DP1420",
    orderSku: "DP1420",
    unitsPerSet: 1,
    layout: "single",
    seats: 1,
    widthMm: 1420,
    depthMm: 1420,
    heightMm: 1100,
    title: { th: "1 ที่นั่ง (Single)", en: "1 seat (Single)", zh: "1人位（单人）" },
    desc: {
      th: "โต๊ะทำงานเข้ามุมโค้งตัว L เดี่ยว พร้อมพาร์ทิชั่นและตู้ลิ้นชัก",
      en: "Single curved L-shaped corner desk with partition and drawer cabinet",
      zh: "单人弧形L型转角桌，配屏风和抽屉柜",
    },
  },
  {
    id: "DP2820",
    orderSku: "DP2820",
    unitsPerSet: 1,
    layout: "double",
    seats: 2,
    widthMm: 2820,
    depthMm: 1420,
    heightMm: 1100,
    title: { th: "2 ที่นั่งต่อคู่", en: "2 seats, paired", zh: "2人位（双拼）" },
    desc: {
      th: "โต๊ะ 2 ชุดหันข้างชนกัน ใช้ผนังพาร์ทิชั่นกลางร่วมกัน",
      en: "Two desks side by side sharing the center partition",
      zh: "两套并排，共用中间屏风",
    },
  },
  {
    id: "DP2820-X2",
    orderSku: "DP2820",
    unitsPerSet: 2,
    layout: "cross",
    seats: 4,
    widthMm: 2820,
    depthMm: 2820,
    heightMm: 1100,
    title: { th: "4 ที่นั่ง (แบบตัว +)", en: "4 seats (plus cluster)", zh: "4人位（十字形）" },
    desc: {
      th: "ต่อคู่ 2 ชุดชนมุมกลางแบบกากบาท (Plus/Cross Cluster)",
      en: "Two DP2820 pairs joined at the center in a cross",
      zh: "两套DP2820在中心十字拼接",
    },
  },
];

// Desktop height. products.dimensions only carries the overall 1100 mm
// partition height; 750 mm comes from the owner's reference configurator.
export const PARTITION_DESK_TOP_MM = 750;

export interface WoodFinish {
  id: string;
  name: Label;
  // Kept in stock. Every other finish is made to order (CUSTOM_LEAD_TIME).
  ready?: boolean;
  fill: string;
  stroke: string;
  label: string;
}

export interface FabricFinish {
  id: string;
  name: Label;
  // Kept in stock. Every other finish is made to order (CUSTOM_LEAD_TIME).
  ready?: boolean;
  fill: string;
  stroke: string;
}

export const WOOD_FINISHES: WoodFinish[] = [
  { id: "oak", ready: true, name: { th: "Light Oak", en: "Light Oak", zh: "浅橡木色" }, fill: "#e8d5b5", stroke: "#b89f78", label: "#7a5f35" },
  { id: "walnut", name: { th: "Walnut", en: "Walnut", zh: "胡桃木色" }, fill: "#6d4c3d", stroke: "#3f2a21", label: "#f5ebe0" },
  { id: "white", name: { th: "Pure White", en: "Pure White", zh: "纯白色" }, fill: "#f5f5f4", stroke: "#a8a29e", label: "#57534e" },
];

export const FABRIC_FINISHES: FabricFinish[] = [
  { id: "beige", ready: true, name: { th: "Warm Beige", en: "Warm Beige", zh: "暖米色" }, fill: "#d6cfc2", stroke: "#9c9282" },
  { id: "slate", name: { th: "Slate Gray", en: "Slate Gray", zh: "石板灰" }, fill: "#94a3b8", stroke: "#475569" },
  { id: "blue", name: { th: "Soft Blue", en: "Soft Blue", zh: "浅蓝色" }, fill: "#bfdbfe", stroke: "#3b82f6" },
];

export const CUSTOM_LEAD_TIME: Label = {
  th: "สั่งทำ 25-30 วัน",
  en: "Made to order, 25-30 days",
  zh: "定制 25-30天",
};

// One made-to-order finish makes the whole desk made to order.
export function isMadeToOrder(wood: WoodFinish, fabric: FabricFinish): boolean {
  return !wood.ready || !fabric.ready;
}

export function findWood(id: string | null): WoodFinish {
  return WOOD_FINISHES.find((w) => w.id === id) ?? WOOD_FINISHES[0];
}

export function findFabric(id: string | null): FabricFinish {
  return FABRIC_FINISHES.find((f) => f.id === id) ?? FABRIC_FINISHES[0];
}

// The model a product page opens on. `layout=x2` only means something on the
// DP2820 page, since that is the product DP2820-X2 is built from.
export function findPartitionModel(sku: string, layoutParam: string | null): PartitionModel | undefined {
  if (sku === "DP2820" && layoutParam === "x2") return PARTITION_MODELS.find((m) => m.id === "DP2820-X2");
  return PARTITION_MODELS.find((m) => m.id === sku);
}

export function partitionModelHref(
  model: PartitionModel,
  wood: WoodFinish,
  fabric: FabricFinish,
  blueprint: boolean
): string {
  const params = new URLSearchParams({ top: wood.id, fabric: fabric.id });
  if (blueprint) params.set("view", "blueprint");
  if (model.id === "DP2820-X2") params.set("layout", "x2");
  return `/product/${model.orderSku}?${params}`;
}

export function dimsText(m: PartitionModel): string {
  return `${m.widthMm} × ${m.depthMm} × ${m.heightMm} mm`;
}

// Minimum room keeps 900 mm clear on every side, comfortable keeps 1200 mm.
export function roomFit(m: PartitionModel) {
  return {
    minW: m.widthMm + 1800,
    minD: m.depthMm + 1800,
    comfortW: m.widthMm + 2400,
    comfortD: m.depthMm + 2400,
  };
}

// Cart lines and order snapshots already carry a color label, so the finish
// (and the cross layout) travels through checkout in that field.
export function partitionCartColor(m: PartitionModel, wood: WoodFinish, fabric: FabricFinish): CartItemColor {
  const cross = m.id === "DP2820-X2";
  const custom = isMadeToOrder(wood, fabric);
  return {
    label_th: `ท็อป ${wood.name.th} · ผ้า ${fabric.name.th}${cross ? " · วางแบบตัว + (DP2820-X2)" : ""}${custom ? ` · ${CUSTOM_LEAD_TIME.th}` : ""}`,
    label_en: `${wood.name.en} top · ${fabric.name.en} fabric${cross ? " · plus layout (DP2820-X2)" : ""}${custom ? ` · ${CUSTOM_LEAD_TIME.en}` : ""}`,
    label_zh: `桌面 ${wood.name.zh} · 屏风 ${fabric.name.zh}${cross ? " · 十字形布局 (DP2820-X2)" : ""}${custom ? ` · ${CUSTOM_LEAD_TIME.zh}` : ""}`,
    hex: wood.fill,
  };
}

// Always Thai: this is what the sales team reads in the admin and on LINE.
export function partitionQuoteOptions(m: PartitionModel, wood: WoodFinish, fabric: FabricFinish, sets: number): string {
  const model =
    m.unitsPerSet > 1 ? `${m.id} จำนวน ${sets} ชุด (= ${m.orderSku} ${sets * m.unitsPerSet} ชุด วางแบบตัว +)` : m.id;
  return `รุ่น ${model}, สีท็อป: ${wood.name.th}, สีผ้าพาร์ทิชั่น: ${fabric.name.th}${
    isMadeToOrder(wood, fabric) ? ` (${CUSTOM_LEAD_TIME.th})` : ""
  }`;
}

export function pick(label: Label, t: Translate): string {
  return t(label.th, label.en, label.zh);
}

// Which model each uploaded photo actually shows, in display order. The admin
// keeps nearly all of the series' photos on DP1420, so without this every
// layout's photos appear under the single desk. "other" is a layout that is
// not one of the three models (desks in a row or a U), so it is not shown.
const PHOTO_BASE = "https://2voda5kg7n45c9cm.public.blob.vercel-storage.com/products/";
const PHOTO_MODEL: [file: string, model: PartitionModel["id"] | "other"][] = [
  ["3222c6c5-116c-4bd0-8953-5c09b2981a0e.png", "DP1420"],
  ["56a62830-8bb6-47b9-ac18-cdb470c14c86.avif", "DP1420"],
  ["6b362ce7-7027-4575-b80c-9307d42de7b5.avif", "DP1420"],
  ["6e280998-39fc-4cd3-8070-e29be6723984.png", "DP2820"],
  ["a20f0aeb-c98f-4ae8-a86e-06c06033c215.avif", "DP2820"],
  ["1ca5e059-865c-4d2a-bb3e-9f10422298ab.avif", "DP2820-X2"],
  ["21facf09-206a-4677-b754-3fa0d633e9ae.avif", "DP2820-X2"],
  ["945c1210-55f0-4d64-8897-b451cb9696a3.avif", "other"],
  ["f8ab3332-50f0-47a6-8397-4cd35bb7a6cc.avif", "other"],
  ["093c6238-69ca-4ba3-8001-329b9b085810.avif", "other"],
  ["37625a9f-0449-4d05-af43-ae180e6df78f.avif", "other"],
  // The single desk again, uploaded as DP2820's only photo.
  ["bcdeaf86-fc6c-41b0-bbe7-f988783b9499.png", "other"],
];
const MODEL_BY_PHOTO = new Map(PHOTO_MODEL.map(([file, model]) => [PHOTO_BASE + file, model]));

// Photos to show for a model. Anything the admin uploads later is not in the
// list above, so it shows first on the product it was uploaded to.
export function partitionPhotos(model: PartitionModel, product: Pick<Product, "images">): string[] {
  const added = model.id === model.orderSku ? product.images.filter((src) => !MODEL_BY_PHOTO.has(src)) : [];
  const known = PHOTO_MODEL.filter(([, id]) => id === model.id).map(([file]) => PHOTO_BASE + file);
  return [...added, ...known];
}

// A product's own photos for listings, link previews and search engines.
export function productPhotos(product: Pick<Product, "sku" | "images">): string[] {
  const model = findPartitionModel(product.sku, null);
  return model ? partitionPhotos(model, product) : product.images;
}
