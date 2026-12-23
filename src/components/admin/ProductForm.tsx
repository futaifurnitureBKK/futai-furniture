"use client";
import { useState, FormEvent } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ArrowUp, ArrowDown, PackageSearch, ChevronDown, ChevronUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ImageUploader } from "@/components/admin/ImageUploader";
import { RichTextEditor } from "@/components/admin/RichTextEditor";
import { CATEGORIES } from "@/data/mock";
import type { Product, StockStatus } from "@/types";

// Stock's category keys don't match the storefront's category slugs 1:1 —
// only map the ones that clearly correspond; anything else is left for
// whoever is filling in the form to pick by hand.
const STOCK_CATEGORY_TO_SLUG: Record<string, string> = {
  "boss-desk": "executive-desk",
  "meeting-table": "conference-table",
  "task-desk": "office-desk",
  "workstation": "workstation",
  "office-chair": "office-chair",
  "office-sofa": "sofa",
  "tea-table": "tea-table",
  "apartment": "apartment",
  "lounge-chair": "lounge-chair",
  "dining": "dining-table",
  "bedroom": "bed-mattress",
  "shelf": "shelf",
};

function escapeHtml(s: string) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

interface StockVariantPick {
  size_text: string;
  price: number | null;
  available: number;
  archived: boolean;
}

interface StockProductPick {
  code: string;
  category: string;
  description: string | null;
  image_url: string | null;
  image_urls: string[] | null;
  stock_variants: StockVariantPick[];
}

const STOCK_OPTIONS: { value: StockStatus; label: string }[] = [
  { value: "in_stock", label: "มีสินค้า" },
  { value: "out_of_stock", label: "สินค้าหมด" },
  { value: "on_order", label: "สั่งจอง" },
];

interface ColorVariantInput {
  label_th: string;
  hex: string;
  images: string[];
}

interface SeatVariantInput {
  seats: string;
  size: string;
  images: string[];
}

interface OrientationVariantInput {
  label_th: string;
  images: string[];
}

interface SizeVariantInput {
  size: string;
  images: string[];
}

export interface ProductFormValues {
  sku: string;
  name_th: string;
  category_slug: string;
  description_th: string;
  dimensions: string;
  price: string;
  stock_status: StockStatus;
  images: string[];
  tags: string;
  colorVariants: ColorVariantInput[];
  seatVariants: SeatVariantInput[];
  orientationVariants: OrientationVariantInput[];
  sizeVariants: SizeVariantInput[];
  is_featured: boolean;
  is_active: boolean;
}

function toFormValues(p?: Product): ProductFormValues {
  return {
    sku: p?.sku ?? "",
    name_th: p?.name_th ?? "",
    category_slug: p?.category_slug ?? CATEGORIES[0].slug,
    description_th: p?.description_th ?? "",
    dimensions: p?.dimensions ?? "",
    price: p?.price != null ? String(p.price) : "",
    stock_status: p?.stock_status ?? "in_stock",
    images: p?.images ?? [],
    tags: p?.tags?.join(", ") ?? "",
    colorVariants: p?.color_variants?.map((v) => ({ label_th: v.label_th, hex: v.hex, images: v.images })) ?? [],
    seatVariants: p?.seat_variants?.map((v) => ({ seats: String(v.seats), size: v.size ?? "", images: v.images })) ?? [],
    orientationVariants: p?.orientation_variants?.map((v) => ({ label_th: v.label_th, images: v.images })) ?? [],
    sizeVariants: p?.size_variants?.map((v) => ({ size: v.size, images: v.images })) ?? [],
    is_featured: p?.is_featured ?? false,
    is_active: p?.is_active ?? true,
  };
}

export function ProductForm({
  mode,
  product,
}: {
  mode: "new" | "edit";
  product?: Product;
}) {
  const router = useRouter();
  const [values, setValues] = useState<ProductFormValues>(toFormValues(product));
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");

  // "ดึงข้อมูลจาก Stock" — only offered in "new" mode. Lets whoever is adding
  // a storefront product start from a Stock item's code/photos/size instead
  // of retyping them; the Thai name still has to be written/reviewed by hand
  // (Stock has no per-language names), and everything pulled in stays
  // editable before saving. `stockPulls` forces RichTextEditor to remount —
  // it only applies `value` as TipTap's initial content, so just setting
  // description_th state wouldn't otherwise update the visible editor.
  const [stockPickerOpen, setStockPickerOpen] = useState(false);
  const [stockLoading, setStockLoading] = useState(false);
  const [stockList, setStockList] = useState<StockProductPick[] | null>(null);
  const [stockQuery, setStockQuery] = useState("");
  const [stockPulls, setStockPulls] = useState(0);

  function set<K extends keyof ProductFormValues>(key: K, value: ProductFormValues[K]) {
    setValues((v) => ({ ...v, [key]: value }));
  }

  async function toggleStockPicker() {
    const next = !stockPickerOpen;
    setStockPickerOpen(next);
    if (next && stockList === null) {
      setStockLoading(true);
      try {
        const res = await fetch("/api/admin/stock?archived=false");
        const data = await res.json();
        setStockList(res.ok ? (data.products as StockProductPick[]) : []);
      } catch {
        setStockList([]);
      } finally {
        setStockLoading(false);
      }
    }
  }

  function applyStockProduct(p: StockProductPick) {
    const activeVariants = p.stock_variants.filter((v) => !v.archived);
    const sized = activeVariants.find((v) => v.size_text);
    const priced = activeVariants.find((v) => v.price != null);
    const anyAvailable = activeVariants.some((v) => v.available > 0);
    const images = Array.from(
      new Set([p.image_url, ...(p.image_urls ?? [])].filter((u): u is string => !!u))
    );
    const mappedSlug = STOCK_CATEGORY_TO_SLUG[p.category];

    setValues((v) => ({
      ...v,
      sku: p.code,
      name_th: p.description?.trim() ?? v.name_th,
      category_slug: mappedSlug ?? v.category_slug,
      description_th: p.description ? `<p>${escapeHtml(p.description)}</p>` : v.description_th,
      dimensions: sized?.size_text ?? v.dimensions,
      price: priced?.price != null ? String(priced.price) : v.price,
      stock_status: anyAvailable ? "in_stock" : "on_order",
      images: images.length ? images : v.images,
    }));
    setStockPulls((n) => n + 1);
    setStockPickerOpen(false);
    setStockQuery("");
    toast.success(`ดึงข้อมูล ${p.code} มาจาก Stock แล้ว — ตรวจสอบและกรอกชื่อสินค้าก่อนบันทึก`);
  }

  const filteredStockList = (stockList ?? []).filter((p) => {
    const q = stockQuery.trim().toLowerCase();
    if (!q) return true;
    return p.code.toLowerCase().includes(q) || (p.description ?? "").toLowerCase().includes(q);
  });

  function addColorVariant() {
    set("colorVariants", [...values.colorVariants, { label_th: "", hex: "#C8102E", images: [] }]);
  }

  function updateColorVariant(idx: number, patch: Partial<ColorVariantInput>) {
    set(
      "colorVariants",
      values.colorVariants.map((v, i) => (i === idx ? { ...v, ...patch } : v))
    );
  }

  function removeColorVariant(idx: number) {
    set(
      "colorVariants",
      values.colorVariants.filter((_, i) => i !== idx)
    );
  }

  function addSeatVariant() {
    set("seatVariants", [...values.seatVariants, { seats: "", size: "", images: [] }]);
  }

  function updateSeatVariant(idx: number, patch: Partial<SeatVariantInput>) {
    set(
      "seatVariants",
      values.seatVariants.map((v, i) => (i === idx ? { ...v, ...patch } : v))
    );
  }

  function removeSeatVariant(idx: number) {
    set(
      "seatVariants",
      values.seatVariants.filter((_, i) => i !== idx)
    );
  }

  function moveSeatVariant(idx: number, direction: -1 | 1) {
    const target = idx + direction;
    if (target < 0 || target >= values.seatVariants.length) return;
    const next = [...values.seatVariants];
    [next[idx], next[target]] = [next[target], next[idx]];
    set("seatVariants", next);
  }

  function addOrientationVariant() {
    set("orientationVariants", [...values.orientationVariants, { label_th: "", images: [] }]);
  }

  function updateOrientationVariant(idx: number, patch: Partial<OrientationVariantInput>) {
    set(
      "orientationVariants",
      values.orientationVariants.map((v, i) => (i === idx ? { ...v, ...patch } : v))
    );
  }

  function removeOrientationVariant(idx: number) {
    set(
      "orientationVariants",
      values.orientationVariants.filter((_, i) => i !== idx)
    );
  }

  function addSizeVariant() {
    set("sizeVariants", [...values.sizeVariants, { size: "", images: [] }]);
  }

  function updateSizeVariant(idx: number, patch: Partial<SizeVariantInput>) {
    set(
      "sizeVariants",
      values.sizeVariants.map((v, i) => (i === idx ? { ...v, ...patch } : v))
    );
  }

  function removeSizeVariant(idx: number) {
    set(
      "sizeVariants",
      values.sizeVariants.filter((_, i) => i !== idx)
    );
  }

  function moveSizeVariant(idx: number, direction: -1 | 1) {
    const target = idx + direction;
    if (target < 0 || target >= values.sizeVariants.length) return;
    const next = [...values.sizeVariants];
    [next[idx], next[target]] = [next[target], next[idx]];
    set("sizeVariants", next);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");

    const payload = {
      sku: values.sku.trim(),
      name_th: values.name_th.trim(),
      category_slug: values.category_slug,
      description_th: values.description_th.trim(),
      dimensions: values.dimensions.trim(),
      price: values.price.trim() === "" ? null : Number(values.price),
      stock_status: values.stock_status,
      images: values.images,
      tags: values.tags
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
      color_variants: values.colorVariants
        .filter((v) => v.label_th.trim())
        .map((v) => ({ label_th: v.label_th.trim(), hex: v.hex, images: v.images })),
      seat_variants: values.seatVariants
        .filter((v) => v.seats.trim() && Number(v.seats) > 0)
        .map((v) => ({ seats: Number(v.seats), size: (v.size ?? "").trim(), images: v.images })),
      orientation_variants: values.orientationVariants
        .filter((v) => v.label_th.trim())
        .map((v) => ({ label_th: v.label_th.trim(), images: v.images })),
      size_variants: values.sizeVariants
        .filter((v) => v.size.trim())
        .map((v) => ({ size: v.size.trim(), images: v.images })),
      is_featured: values.is_featured,
      is_active: values.is_active,
    };

    const url = mode === "new" ? "/api/admin/products" : `/api/admin/products/${encodeURIComponent(product!.sku)}`;
    const method = mode === "new" ? "POST" : "PATCH";

    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (res.ok) {
      const data = await res.json().catch(() => ({}));
      if (data.translationFailed) {
        toast.warning("บันทึกสำเร็จ แต่ระบบแปลภาษาไม่ตอบสนอง (คำแปลอังกฤษ/จีนอาจไม่อัปเดต) ลองแก้ไขและบันทึกอีกครั้งภายหลัง");
      }
      router.push("/admin/products");
      router.refresh();
    } else {
      const data = await res.json().catch(() => ({}));
      setError(data.error ?? "บันทึกไม่สำเร็จ");
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!product) return;
    if (!confirm(`ลบสินค้า ${product.sku} ใช่หรือไม่?`)) return;
    setDeleting(true);
    const res = await fetch(`/api/admin/products/${encodeURIComponent(product.sku)}`, { method: "DELETE" });
    if (res.ok) {
      router.push("/admin/products");
      router.refresh();
    } else {
      setError("ลบไม่สำเร็จ");
      setDeleting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="max-w-3xl space-y-6">
      {mode === "new" && (
        <div className="rounded-lg border border-[#E8E5E0] bg-[#FAF7F2] overflow-hidden">
          <button
            type="button"
            onClick={toggleStockPicker}
            className="w-full flex items-center justify-between px-4 py-3 text-sm font-medium text-[#1A1A1A]"
          >
            <span className="flex items-center gap-2">
              <PackageSearch size={16} />
              ดึงข้อมูลจาก Stock
            </span>
            {stockPickerOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          </button>
          {stockPickerOpen && (
            <div className="px-4 pb-4 space-y-3">
              <p className="text-xs text-[#9B9B9B]">
                เลือกสินค้าจาก Stock เพื่อดึงรหัส รูป ขนาด และราคามาใส่ให้ — ชื่อสินค้า (ไทย) ยังต้องกรอก/ตรวจสอบเองก่อนบันทึก
              </p>
              <Input
                value={stockQuery}
                onChange={(e) => setStockQuery(e.target.value)}
                placeholder="ค้นหารหัสสินค้า หรือคำอธิบาย..."
              />
              {stockLoading ? (
                <p className="text-xs text-[#9B9B9B] py-2">กำลังโหลด...</p>
              ) : (
                <div className="max-h-64 overflow-y-auto rounded-md border border-[#E8E5E0] bg-white divide-y divide-[#E8E5E0]">
                  {filteredStockList.length === 0 ? (
                    <p className="text-xs text-[#9B9B9B] p-3">ไม่พบสินค้า</p>
                  ) : (
                    filteredStockList.slice(0, 50).map((p) => (
                      <button
                        key={p.code}
                        type="button"
                        onClick={() => applyStockProduct(p)}
                        className="w-full flex items-center gap-3 px-3 py-2 text-left hover:bg-[#FAF7F2] transition-colors"
                      >
                        {p.image_url ? (
                          // eslint-disable-next-line @next/next/no-img-element -- quick picker thumbnail, not worth next/image's config here
                          <img src={p.image_url} alt={p.code} className="w-10 h-10 object-contain shrink-0 bg-[#F5F5F5] rounded" />
                        ) : (
                          <div className="w-10 h-10 shrink-0 bg-[#F5F5F5] rounded" />
                        )}
                        <span className="min-w-0">
                          <span className="block text-sm font-mono font-medium text-[#1A1A1A]">{p.code}</span>
                          <span className="block text-xs text-[#9B9B9B] truncate">{p.description}</span>
                        </span>
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-[#1A1A1A] mb-1.5">SKU</label>
          <Input
            value={values.sku}
            onChange={(e) => set("sku", e.target.value)}
            disabled={mode === "edit"}
            required
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-[#1A1A1A] mb-1.5">หมวดหมู่</label>
          <select
            value={values.category_slug}
            onChange={(e) => set("category_slug", e.target.value)}
            className="w-full h-9 px-3 rounded-md border border-[#E8E5E0] text-sm bg-white text-[#1A1A1A]"
          >
            {CATEGORIES.map((c) => (
              <option key={c.slug} value={c.slug}>{c.name_th}</option>
            ))}
          </select>
        </div>

        <div className="sm:col-span-2">
          <label className="block text-sm font-medium text-[#1A1A1A] mb-1.5">ชื่อสินค้า (ไทย)</label>
          <Input value={values.name_th} onChange={(e) => set("name_th", e.target.value)} required />
          <p className="text-xs text-[#9B9B9B] mt-1">ระบบจะแปลเป็นอังกฤษและจีนให้อัตโนมัติตอนบันทึก</p>
        </div>

        <div>
          <label className="block text-sm font-medium text-[#1A1A1A] mb-1.5">ราคา (บาท)</label>
          <Input type="number" value={values.price} onChange={(e) => set("price", e.target.value)} placeholder="เว้นว่างถ้าให้ขอใบเสนอราคา" />
        </div>
        <div>
          <label className="block text-sm font-medium text-[#1A1A1A] mb-1.5">สถานะสต็อก</label>
          <select
            value={values.stock_status}
            onChange={(e) => set("stock_status", e.target.value as StockStatus)}
            className="w-full h-9 px-3 rounded-md border border-[#E8E5E0] text-sm bg-white text-[#1A1A1A]"
          >
            {STOCK_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
        </div>

        <div className="sm:col-span-2">
          <label className="block text-sm font-medium text-[#1A1A1A] mb-1.5">ขนาด (เช่น 120x60x75 cm)</label>
          <Input value={values.dimensions} onChange={(e) => set("dimensions", e.target.value)} />
        </div>

        <div className="sm:col-span-2">
          <label className="block text-sm font-medium text-[#1A1A1A] mb-1.5">รายละเอียด (ไทย)</label>
          <RichTextEditor
            key={stockPulls}
            value={values.description_th}
            onChange={(html) => set("description_th", html)}
            placeholder="รายละเอียดสินค้า..."
          />
          <p className="text-xs text-[#9B9B9B] mt-1">ระบบจะแปลเป็นอังกฤษและจีนให้อัตโนมัติตอนบันทึก</p>
        </div>

        <div className="sm:col-span-2">
          <label className="block text-sm font-medium text-[#1A1A1A] mb-1.5">รูปภาพสินค้า</label>
          <ImageUploader images={values.images} onChange={(images) => set("images", images)} />
        </div>

        <div className="sm:col-span-2">
          <div className="flex items-center justify-between mb-1.5">
            <label className="block text-sm font-medium text-[#1A1A1A]">ตัวเลือกสี (ถ้ามี)</label>
            <Button type="button" variant="outline" size="sm" onClick={addColorVariant}>
              + เพิ่มสี
            </Button>
          </div>
          {values.colorVariants.length === 0 ? (
            <p className="text-xs text-[#9B9B9B]">ยังไม่มีตัวเลือกสี — สินค้านี้จะแสดงแค่รูปหลักด้านบน</p>
          ) : (
            <div className="space-y-4">
              {values.colorVariants.map((v, i) => (
                <div key={i} className="rounded-lg border border-[#E8E5E0] p-3 space-y-3">
                  <ImageUploader
                    images={v.images}
                    onChange={(images) => updateColorVariant(i, { images })}
                  />
                  <div className="flex items-center gap-3">
                    <input
                      type="color"
                      value={v.hex}
                      onChange={(e) => updateColorVariant(i, { hex: e.target.value })}
                      className="h-9 w-9 shrink-0 rounded border border-[#E8E5E0] cursor-pointer"
                    />
                    <Input
                      value={v.label_th}
                      onChange={(e) => updateColorVariant(i, { label_th: e.target.value })}
                      placeholder="ชื่อสี เช่น เขียวเซจ"
                      className="flex-1"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => removeColorVariant(i)}
                      className="shrink-0 text-[#C8102E] border-[#C8102E]/30 hover:bg-[#C8102E]/5"
                    >
                      ลบสีนี้
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
          <p className="text-xs text-[#9B9B9B] mt-1">ระบบจะแปลชื่อสีเป็นอังกฤษและจีนให้อัตโนมัติตอนบันทึก</p>
        </div>

        <div className="sm:col-span-2">
          <div className="flex items-center justify-between mb-1.5">
            <label className="block text-sm font-medium text-[#1A1A1A]">ตัวเลือกจำนวนที่นั่ง (ถ้ามี)</label>
            <Button type="button" variant="outline" size="sm" onClick={addSeatVariant}>
              + เพิ่มจำนวนที่นั่ง
            </Button>
          </div>
          {values.seatVariants.length === 0 ? (
            <p className="text-xs text-[#9B9B9B]">ยังไม่มีตัวเลือกที่นั่ง — ใช้กับโต๊ะทำงาน/โต๊ะคลัสเตอร์ที่มีรูปแยกตามจำนวนที่นั่ง</p>
          ) : (
            <div className="space-y-4">
              {values.seatVariants.map((v, i) => (
                <div key={i} className="rounded-lg border border-[#E8E5E0] p-3 space-y-3">
                  <div>
                    <p className="text-xs text-[#9B9B9B] mb-1.5">
                      รูปสำหรับที่นั่งนี้ (ไม่บังคับ — ถ้าไม่มีรูป หน้าสินค้าจะใช้รูปหลักแทน)
                    </p>
                    <ImageUploader
                      images={v.images}
                      onChange={(images) => updateSeatVariant(i, { images })}
                    />
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="flex flex-col gap-0.5 shrink-0">
                      <Button
                        type="button"
                        variant="outline"
                        size="icon-sm"
                        onClick={() => moveSeatVariant(i, -1)}
                        disabled={i === 0}
                        aria-label="เลื่อนขึ้น"
                      >
                        <ArrowUp size={12} />
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="icon-sm"
                        onClick={() => moveSeatVariant(i, 1)}
                        disabled={i === values.seatVariants.length - 1}
                        aria-label="เลื่อนลง"
                      >
                        <ArrowDown size={12} />
                      </Button>
                    </div>
                    <Input
                      type="number"
                      min={1}
                      value={v.seats}
                      onChange={(e) => updateSeatVariant(i, { seats: e.target.value })}
                      placeholder="จำนวนที่นั่ง เช่น 4"
                      className="w-28 shrink-0"
                    />
                    <Input
                      value={v.size}
                      onChange={(e) => updateSeatVariant(i, { size: e.target.value })}
                      placeholder="ขนาด เช่น 2400*1200*750"
                      className="flex-1"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => removeSeatVariant(i)}
                      className="shrink-0 text-[#C8102E] border-[#C8102E]/30 hover:bg-[#C8102E]/5"
                    >
                      ลบตัวเลือกนี้
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
          <p className="text-xs text-[#9B9B9B] mt-1">หน้าเว็บจะแสดงเป็นปุ่มให้ลูกค้าเลือกจำนวนที่นั่ง แล้วสลับรูปตามที่เลือก (ไม่มีการโชว์ราคา)</p>
        </div>

        <div className="sm:col-span-2">
          <div className="flex items-center justify-between mb-1.5">
            <label className="block text-sm font-medium text-[#1A1A1A]">ตัวเลือกด้าน/มุม (ถ้ามี)</label>
            <Button type="button" variant="outline" size="sm" onClick={addOrientationVariant}>
              + เพิ่มตัวเลือก
            </Button>
          </div>
          {values.orientationVariants.length === 0 ? (
            <p className="text-xs text-[#9B9B9B]">
              ยังไม่มีตัวเลือกด้าน/มุม — ใช้กับโต๊ะตัวแอล (L-shape) ที่มีรูปแยกตามมุมซ้าย/ขวา หรือสินค้าที่มีรูปแบบอื่นให้เลือกโดยไม่ต่างราคา
            </p>
          ) : (
            <div className="space-y-4">
              {values.orientationVariants.map((v, i) => (
                <div key={i} className="rounded-lg border border-[#E8E5E0] p-3 space-y-3">
                  <ImageUploader
                    images={v.images}
                    onChange={(images) => updateOrientationVariant(i, { images })}
                  />
                  <div className="flex items-center gap-3">
                    <Input
                      value={v.label_th}
                      onChange={(e) => updateOrientationVariant(i, { label_th: e.target.value })}
                      placeholder="ชื่อตัวเลือก เช่น มุมซ้าย"
                      className="flex-1"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => removeOrientationVariant(i)}
                      className="shrink-0 text-[#C8102E] border-[#C8102E]/30 hover:bg-[#C8102E]/5"
                    >
                      ลบตัวเลือกนี้
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
          <p className="text-xs text-[#9B9B9B] mt-1">ระบบจะแปลชื่อเป็นอังกฤษและจีนให้อัตโนมัติตอนบันทึก</p>
        </div>

        <div className="sm:col-span-2">
          <div className="flex items-center justify-between mb-1.5">
            <label className="block text-sm font-medium text-[#1A1A1A]">ตัวเลือกขนาด พร้อมรูปแยกตามขนาด (ถ้ามี)</label>
            <Button type="button" variant="outline" size="sm" onClick={addSizeVariant}>
              + เพิ่มขนาด
            </Button>
          </div>
          {values.sizeVariants.length === 0 ? (
            <p className="text-xs text-[#9B9B9B]">
              ยังไม่มีตัวเลือกขนาดแบบมีรูป — ถ้าสินค้ามีหลายขนาดแต่ไม่มีรูปแยก ให้พิมพ์ทุกขนาดคั่นด้วย &quot;-&quot; ในช่อง &quot;ขนาด&quot; ด้านบนแทน
            </p>
          ) : (
            <div className="space-y-4">
              {values.sizeVariants.map((v, i) => (
                <div key={i} className="rounded-lg border border-[#E8E5E0] p-3 space-y-3">
                  <ImageUploader
                    images={v.images}
                    onChange={(images) => updateSizeVariant(i, { images })}
                  />
                  <div className="flex items-center gap-3">
                    <div className="flex flex-col gap-0.5 shrink-0">
                      <Button
                        type="button"
                        variant="outline"
                        size="icon-sm"
                        onClick={() => moveSizeVariant(i, -1)}
                        disabled={i === 0}
                        aria-label="เลื่อนขึ้น"
                      >
                        <ArrowUp size={12} />
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="icon-sm"
                        onClick={() => moveSizeVariant(i, 1)}
                        disabled={i === values.sizeVariants.length - 1}
                        aria-label="เลื่อนลง"
                      >
                        <ArrowDown size={12} />
                      </Button>
                    </div>
                    <Input
                      value={v.size}
                      onChange={(e) => updateSizeVariant(i, { size: e.target.value })}
                      placeholder="ขนาด เช่น 180x80x75 cm"
                      className="flex-1"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => removeSizeVariant(i)}
                      className="shrink-0 text-[#C8102E] border-[#C8102E]/30 hover:bg-[#C8102E]/5"
                    >
                      ลบขนาดนี้
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
          <p className="text-xs text-[#9B9B9B] mt-1">หน้าเว็บจะแสดงเป็นปุ่มให้ลูกค้าเลือกขนาด แล้วสลับรูปตามขนาดที่เลือก (เรียงจากบนลงล่างตามลำดับที่จัดไว้)</p>
        </div>

        <div className="sm:col-span-2">
          <label className="block text-sm font-medium text-[#1A1A1A] mb-1.5">แท็ก (คั่นด้วยจุลภาค)</label>
          <Input value={values.tags} onChange={(e) => set("tags", e.target.value)} placeholder="เออร์โกโนมิกส์, ผู้บริหาร" />
        </div>

        <div className="sm:col-span-2 flex items-center gap-2">
          <input
            id="is_featured"
            type="checkbox"
            checked={values.is_featured}
            onChange={(e) => set("is_featured", e.target.checked)}
            className="h-4 w-4"
          />
          <label htmlFor="is_featured" className="text-sm text-[#1A1A1A]">แสดงเป็นสินค้าแนะนำ (Featured)</label>
        </div>

        <div className="sm:col-span-2 flex items-center gap-2">
          <input
            id="is_active"
            type="checkbox"
            checked={values.is_active}
            onChange={(e) => set("is_active", e.target.checked)}
            className="h-4 w-4"
          />
          <label htmlFor="is_active" className="text-sm text-[#1A1A1A]">
            แสดงสินค้าบนหน้าเว็บ {!values.is_active && <span className="text-[#C8102E]">(ปัจจุบันซ่อนอยู่ ลูกค้าจะไม่เห็นสินค้านี้)</span>}
          </label>
        </div>
      </div>

      {error && <p className="text-sm text-[#C8102E]">{error}</p>}

      <div className="flex items-center gap-3">
        <Button type="submit" disabled={saving} className="bg-[#C8102E] hover:bg-[#a30d25] text-white">
          {saving ? "กำลังแปลและบันทึก..." : "บันทึก"}
        </Button>
        <Button type="button" variant="outline" onClick={() => router.push("/admin/products")}>
          ยกเลิก
        </Button>
        {mode === "edit" && (
          <Button
            type="button"
            variant="outline"
            onClick={handleDelete}
            disabled={deleting}
            className="ml-auto text-[#C8102E] border-[#C8102E]/30 hover:bg-[#C8102E]/5"
          >
            {deleting ? "กำลังลบ..." : "ลบสินค้า"}
          </Button>
        )}
      </div>
    </form>
  );
}
