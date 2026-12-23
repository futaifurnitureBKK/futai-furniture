"use client";
import { Fragment, useEffect, useMemo, useState } from "react";
import Image from "next/image";
import {
  Search, Download, PackageSearch, TriangleAlert, Plus, Trash2, Archive, ArchiveRestore,
  Loader2, Upload, History, Database, RefreshCw, Store, Image as ImageIcon, GripVertical, ClipboardList, Globe,
} from "lucide-react";
import type { Plan } from "@/lib/stock-sync";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { useLanguage } from "@/store/language";
import { styleHeaderRow, embedRowImage, downloadWorkbook, THIN_BORDER, DATA_CELL_ALIGNMENT, PICTURE_COL_WIDTH, DATA_ROW_HEIGHT, TITLE_ROW_HEIGHT } from "@/lib/daily-sheets-excel";
import raw from "@/data/stock-demo.json";
import topSellersRaw from "@/data/top-sellers.json";

interface Cat {
  key: string;
  zh: string;
  en: string;
  th: string;
}
interface DbVariant {
  id: number;
  product_id: number;
  code: string;
  label: string;
  size_text: string;
  width_mm: number | null;
  depth_mm: number | null;
  height_mm: number | null;
  is_round: boolean;
  price: number | null;
  note: string;
  flag: string | null;
  from_stock: boolean;
  sort_order: number;
  available: number;
  reserved: number;
  defective: number;
  reorder_point: number;
  location: string;
  eta: string | null;
  batch_no: string;
  landed_cost: number | null;
  stock_note: string;
  tracked: boolean;
  archived: boolean;
  image_urls: string[];
  unit_factor: number;
  // Marks the one variant (per shared-stock product) that carries the live
  // editable "sets" number — see sharedReferenceVariant() below. Needed
  // because two sizes can share the same unit_factor (e.g. DZ2404's
  // 1-seat and 2-seat rows are the same physical footprint), so the
  // reference row can't always be picked by unit_factor alone.
  is_shared_reference: boolean;
}
interface DbProduct {
  id: number;
  code: string;
  category: string;
  image_url: string | null;
  image_urls: string[];
  description: string;
  color: string;
  material: string;
  boxes_per_item: number;
  from_stock: boolean;
  archived: boolean;
  in_showroom: boolean;
  show_on_website: boolean;
  sort_order: number;
  stock_variants: DbVariant[];
  // "สต็อกร่วม" — only ever true for a handful of models whose sizes all
  // draw from one shared module pool instead of each having its own count.
  // See src/lib/shared-stock.ts.
  shared_stock: boolean;
  shared_available_modules: number;
  shared_reserved_modules: number;
  shared_defective_modules: number;
}
interface Movement {
  id: number;
  variant_id: number;
  field: string;
  old_value: number | null;
  new_value: number | null;
  note: string | null;
  actor: string | null;
  created_at: string;
}
interface StockReservation {
  id: number;
  product_id: number;
  variant_id: number | null;
  qty: number;
  note: string | null;
  actor: string | null;
  created_at: string;
}

const CATEGORIES = raw.categories as Cat[];
const PAGE = 40;
const CUSTOM = "custom";

// "sample" was a leftover pseudo-category (a catch-all for show-room pieces
// with no real category) — hidden from the page entirely per request. Its
// products stay in the database untouched, just no longer shown or counted.
const HIDDEN_CATEGORIES = new Set(["sample"]);

interface TopSeller {
  code: string;
  qty: number;
  revenue: number;
  orders: number;
  y2025: number;
  y2026: number;
}
const TOP_SELLERS = topSellersRaw.top as TopSeller[];
const canonCode = (s: string) => s.toUpperCase().replace(/[^A-Z0-9一-鿿]/g, "");

type StatusKey = "ok" | "low" | "out" | "untracked";
type StatusFilter = "all" | StatusKey;

const STATUS_STYLE: Record<StatusKey, string> = {
  ok: "bg-green-100 text-green-700",
  low: "bg-amber-100 text-amber-700",
  out: "bg-red-100 text-red-700",
  untracked: "bg-[#E8E5E0] text-[#6B6B6B]",
};

function statusOf(v: DbVariant): StatusKey {
  if (!v.tracked) return "untracked";
  if (v.available <= 0) return "out";
  if (v.reorder_point > 0 && v.available <= v.reorder_point) return "low";
  return "ok";
}

const fmt = (n: number) => n.toLocaleString("th-TH", { maximumFractionDigits: 1 });
const num = (v: string) => Math.max(0, Number(v) || 0);

function sizeLabel(v: DbVariant) {
  const base = v.is_round
    ? v.size_text
    : v.width_mm != null
      ? `${v.width_mm}*${v.depth_mm ?? "-"}*${v.height_mm ?? "-"}`
      : v.size_text;
  if (v.label) return base ? `${v.label}: ${base}` : v.label;
  return base || "-";
}

function parseDims(text: string) {
  const nums = [...text.replace(/mm/gi, "").matchAll(/(\d+(?:\.\d+)?)/g)].map((m) => Number(m[1]));
  if (nums.length < 2 || nums.length > 3) return { width_mm: null, depth_mm: null, height_mm: null };
  return { width_mm: nums[0], depth_mm: nums[1], height_mm: nums[2] ?? null };
}

const activeVariants = (p: DbProduct) =>
  p.stock_variants.filter((v) => !v.archived).sort((a, b) => a.sort_order - b.sort_order);

// A product's own shared photos (main photo first, then the extras).
const productPhotos = (p: DbProduct): string[] => [p.image_url, ...p.image_urls].filter((u): u is string => !!u);

// A size/variant's photos if it has its own (some sizes/colors look
// different from the rest of the model), otherwise the product's shared set.
// `showShared` is true only for a product's first size row — the shared
// photos are shown there once, not repeated identically on every size row,
// which just looked cluttered. A size with its own override photo always
// shows that, on any row.
const effectivePhotos = (p: DbProduct, v: DbVariant | null, showShared: boolean): string[] => {
  if (v && v.image_urls.length) return v.image_urls;
  return showShared ? productPhotos(p) : [];
};

// No price on any size = made-to-order. Showroom samples and spare parts stay where they are.
const isCustom = (p: DbProduct) =>
  p.category !== "sample" && p.category !== "spare-parts" && activeVariants(p).every((v) => v.price == null);

async function uploadImage(file: File): Promise<string> {
  const form = new FormData();
  form.append("file", file);
  const res = await fetch("/api/products/upload", { method: "POST", body: form });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Upload failed");
  return data.url as string;
}

interface NewSize {
  size_text: string;
  price: string;
  note: string;
}
// Debounced variant saves: bookkeeping lives at module level (never rendered).
const editTimers: Record<number, ReturnType<typeof setTimeout>> = {};
const pendingEdits: Record<number, Partial<DbVariant>> = {};

function scheduleVariantSave(vid: number, change: Partial<DbVariant>, onError: (message?: string) => void) {
  pendingEdits[vid] = { ...pendingEdits[vid], ...change };
  clearTimeout(editTimers[vid]);
  editTimers[vid] = setTimeout(async () => {
    const body = pendingEdits[vid];
    delete pendingEdits[vid];
    if (!body) return;
    const res = await fetch(`/api/admin/stock/variants/${vid}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      onError(data.error);
    }
  }, 600);
}

const emptyNew = { code: "", category: "office-chair", image_url: "", description: "" };

export default function StockPage() {
  const { t } = useLanguage();
  const [products, setProducts] = useState<DbProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [archivedView, setArchivedView] = useState(false);
  const [draggedProductId, setDraggedProductId] = useState<number | null>(null);
  const [dragOverProductId, setDragOverProductId] = useState<number | null>(null);
  const [reloadTick, setReloadTick] = useState(0);
  const [seeding, setSeeding] = useState(false);
  const [syncOpen, setSyncOpen] = useState(false);
  const [syncLoading, setSyncLoading] = useState(false);
  const [syncApplying, setSyncApplying] = useState(false);
  const [syncPlan, setSyncPlan] = useState<{ label: string; plan: Plan } | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);

  const [query, setQuery] = useState("");
  const [cat, setCat] = useState<string>("all");
  const [showroomOnly, setShowroomOnly] = useState(false);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  // A second, independent filter dimension the KPI cards need that
  // StatusFilter can't express (a variant can be "ok" and still have some
  // reserved/defective units) — mutually exclusive with statusFilter in the
  // UI (picking one resets the other) but applied together in `rows`.
  const [kpiExtra, setKpiExtra] = useState<"none" | "reserved" | "defective">("none");
  const [limit, setLimit] = useState(PAGE);
  const [selectedProductIds, setSelectedProductIds] = useState<Set<number>>(new Set());
  // The "owner mode / show cost" toggle was removed from the toolbar — kept
  // as a constant (rather than deleting every showCost-gated branch) so the
  // landed-cost column/export field stay easy to bring back later.
  const showCost = false;

  const [detailId, setDetailId] = useState<number | null>(null);
  const [draft, setDraft] = useState({ code: "", category: "", description: "", color: "", material: "", boxes_per_item: 1, image_url: "", image_urls: [] as string[] });
  const [movements, setMovements] = useState<Movement[]>([]);

  // Lightweight per-variant "Stock Card" slide-over — a quick peek at one
  // size's history without opening the full product-detail dialog.
  const [stockCardTarget, setStockCardTarget] = useState<{ product: DbProduct; variant: DbVariant } | null>(null);
  const [cardMovements, setCardMovements] = useState<Movement[]>([]);
  const [cardMovementsLoading, setCardMovementsLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [savingProduct, setSavingProduct] = useState(false);

  const [reservationsForId, setReservationsForId] = useState<number | null>(null);
  const [reservations, setReservations] = useState<StockReservation[]>([]);
  const [reservationsLoading, setReservationsLoading] = useState(false);

  // Single modal for every stock movement, shared-stock products included —
  // replaces the old scattered prompt()s so every action shares one qty
  // field, one mandatory note, and one save path (never a plain overwrite).
  // variant is null for a shared-stock product: the pool is one number
  // across every size, there's no single row to attach it to.
  const [adjustTarget, setAdjustTarget] = useState<{ product: DbProduct; variant: DbVariant | null } | null>(null);
  const [adjustType, setAdjustType] = useState<"IN" | "RESERVE" | "OUT" | "DEFECT" | "ADJUST" | "ADJUST_RESERVED">("IN");
  const [adjustQty, setAdjustQty] = useState("1");
  const [adjustNote, setAdjustNote] = useState("");
  const [adjustError, setAdjustError] = useState("");
  const [adjustSaving, setAdjustSaving] = useState(false);

  const [addOpen, setAddOpen] = useState(false);
  const [newProd, setNewProd] = useState(emptyNew);
  const [newSizes, setNewSizes] = useState<NewSize[]>([{ size_text: "", price: "", note: "" }]);
  const [creating, setCreating] = useState(false);

  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);

  const detail = useMemo(() => products.find((p) => p.id === detailId) ?? null, [products, detailId]);
  const reservationsProduct = useMemo(
    () => products.find((p) => p.id === reservationsForId) ?? null,
    [products, reservationsForId]
  );

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/admin/stock?archived=${archivedView}`);
        const data = await res.json();
        if (cancelled) return;
        if (res.ok) {
          setProducts(data.products);
          setLoadError(null);
        } else {
          setLoadError(data.error || "Load failed");
        }
      } catch {
        if (!cancelled) setLoadError("Network error");
      }
      if (!cancelled) setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [archivedView, reloadTick]);

  // ── variant edits: optimistic, saved 0.6s after the last keystroke ──
  function editVariant(pid: number, vid: number, change: Partial<DbVariant>) {
    const stockTouched = "available" in change || "reserved" in change || "defective" in change;
    const local = stockTouched ? { ...change, tracked: true } : change;
    setProducts((list) =>
      list.map((p) =>
        p.id !== pid ? p : { ...p, stock_variants: p.stock_variants.map((v) => (v.id === vid ? { ...v, ...local } : v)) }
      )
    );
    scheduleVariantSave(vid, change, (message) => toast.error(message || t("บันทึกไม่สำเร็จ", "Save failed", "保存失败")));
  }

  function editSize(pid: number, vid: number, text: string) {
    editVariant(pid, vid, { size_text: text, ...parseDims(text) });
  }

  // Single entry point for every stock movement, shared-stock products
  // included — one modal instead of a pile of separate prompt()s, so qty +
  // a mandatory note always travel together, and a stocktake correction
  // (which had no path at all once the number fields were locked) is
  // covered everywhere. variant is null for shared stock: the pool lives
  // on the product, not any one size's row.
  function openAdjustModal(p: DbProduct, v: DbVariant | null, type: typeof adjustType = "IN") {
    setAdjustTarget({ product: p, variant: v });
    setAdjustType(type);
    const currentAvailable = p.shared_stock ? sharedSetsAvailable(p) : v?.available ?? 0;
    const currentReserved = p.shared_stock ? sharedSetsReserved(p) : v?.reserved ?? 0;
    setAdjustQty(type === "ADJUST" ? String(currentAvailable) : type === "ADJUST_RESERVED" ? String(currentReserved) : "1");
    setAdjustNote("");
    setAdjustError("");
  }
  function closeAdjustModal() {
    setAdjustTarget(null);
  }
  function switchAdjustType(type: typeof adjustType) {
    setAdjustType(type);
    if (adjustTarget) {
      const { product: p, variant: v } = adjustTarget;
      const currentAvailable = p.shared_stock ? sharedSetsAvailable(p) : v?.available ?? 0;
      const currentReserved = p.shared_stock ? sharedSetsReserved(p) : v?.reserved ?? 0;
      setAdjustQty(type === "ADJUST" ? String(currentAvailable) : type === "ADJUST_RESERVED" ? String(currentReserved) : "1");
    }
    setAdjustError("");
  }

  async function submitAdjust() {
    if (!adjustTarget) return;
    const { product: p, variant: v } = adjustTarget;
    const qty = Number(adjustQty);
    const isAbsolute = adjustType === "ADJUST" || adjustType === "ADJUST_RESERVED";
    if (!Number.isFinite(qty) || (isAbsolute ? qty < 0 : qty <= 0)) {
      setAdjustError(t("กรุณาระบุจำนวนให้ถูกต้อง", "Enter a valid quantity", "请输入正确的数量"));
      return;
    }
    if (!adjustNote.trim()) {
      setAdjustError(t("กรุณากรอกหมายเหตุ/เลขที่เอกสารทุกครั้ง", "A note/reference is required every time", "每次都必须填写备注/单号"));
      return;
    }
    const note = adjustNote.trim();

    // Shared-stock pool: every action moves "sets" via the atomic
    // shared-adjust endpoint instead of PATCHing one variant directly.
    if (p.shared_stock) {
      const currentAvailable = sharedSetsAvailable(p);
      const currentReserved = sharedSetsReserved(p);
      const notEnough = t(`พร้อมขายไม่พอ (เหลือ ${currentAvailable})`, `Not enough available (${currentAvailable} left)`, `可售不足（剩余 ${currentAvailable}）`);
      setAdjustSaving(true);
      let ok = true;
      if (adjustType === "IN") {
        ok = await callSharedAdjust(p, "available", qty, note);
      } else if (adjustType === "RESERVE") {
        if (qty > currentAvailable) {
          setAdjustSaving(false);
          setAdjustError(notEnough);
          return;
        }
        ok = await callSharedAdjust(p, "available", -qty, note);
        if (ok) ok = await callSharedAdjust(p, "reserved", qty, note);
        if (ok) await createReservationEntry(p.id, null, qty, note);
      } else if (adjustType === "OUT") {
        if (qty > currentAvailable) {
          setAdjustSaving(false);
          setAdjustError(notEnough);
          return;
        }
        ok = await callSharedAdjust(p, "available", -qty, note);
      } else if (adjustType === "DEFECT") {
        if (qty > currentAvailable) {
          setAdjustSaving(false);
          setAdjustError(notEnough);
          return;
        }
        ok = await callSharedAdjust(p, "available", -qty, note);
        if (ok) ok = await callSharedAdjust(p, "defective", qty, note);
      } else if (adjustType === "ADJUST") {
        const delta = qty - currentAvailable;
        if (delta === 0) {
          setAdjustSaving(false);
          closeAdjustModal();
          return;
        }
        ok = await callSharedAdjust(p, "available", delta, note);
      } else if (adjustType === "ADJUST_RESERVED") {
        const delta = qty - currentReserved;
        if (delta === 0) {
          setAdjustSaving(false);
          closeAdjustModal();
          return;
        }
        ok = await callSharedAdjust(p, "reserved", delta, note);
      }
      setAdjustSaving(false);
      if (!ok) return;
      toast.success(t("อัปเดตสต็อกแล้ว", "Stock updated", "库存已更新"));
      closeAdjustModal();
      return;
    }

    if (!v) return;
    const notEnough = t(`พร้อมขายไม่พอ (เหลือ ${v.available})`, `Not enough available (${v.available} left)`, `可售不足（剩余 ${v.available}）`);
    let change: Record<string, number> = {};
    if (adjustType === "IN") {
      change = { available: v.available + qty };
    } else if (adjustType === "RESERVE") {
      if (qty > v.available) return setAdjustError(notEnough);
      change = { available: v.available - qty, reserved: v.reserved + qty };
    } else if (adjustType === "OUT") {
      if (qty > v.available) return setAdjustError(notEnough);
      change = { available: v.available - qty };
    } else if (adjustType === "DEFECT") {
      if (qty > v.available) return setAdjustError(notEnough);
      change = { available: v.available - qty, defective: v.defective + qty };
    } else if (adjustType === "ADJUST") {
      if (qty === v.available) return closeAdjustModal();
      change = { available: qty };
    } else if (adjustType === "ADJUST_RESERVED") {
      if (qty === v.reserved) return closeAdjustModal();
      change = { reserved: qty };
    }

    setAdjustSaving(true);
    const res = await fetch(`/api/admin/stock/variants/${v.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...change, movement_note: note }),
    });
    const data = await res.json().catch(() => ({}));
    setAdjustSaving(false);
    if (!res.ok) {
      setAdjustError(data.error || t("บันทึกไม่สำเร็จ", "Save failed", "保存失败"));
      return;
    }
    setProducts((list) =>
      list.map((pp) =>
        pp.id !== p.id ? pp : { ...pp, stock_variants: pp.stock_variants.map((vv) => (vv.id === v.id ? { ...vv, ...data.variant } : vv)) }
      )
    );
    if (adjustType === "RESERVE") await createReservationEntry(p.id, v.id, qty, note);
    toast.success(t("อัปเดตสต็อกแล้ว", "Stock updated", "库存已更新"));
    closeAdjustModal();
  }

  // ── Shared-stock (YN-01-4, QC-A2401, YN-05, DZ2404, DZ2802): one pool
  // across every size, entered in sets at the product level instead of
  // pieces at the variant level — see src/lib/shared-stock.ts. ──
  // The variant marked is_shared_reference — the one shown as the live
  // editable number in the table (every other size is read-only/derived
  // from it). A variant flag rather than matching on unit_factor, since
  // two sizes can share the same unit_factor (e.g. DZ2404's 1-seat and
  // 2-seat rows are the same physical footprint).
  function sharedReferenceVariant(p: DbProduct): DbVariant | undefined {
    return p.stock_variants.find((v) => v.is_shared_reference);
  }
  function sharedReferenceUnitFactor(p: DbProduct) {
    return sharedReferenceVariant(p)?.unit_factor || 2;
  }
  function sharedSetsAvailable(p: DbProduct) {
    return p.shared_available_modules / sharedReferenceUnitFactor(p);
  }
  function sharedSetsReserved(p: DbProduct) {
    return p.shared_reserved_modules / sharedReferenceUnitFactor(p);
  }
  function sharedSetsDefective(p: DbProduct) {
    return p.shared_defective_modules / sharedReferenceUnitFactor(p);
  }
  function sharedReferenceLabel(p: DbProduct): string {
    const v = sharedReferenceVariant(p);
    return v ? v.label || sizeLabel(v) : "2400mm/4 ที่นั่ง";
  }

  async function callSharedAdjust(p: DbProduct, field: "available" | "reserved" | "defective", sets: number, note?: string | null) {
    const res = await fetch(`/api/admin/stock/${p.id}/shared-adjust`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ field, sets, note: note || undefined }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error || t("บันทึกไม่สำเร็จ", "Save failed", "保存失败"));
      return false;
    }
    setProducts((list) => list.map((x) => (x.id === p.id ? { ...x, ...data.product } : x)));
    return true;
  }

  // Itemized reservation ledger — see api/admin/stock/reservations. Called
  // right after the scalar "reserved" count already moved, so a failure
  // here only means the breakdown list misses an entry; it never blocks or
  // rolls back the reservation itself.
  async function createReservationEntry(productId: number, variantId: number | null, qty: number, note?: string | null) {
    try {
      await fetch("/api/admin/stock/reservations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ product_id: productId, variant_id: variantId, qty, note: note || undefined }),
      });
    } catch {
      // best-effort
    }
  }

  async function openReservations(p: DbProduct) {
    setReservationsForId(p.id);
    setReservationsLoading(true);
    try {
      const res = await fetch(`/api/admin/stock/reservations?product_id=${p.id}`);
      const data = await res.json();
      if (res.ok) setReservations(data.reservations);
    } finally {
      setReservationsLoading(false);
    }
  }

  async function openStockCard(p: DbProduct, v: DbVariant) {
    setStockCardTarget({ product: p, variant: v });
    setCardMovements([]);
    setCardMovementsLoading(true);
    try {
      const res = await fetch(`/api/admin/stock/${p.id}/movements`);
      const data = await res.json();
      if (res.ok) setCardMovements((data.movements as Movement[]).filter((m) => m.variant_id === v.id));
    } finally {
      setCardMovementsLoading(false);
    }
  }

  // Releases (fully or partially) one specific reservation entry — the exact
  // reverse of reserveStock/reserveSharedStock: moves the released qty from
  // "reserved" back into "available" (unlike the generic "ปรับยอดจอง" button,
  // this always refers to one specific customer's hold being let go, so
  // putting it back on sale is never ambiguous here), then shrinks or
  // removes the ledger row by the same amount so the two never drift apart.
  async function releaseReservation(p: DbProduct, r: StockReservation) {
    const input = prompt(
      t(`ปล่อยคืนกี่ตัว? (มีอยู่ ${r.qty})`, `How many to release? (currently ${r.qty})`, `释放多少件？（当前 ${r.qty}）`),
      String(r.qty)
    );
    if (input == null || input === "") return;
    const releaseQty = Number(input);
    if (!releaseQty || releaseQty <= 0 || releaseQty > r.qty) return;

    if (p.shared_stock) {
      const ok = await callSharedAdjust(p, "reserved", -releaseQty);
      if (!ok) return;
      await callSharedAdjust(p, "available", releaseQty);
    } else {
      const v = p.stock_variants.find((vv) => vv.id === r.variant_id);
      if (!v) return;
      const res = await fetch(`/api/admin/stock/variants/${v.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reserved: v.reserved - releaseQty, available: v.available + releaseQty }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error || t("บันทึกไม่สำเร็จ", "Save failed", "保存失败"));
        return;
      }
      setProducts((list) =>
        list.map((pp) =>
          pp.id !== p.id ? pp : { ...pp, stock_variants: pp.stock_variants.map((vv) => (vv.id === v.id ? { ...vv, ...data.variant } : vv)) }
        )
      );
    }

    if (releaseQty >= r.qty) {
      await fetch(`/api/admin/stock/reservations/${r.id}`, { method: "DELETE" });
      setReservations((list) => list.filter((x) => x.id !== r.id));
    } else {
      const res = await fetch(`/api/admin/stock/reservations/${r.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ qty: r.qty - releaseQty }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) setReservations((list) => list.map((x) => (x.id === r.id ? data.reservation : x)));
    }
    toast.success(t("ปล่อยคืนแล้ว", "Released", "已释放"));
  }

  // Attaches a photo to this one size/variant — once a variant has its own
  // photo(s), those replace the product's shared photos for that row only.
  async function addVariantPhoto(p: DbProduct, v: DbVariant, file: File) {
    try {
      const url = await uploadImage(file);
      editVariant(p.id, v.id, { image_urls: [...(v.image_urls ?? []), url] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("อัปโหลดรูปไม่สำเร็จ", "Upload failed", "上传失败"));
    }
  }

  function removeVariantPhoto(p: DbProduct, v: DbVariant, url: string) {
    if (!confirm(t("ลบรูปนี้?", "Delete this photo?", "删除这张图片？"))) return;
    editVariant(p.id, v.id, { image_urls: (v.image_urls ?? []).filter((u) => u !== url) });
  }

  async function archiveVariant(pid: number, vid: number) {
    if (!confirm(t("เก็บขนาดนี้เข้าคลัง (ซ่อน)?", "Archive this size (hide it)?", "归档此规格（隐藏）？"))) return;
    const res = await fetch(`/api/admin/stock/variants/${vid}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ archived: true }),
    });
    if (res.ok) {
      setProducts((list) =>
        list.map((p) => (p.id !== pid ? p : { ...p, stock_variants: p.stock_variants.map((v) => (v.id === vid ? { ...v, archived: true } : v)) }))
      );
    } else {
      toast.error(t("เก็บเข้าคลังไม่สำเร็จ", "Archive failed", "归档失败"));
    }
  }

  async function addVariant(pid: number) {
    const p = products.find((x) => x.id === pid);
    const res = await fetch(`/api/admin/stock/${pid}/variants`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: p?.code ?? "" }),
    });
    const data = await res.json();
    if (res.ok) {
      setProducts((list) => list.map((x) => (x.id === pid ? { ...x, stock_variants: [...x.stock_variants, data.variant] } : x)));
    } else {
      toast.error(data.error || t("เพิ่มขนาดไม่สำเร็จ", "Could not add size", "添加规格失败"));
    }
  }

  // ── product level ──
  function openDetail(p: DbProduct) {
    setDetailId(p.id);
    setDraft({
      code: p.code, category: p.category, description: p.description, color: p.color,
      material: p.material, boxes_per_item: p.boxes_per_item, image_url: p.image_url ?? "",
      image_urls: p.image_urls ?? [],
    });
    setMovements([]);
    (async () => {
      const res = await fetch(`/api/admin/stock/${p.id}/movements`);
      const data = await res.json().catch(() => ({}));
      if (res.ok) setMovements(data.movements);
    })();
  }

  async function saveProduct() {
    if (!detail) return;
    if (!draft.code.trim()) {
      toast.error(t("กรุณาใส่รหัสสินค้า", "Please enter a product code", "请输入产品编号"));
      return;
    }
    setSavingProduct(true);
    const res = await fetch(`/api/admin/stock/${detail.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...draft, code: draft.code.trim(), image_url: draft.image_url || null }),
    });
    const data = await res.json();
    setSavingProduct(false);
    if (res.ok) {
      setProducts((list) => list.map((p) => (p.id === detail.id ? { ...p, ...data.product } : p)));
      toast.success(t("บันทึกแล้ว", "Saved", "已保存"));
    } else {
      toast.error(data.error || t("บันทึกไม่สำเร็จ", "Save failed", "保存失败"));
    }
  }

  async function setProductArchived(id: number, archived: boolean) {
    const res = await fetch(`/api/admin/stock/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ archived }),
    });
    if (res.ok) {
      setProducts((list) => list.filter((p) => p.id !== id));
      setDetailId(null);
      toast.success(archived ? t("เก็บเข้าคลังแล้ว", "Archived", "已归档") : t("กู้คืนแล้ว", "Restored", "已恢复"));
    } else {
      toast.error(t("ทำรายการไม่สำเร็จ", "Action failed", "操作失败"));
    }
  }

  async function uploadFor(setter: (url: string) => void, file: File) {
    setUploading(true);
    try {
      setter(await uploadImage(file));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("อัปโหลดรูปไม่สำเร็จ", "Upload failed", "上传失败"));
    } finally {
      setUploading(false);
    }
  }

  async function createProduct() {
    if (!newProd.code.trim()) {
      toast.error(t("กรุณาใส่รหัสสินค้า", "Please enter a product code", "请输入产品编号"));
      return;
    }
    setCreating(true);
    const res = await fetch("/api/admin/stock", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        code: newProd.code.trim(),
        category: newProd.category,
        image_url: newProd.image_url || null,
        description: newProd.description,
        variants: newSizes
          .filter((s) => s.size_text.trim() || s.price.trim())
          .map((s) => ({
            code: newProd.code.trim(),
            size_text: s.size_text.trim(),
            ...parseDims(s.size_text),
            price: s.price.trim() === "" ? null : Number(s.price),
            note: s.note,
          })),
      }),
    });
    const data = await res.json();
    setCreating(false);
    if (res.ok) {
      if (!archivedView) setProducts((list) => [...list, data.product]);
      setAddOpen(false);
      setNewProd(emptyNew);
      setNewSizes([{ size_text: "", price: "", note: "" }]);
      toast.success(t("เพิ่มสินค้าแล้ว", "Product added", "已添加产品"));
    } else {
      toast.error(data.error || t("เพิ่มสินค้าไม่สำเร็จ", "Could not add product", "添加产品失败"));
    }
  }

  async function openSync() {
    setSyncOpen(true);
    setSyncPlan(null);
    setSyncError(null);
    setSyncLoading(true);
    try {
      const res = await fetch("/api/admin/stock/sync");
      const data = await res.json();
      if (res.ok) setSyncPlan(data);
      else setSyncError(data.error || "Load failed");
    } catch {
      setSyncError("Network error");
    }
    setSyncLoading(false);
  }

  async function applySync() {
    setSyncApplying(true);
    const res = await fetch("/api/admin/stock/sync", { method: "POST" });
    const data = await res.json();
    setSyncApplying(false);
    if (res.ok) {
      toast.success(
        t(
          `อัปเดตแล้ว ${data.updated} รายการ, เพิ่มขนาดใหม่ ${data.newVariants}, สินค้าใหม่ ${data.newProducts}`,
          `Updated ${data.updated}, new sizes ${data.newVariants}, new products ${data.newProducts}`,
          `已更新 ${data.updated} 项，新增规格 ${data.newVariants}，新增产品 ${data.newProducts}`
        )
      );
      setSyncOpen(false);
      setReloadTick((n) => n + 1);
    } else {
      toast.error(data.error || t("อัปเดตไม่สำเร็จ", "Update failed", "更新失败"));
    }
  }

  async function seedNow() {
    setSeeding(true);
    const res = await fetch("/api/admin/stock/seed", { method: "POST" });
    const data = await res.json();
    setSeeding(false);
    if (res.ok) {
      toast.success(t(`นำเข้า ${data.products} สินค้า / ${data.variants} ขนาดแล้ว`, `Imported ${data.products} products / ${data.variants} sizes`, `已导入 ${data.products} 个产品 / ${data.variants} 个规格`));
      setReloadTick((n) => n + 1);
    } else {
      toast.error(data.error || t("นำเข้าไม่สำเร็จ", "Import failed", "导入失败"));
    }
  }

  const catLabel = (key: string) => {
    const c = CATEGORIES.find((c) => c.key === key);
    return c ? t(c.th, c.en, c.zh) : key;
  };

  const catCounts = useMemo(() => {
    const m = new Map<string, number>();
    products.forEach((p) => {
      if (HIDDEN_CATEGORIES.has(p.category)) return;
      const k = isCustom(p) ? CUSTOM : p.category;
      m.set(k, (m.get(k) || 0) + 1);
    });
    return m;
  }, [products]);

  const visibleProductCount = useMemo(
    () => products.filter((p) => !HIDDEN_CATEGORIES.has(p.category)).length,
    [products]
  );

  const showroomCount = useMemo(
    () => products.filter((p) => p.in_showroom && !HIDDEN_CATEGORIES.has(p.category)).length,
    [products]
  );

  const [importingPhotos, setImportingPhotos] = useState(false);

  // One-off backfill: borrow a photo from a saved quotation's line item that
  // shares the same SKU, for any product that doesn't have one yet — a
  // stand-in until a real product photo is taken. Never overwrites a photo a
  // product already has.
  async function importPhotosFromQuotes() {
    setImportingPhotos(true);
    const res = await fetch("/api/admin/stock/import-photos-from-quotes", { method: "POST" });
    const data = await res.json();
    setImportingPhotos(false);
    if (res.ok) {
      toast.success(
        t(`นำเข้ารูปสำเร็จ ${data.updated} รายการ`, `Imported ${data.updated} photos`, `已导入 ${data.updated} 张图片`)
      );
      if (data.updated > 0) setReloadTick((n) => n + 1);
    } else {
      toast.error(data.error || t("นำเข้าไม่สำเร็จ", "Import failed", "导入失败"));
    }
  }

  // Toggling which stock items are currently set up in the physical
  // showroom — immediate save, no dialog, since this gets flipped often.
  async function toggleShowroom(p: DbProduct) {
    const next = !p.in_showroom;
    setProducts((list) => list.map((x) => (x.id === p.id ? { ...x, in_showroom: next } : x)));
    const res = await fetch(`/api/admin/stock/${p.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ in_showroom: next }),
    });
    if (!res.ok) {
      setProducts((list) => list.map((x) => (x.id === p.id ? { ...x, in_showroom: !next } : x)));
      toast.error(t("บันทึกไม่สำเร็จ", "Save failed", "保存失败"));
    }
  }

  // Whether this product shows on the public "/all-products" page —
  // immediate save, same pattern as toggleShowroom above.
  async function toggleShowOnWebsite(p: DbProduct) {
    const next = !p.show_on_website;
    setProducts((list) => list.map((x) => (x.id === p.id ? { ...x, show_on_website: next } : x)));
    const res = await fetch(`/api/admin/stock/${p.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ show_on_website: next }),
    });
    if (!res.ok) {
      setProducts((list) => list.map((x) => (x.id === p.id ? { ...x, show_on_website: !next } : x)));
      toast.error(t("บันทึกไม่สำเร็จ", "Save failed", "保存失败"));
    }
  }

  // "สต็อกร่วม" — turning this on starts pooling this model's sizes into one
  // shared module count (see shared_available_modules etc.); turning it off
  // leaves whatever modules it had, just stops syncing them into available.
  async function toggleSharedStock(p: DbProduct) {
    const next = !p.shared_stock;
    if (!confirm(t(`${next ? "เปิด" : "ปิด"}สต็อกร่วมสำหรับ "${p.code}" ใช่ไหม?`, `${next ? "Turn on" : "Turn off"} shared stock for "${p.code}"?`, `要${next ? "开启" : "关闭"} "${p.code}" 的共享库存吗？`))) return;
    setProducts((list) => list.map((x) => (x.id === p.id ? { ...x, shared_stock: next } : x)));
    const res = await fetch(`/api/admin/stock/${p.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ shared_stock: next }),
    });
    if (!res.ok) {
      setProducts((list) => list.map((x) => (x.id === p.id ? { ...x, shared_stock: !next } : x)));
      toast.error(t("บันทึกไม่สำเร็จ", "Save failed", "保存失败"));
    } else {
      setReloadTick((n) => n + 1);
    }
  }

  const STATUS_LABEL: Record<StatusKey, string> = {
    ok: t("พร้อมขาย", "In stock", "有货"),
    low: t("ใกล้หมด", "Low stock", "库存偏低"),
    out: t("หมด", "Out of stock", "缺货"),
    untracked: t("ยังไม่ตั้งค่า", "Not set", "未设置"),
  };

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const out: { p: DbProduct; vs: DbVariant[] }[] = [];
    for (const p of products) {
      if (HIDDEN_CATEGORIES.has(p.category)) continue;
      if (cat === CUSTOM ? !isCustom(p) : cat !== "all" && (p.category !== cat || isCustom(p))) continue;
      if (showroomOnly && !p.in_showroom) continue;
      const all = archivedView ? p.stock_variants.slice().sort((a, b) => a.sort_order - b.sort_order) : activeVariants(p);
      if (q) {
        const c = CATEGORIES.find((c) => c.key === p.category);
        const hit =
          p.code.toLowerCase().includes(q) ||
          `${c?.th ?? ""} ${c?.en ?? ""} ${c?.zh ?? ""}`.toLowerCase().includes(q) ||
          all.some((v) => v.code.toLowerCase().includes(q) || v.size_text.toLowerCase().includes(q));
        if (!hit) continue;
      }
      const vs = all.filter((v) => {
        if (statusFilter !== "all" && statusOf(v) !== statusFilter) return false;
        if (kpiExtra === "reserved" && v.reserved <= 0) return false;
        if (kpiExtra === "defective" && v.defective <= 0) return false;
        return true;
      });
      if (vs.length || (statusFilter === "all" && kpiExtra === "none" && all.length === 0)) out.push({ p, vs });
    }
    return out;
  }, [products, query, cat, statusFilter, kpiExtra, archivedView, showroomOnly]);

  const visibleRows = useMemo(() => rows.slice(0, limit), [rows, limit]);
  const allVisibleSelected = visibleRows.length > 0 && visibleRows.every(({ p }) => selectedProductIds.has(p.id));

  function toggleProductSelected(id: number) {
    setSelectedProductIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleSelectAllVisible() {
    setSelectedProductIds((prev) => {
      if (allVisibleSelected) {
        const next = new Set(prev);
        for (const { p } of visibleRows) next.delete(p.id);
        return next;
      }
      const next = new Set(prev);
      for (const { p } of visibleRows) next.add(p.id);
      return next;
    });
  }

  // Drag-to-reorder: moves the dragged product to sit where the drop target
  // is, within the currently filtered/visible list only. The sort_order
  // "slots" already used by this visible set are kept and just handed out in
  // the new order, so products outside the current filter are never touched.
  async function reorderProducts(draggedId: number, targetId: number) {
    if (draggedId === targetId) return;
    const ids = rows.map((r) => r.p.id);
    const fromIdx = ids.indexOf(draggedId);
    const toIdx = ids.indexOf(targetId);
    if (fromIdx < 0 || toIdx < 0) return;

    const slots = rows.map((r) => r.p.sort_order).sort((a, b) => a - b);
    const newIds = ids.slice();
    const [moved] = newIds.splice(fromIdx, 1);
    newIds.splice(toIdx, 0, moved);
    const orderById = new Map(newIds.map((id, i) => [id, slots[i]]));

    setProducts((list) =>
      list
        .map((x) => (orderById.has(x.id) ? { ...x, sort_order: orderById.get(x.id) as number } : x))
        .sort((a, b) => a.sort_order - b.sort_order)
    );

    const changed = rows.filter((r) => orderById.get(r.p.id) !== r.p.sort_order);
    const results = await Promise.all(
      changed.map((r) =>
        fetch(`/api/admin/stock/${r.p.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sort_order: orderById.get(r.p.id) }),
        })
      )
    );
    if (results.some((r) => !r.ok)) {
      toast.error(t("ย้ายตำแหน่งไม่สำเร็จ", "Could not move item", "移动失败"));
      setReloadTick((n) => n + 1);
    }
  }

  // Best sellers (units sold in 2025-2026, from the old sales sheets) with what's left in stock.
  const bestSellers = useMemo(() => {
    const byCode = new Map<string, { available: number; sizes: number }>();
    products.forEach((p) =>
      activeVariants(p).forEach((v) => {
        // A shared-stock product's sizes are cached copies of ONE pool
        // (e.g. HJ-111B's "มีหมอน"/"ไม่มีหมอน" both read 151 from the same
        // count) — summing every sibling here would multiply that single
        // physical count by however many sizes the product has. Only the
        // reference variant ("ตัวนับหลัก") carries a count worth adding.
        if (p.shared_stock && !v.is_shared_reference) return;
        for (const c of new Set([canonCode(v.code), canonCode(p.code)])) {
          const cur = byCode.get(c) ?? { available: 0, sizes: 0 };
          cur.available += v.tracked ? v.available : 0;
          cur.sizes += 1;
          byCode.set(c, cur);
        }
      })
    );
    return TOP_SELLERS.slice(0, 10).map((s) => ({ ...s, stock: byCode.get(canonCode(s.code)) ?? null }));
  }, [products]);

  const totals = useMemo(() => {
    let available = 0, reserved = 0, defective = 0, low = 0, out = 0, tracked = 0, sizes = 0;
    products.forEach((p) =>
      activeVariants(p).forEach((v) => {
        sizes++;
        if (!v.tracked) return;
        tracked++;
        // Same reasoning as bestSellers above — a shared-stock product's
        // non-reference sizes would otherwise multiply its one real pool
        // into the grand total once per sibling size.
        if (!p.shared_stock || v.is_shared_reference) {
          available += v.available;
          reserved += v.reserved;
          defective += v.defective;
        }
        const st = statusOf(v);
        if (st === "low") low++;
        if (st === "out") out++;
      })
    );
    return { available, reserved, defective, low, out, tracked, sizes };
  }, [products]);

  const [exportingExcel, setExportingExcel] = useState(false);

  async function exportExcel(productsToExport: DbProduct[] = products, isSelection = false) {
    setExportingExcel(true);
    try {
      const historyRes = await fetch("/api/admin/stock/activity");
      const historyData = await historyRes.json();
      const historyAll: { created_at: string; actor: string | null; action: string; summary: string }[] = historyRes.ok
        ? historyData.rows ?? []
        : [];
      if (!historyRes.ok) {
        toast.error(t("โหลดประวัติการแก้ไขไม่สำเร็จ (จะ export แค่ยอดสต็อกปัจจุบัน)", "Failed to load edit history (exporting current stock only)", "加载修改历史失败（仅导出当前库存）"));
      }
      // Exporting just a selection — keep only history rows that mention one
      // of the selected products' codes (summary text already includes it,
      // e.g. "ปรับสต็อก BJ-8407: ..."), so the history sheet matches the
      // selection instead of dumping every product's history.
      const history = isSelection
        ? historyAll.filter((h) => productsToExport.some((p) => h.summary.includes(p.code)))
        : historyAll;

      const ExcelJS = (await import("exceljs")).default;
      const wb = new ExcelJS.Workbook();
      const today = new Date().toISOString().slice(0, 10);

      // ── Sheet 1: สินค้า (รุ่น) ──
      const wsProducts = wb.addWorksheet("สินค้า");
      wsProducts.columns = [
        { width: 6 }, { width: PICTURE_COL_WIDTH }, { width: 16 }, { width: 18 },
        { width: 10 }, { width: 28 }, { width: 14 }, { width: 14 }, { width: 12 },
      ];
      wsProducts.mergeCells("A1:I1");
      const productsTitle = wsProducts.getCell("A1");
      productsTitle.value = `รายการสินค้า (รุ่น) — ${today}${isSelection ? " (เฉพาะที่เลือก)" : ""}`;
      productsTitle.alignment = { horizontal: "center", vertical: "middle" };
      productsTitle.font = { bold: true, size: 13 };
      wsProducts.getRow(1).height = TITLE_ROW_HEIGHT;
      styleHeaderRow(
        wsProducts.addRow(["ลำดับ", "รูปภาพ", "รหัสสินค้า", "หมวดหมู่", "จำนวนขนาด", "รายละเอียด", "สี", "วัสดุ", "กล่องต่อชิ้น"])
      );
      for (let i = 0; i < productsToExport.length; i++) {
        const p = productsToExport[i];
        const row = wsProducts.addRow([
          i + 1, "", p.code, CATEGORIES.find((c) => c.key === p.category)?.th ?? p.category,
          activeVariants(p).length, p.description, p.color, p.material, p.boxes_per_item,
        ]);
        row.eachCell((c) => { c.border = THIN_BORDER; c.alignment = DATA_CELL_ALIGNMENT; });
        row.height = DATA_ROW_HEIGHT;
        await embedRowImage(wb, wsProducts, row, p.image_url, 1);
      }

      // ── Sheet 2: ขนาดและสต็อก ──
      const wsStock = wb.addWorksheet("ขนาดและสต็อก");
      const stockHeaders = [
        "ลำดับ", "รูปภาพ", "รุ่น", "รหัส", "ขนาด (มม.)", "ราคา ฿", "หมายเหตุ",
        "พร้อมขาย", "จอง/รอส่ง", "มีตำหนิ/เคลม", "จุดสั่งซื้อ", "ตำแหน่งเก็บ", "กำหนดเข้า (ETA)", "ล็อต/ตู้", "หมายเหตุสต็อก",
        ...(showCost ? ["ต้นทุน"] : []),
      ];
      wsStock.columns = [
        { width: 6 }, { width: PICTURE_COL_WIDTH }, { width: 14 }, { width: 14 }, { width: 16 }, { width: 10 }, { width: 20 },
        { width: 10 }, { width: 10 }, { width: 10 }, { width: 10 }, { width: 14 }, { width: 12 }, { width: 12 }, { width: 20 },
        ...(showCost ? [{ width: 12 }] : []),
      ];
      wsStock.mergeCells(1, 1, 1, stockHeaders.length);
      const stockTitle = wsStock.getCell("A1");
      stockTitle.value = `สต็อกสินค้าแยกตามขนาด — ${today}${isSelection ? " (เฉพาะที่เลือก)" : ""}`;
      stockTitle.alignment = { horizontal: "center", vertical: "middle" };
      stockTitle.font = { bold: true, size: 13 };
      wsStock.getRow(1).height = TITLE_ROW_HEIGHT;
      styleHeaderRow(wsStock.addRow(stockHeaders));
      for (const p of productsToExport) {
        for (const v of activeVariants(p)) {
          const row = wsStock.addRow([
            wsStock.rowCount - 1, "", p.code, v.code, sizeLabel(v), v.price ?? "", v.note,
            v.available, v.reserved, v.defective, v.reorder_point, v.location, v.eta ?? "", v.batch_no, v.stock_note,
            ...(showCost ? [v.landed_cost ?? ""] : []),
          ]);
          row.eachCell((c) => { c.border = THIN_BORDER; c.alignment = DATA_CELL_ALIGNMENT; });
          row.height = DATA_ROW_HEIGHT;
          await embedRowImage(wb, wsStock, row, (v.image_urls ?? [])[0] ?? p.image_url, 1);
        }
      }

      // ── Sheet 3: ประวัติการแก้ไข ──
      const actionLabelsTh: Record<string, string> = {
        create: "สร้างใหม่", update: "แก้ไข", delete: "ลบ", adjust: "ปรับสต็อก", login: "เข้าสู่ระบบ", other: "อื่นๆ",
      };
      const wsHistory = wb.addWorksheet("ประวัติการแก้ไข");
      wsHistory.columns = [{ width: 6 }, { width: 20 }, { width: 16 }, { width: 14 }, { width: 60 }];
      wsHistory.mergeCells("A1:E1");
      const historyTitle = wsHistory.getCell("A1");
      historyTitle.value = `ประวัติการแก้ไขสต็อก — ${today}`;
      historyTitle.alignment = { horizontal: "center", vertical: "middle" };
      historyTitle.font = { bold: true, size: 13 };
      wsHistory.getRow(1).height = TITLE_ROW_HEIGHT;
      styleHeaderRow(wsHistory.addRow(["ลำดับ", "วัน-เวลา", "ผู้แก้ไข", "การกระทำ", "รายละเอียด"]));
      for (let i = 0; i < history.length; i++) {
        const h = history[i];
        const row = wsHistory.addRow([
          i + 1, new Date(h.created_at).toLocaleString("th-TH"), h.actor ?? "-", actionLabelsTh[h.action] ?? h.action, h.summary,
        ]);
        row.eachCell((c) => { c.border = THIN_BORDER; c.alignment = { ...DATA_CELL_ALIGNMENT, horizontal: "left" }; });
      }

      await downloadWorkbook(wb, isSelection ? `futai-stock-selected-${today}.xlsx` : `futai-stock-${today}.xlsx`);
    } finally {
      setExportingExcel(false);
    }
  }

  async function exportSelectedExcel() {
    const selected = products.filter((p) => selectedProductIds.has(p.id));
    if (selected.length === 0) return;
    await exportExcel(selected, true);
  }

  const showCodePerRow = (p: DbProduct) => new Set(activeVariants(p).map((v) => v.code)).size > 1;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#1A1A1A]">
            {archivedView ? t("สต็อก — ที่เก็บถาวร", "Stock — Archived", "库存 — 已归档") : t("สต็อกสินค้า", "Stock", "库存")}
          </h1>
          <p className="text-sm text-[#6B6B6B] mt-0.5">
            {t(
              "ข้อมูลอยู่ในฐานข้อมูลกลาง ทุกคนเห็นตรงกัน — นับสต็อกแยกตามขนาด และเก็บประวัติการแก้ไข",
              "Shared database — everyone sees the same numbers; stock is tracked per size with an edit history",
              "共享数据库——所有人看到的数据一致；按尺寸统计库存并保留修改记录"
            )}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {!archivedView && (
            <Button size="sm" onClick={() => setAddOpen(true)}>
              <Plus size={14} className="mr-1.5" /> {t("เพิ่มสินค้า", "Add product", "添加产品")}
            </Button>
          )}
          {!archivedView && products.length > 0 && (
            <Button size="sm" variant="outline" onClick={openSync}>
              <RefreshCw size={14} className="mr-1.5" /> {t("อัปเดตจากไฟล์ล่าสุด", "Update from latest file", "从最新文件更新")}
            </Button>
          )}
          {!archivedView && products.length > 0 && (
            <Button size="sm" variant="outline" onClick={importPhotosFromQuotes} disabled={importingPhotos}>
              {importingPhotos ? <Loader2 size={14} className="mr-1.5 animate-spin" /> : <ImageIcon size={14} className="mr-1.5" />}
              {t("นำเข้ารูปจากใบเสนอราคา", "Import photos from quotations", "从报价单导入图片")}
            </Button>
          )}
          <Button size="sm" variant="outline" onClick={() => exportExcel()} disabled={!products.length || exportingExcel}>
            <Download size={14} className="mr-1.5" /> {exportingExcel ? t("กำลังสร้างไฟล์...", "Generating...", "生成中...") : t("Export Excel", "Export Excel", "导出Excel")}
          </Button>
          {selectedProductIds.size > 0 && (
            <Button size="sm" onClick={exportSelectedExcel} disabled={exportingExcel} className="bg-[#C8102E] hover:bg-[#A50D26]">
              <Download size={14} className="mr-1.5" />
              {exportingExcel
                ? t("กำลังสร้างไฟล์...", "Generating...", "生成中...")
                : t(`ดาวน์โหลดที่เลือก (${selectedProductIds.size})`, `Download selected (${selectedProductIds.size})`, `下载所选 (${selectedProductIds.size})`)}
            </Button>
          )}
          {selectedProductIds.size > 0 && (
            <Button size="sm" variant="ghost" onClick={() => setSelectedProductIds(new Set())} className="text-[#9CA3AF]">
              {t("ล้างที่เลือก", "Clear selection", "清除所选")}
            </Button>
          )}
          <Button size="sm" variant="outline" onClick={() => { setArchivedView((v) => !v); setCat("all"); setLimit(PAGE); }}>
            {archivedView ? (
              <><ArchiveRestore size={14} className="mr-1.5" /> {t("กลับไปรายการปกติ", "Back to active", "返回正常列表")}</>
            ) : (
              <><Archive size={14} className="mr-1.5" /> {t("ที่เก็บถาวร", "Archived", "已归档")}</>
            )}
          </Button>
        </div>
      </div>

      {loading ? (
        <div className="bg-white rounded-xl shadow-sm py-16 text-center text-sm text-[#6B6B6B]">
          <Loader2 size={20} className="mx-auto mb-2 animate-spin" />
          {t("กำลังโหลด...", "Loading...", "加载中...")}
        </div>
      ) : loadError ? (
        <div className="bg-white rounded-xl shadow-sm p-6 space-y-2">
          <p className="text-sm font-semibold text-red-600 flex items-center gap-2">
            <TriangleAlert size={16} /> {t("โหลดข้อมูลสต็อกไม่สำเร็จ", "Could not load stock data", "无法加载库存数据")}
          </p>
          <p className="text-xs font-mono text-[#6B6B6B]">{loadError}</p>
          <p className="text-xs text-[#6B6B6B]">
            {t(
              "ถ้ายังไม่เคยสร้างตาราง ให้รันไฟล์ scripts/create-stock-tables-2026-09.sql ใน Supabase SQL Editor ก่อน (ถ้ารันแล้วให้ลอง Settings → API → Reload schema)",
              "If the tables don't exist yet, run scripts/create-stock-tables-2026-09.sql in the Supabase SQL editor first (already did? try Settings → API → Reload schema)",
              "如果尚未建表，请先在 Supabase SQL Editor 运行 scripts/create-stock-tables-2026-09.sql（已运行请尝试 Settings → API → Reload schema）"
            )}
          </p>
          <Button size="sm" variant="outline" onClick={() => setReloadTick((n) => n + 1)}>
            {t("ลองโหลดใหม่", "Retry", "重试")}
          </Button>
        </div>
      ) : products.length === 0 && !archivedView ? (
        <div className="bg-white rounded-xl shadow-sm p-8 text-center space-y-3">
          <Database size={30} className="mx-auto text-[#9CA3AF]" />
          <p className="text-sm font-semibold text-[#1A1A1A]">{t("ฐานข้อมูลสต็อกยังว่างอยู่", "The stock database is empty", "库存数据库为空")}</p>
          <p className="text-xs text-[#6B6B6B]">
            {t(
              "นำเข้าข้อมูลเริ่มต้นจากไฟล์รหัสสินค้า + ตารางสต็อกเดิม (ทำได้ครั้งเดียว)",
              "Load the starting data from the product-code file + the original stock sheet (one time only)",
              "从产品编号文件 + 原库存表导入初始数据（仅限一次）"
            )}
          </p>
          <Button onClick={seedNow} disabled={seeding}>
            {seeding ? <Loader2 size={14} className="mr-1.5 animate-spin" /> : <Database size={14} className="mr-1.5" />}
            {t("นำเข้าข้อมูลเริ่มต้น", "Import starting data", "导入初始数据")}
          </Button>
        </div>
      ) : (
        <>
          {!archivedView && (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              {[
                {
                  label: t("สินค้า (รุ่น)", "Products", "产品数"), value: fmt(products.length),
                  sub: `${fmt(totals.sizes)} ${t("ขนาด — กดเพื่อล้างตัวกรอง", "sizes — click to clear filters", "规格 — 点击清除筛选")}`,
                  onClick: () => { setStatusFilter("all"); setKpiExtra("none"); setQuery(""); setCat("all"); setLimit(PAGE); },
                  isActive: () => statusFilter === "all" && kpiExtra === "none",
                },
                {
                  label: t("พร้อมขาย", "Available", "可售"), value: fmt(totals.available),
                  sub: t("ชิ้น (ทุกขนาดรวมกัน) — กดเพื่อกรอง", "pcs (all sizes) — click to filter", "件（所有尺寸）— 点击筛选"),
                  onClick: () => { setStatusFilter((f) => (f === "ok" ? "all" : "ok")); setKpiExtra("none"); setLimit(PAGE); },
                  isActive: () => statusFilter === "ok",
                },
                {
                  label: t("จอง/รอส่ง", "Reserved", "已预订/待发"), value: fmt(totals.reserved),
                  sub: t("ชิ้น — กดเพื่อดูเฉพาะที่มีจอง", "pcs — click to show only reserved", "件 — 点击只看已预订"),
                  onClick: () => { setKpiExtra((k) => (k === "reserved" ? "none" : "reserved")); setStatusFilter("all"); setLimit(PAGE); },
                  isActive: () => kpiExtra === "reserved",
                },
                {
                  label: t("มีตำหนิ/รอเคลม", "Defective", "瑕疵/待索赔"), value: fmt(totals.defective),
                  sub: t("ชิ้น — กดเพื่อดูเฉพาะที่มีตำหนิ", "pcs — click to show only defective", "件 — 点击只看瑕疵"),
                  onClick: () => { setKpiExtra((k) => (k === "defective" ? "none" : "defective")); setStatusFilter("all"); setLimit(PAGE); },
                  isActive: () => kpiExtra === "defective",
                },
                {
                  label: t("ขนาดที่ใกล้หมด", "Sizes low", "库存偏低规格"), value: fmt(totals.low),
                  sub: t("ถึงจุดสั่งซื้อ — กดเพื่อดู", "at reorder point — click to view", "已到补货点 — 点击查看"),
                  onClick: () => { setStatusFilter((f) => (f === "low" ? "all" : "low")); setKpiExtra("none"); setCat("all"); setLimit(PAGE); },
                  isActive: () => statusFilter === "low",
                },
                {
                  label: t("ขนาดที่หมดสต็อก", "Sizes out", "缺货规格"), value: fmt(totals.out),
                  sub: t("กดเพื่อดูรายการที่หมด", "Click to view out-of-stock items", "点击查看缺货项目"),
                  onClick: () => { setStatusFilter((f) => (f === "out" ? "all" : "out")); setKpiExtra("none"); setCat("all"); setLimit(PAGE); },
                  isActive: () => statusFilter === "out",
                },
              ].map((c) => {
                const active = c.isActive();
                return (
                  <button
                    key={c.label}
                    type="button"
                    onClick={c.onClick}
                    className={`bg-white rounded-xl shadow-sm p-4 text-left cursor-pointer hover:shadow-md transition-shadow ${
                      active ? "ring-2 ring-[#C8102E]" : ""
                    }`}
                  >
                    <p className="text-xs text-[#6B6B6B]">{c.label}</p>
                    <p className="text-2xl font-bold text-[#1A1A1A] mt-1">{c.value}</p>
                    <p className="text-[10px] text-[#9CA3AF] mt-1">{c.sub}</p>
                  </button>
                );
              })}
            </div>
          )}

          {!archivedView && (
            <div className="bg-white rounded-xl shadow-sm p-4">
              <div className="flex items-baseline justify-between flex-wrap gap-1 mb-2">
                <p className="text-sm font-semibold text-[#1A1A1A]">{t("สินค้าขายดี Top 10", "Best sellers — Top 10", "热销产品 Top 10")}</p>
                <p className="text-[10px] text-[#9CA3AF]">
                  {t("นับจากจำนวนที่ขายในไฟล์ยอดขายเดิม ปี 2025–2026 (ไม่รวมของแถม) · กดเพื่อค้นหาในสต็อก", "Units sold in the original 2025–2026 sales sheets (free items excluded) · click to find it in stock", "统计原销售表2025–2026年销量（不含赠品）· 点击可在库存中查找")}
                </p>
              </div>
              <div className="flex gap-2 overflow-x-auto pb-1">
                {bestSellers.map((b, i) => {
                  const tone =
                    !b.stock ? "border-[#E8E5E0] bg-[#FAF7F2]" : b.stock.available <= 0 ? "border-red-200 bg-red-50" : "border-green-200 bg-green-50";
                  return (
                    <button
                      key={b.code}
                      type="button"
                      onClick={() => { setQuery(b.code); setCat("all"); setStatusFilter("all"); setKpiExtra("none"); setLimit(PAGE); }}
                      className={`shrink-0 text-left rounded-lg border px-3 py-2 min-w-[150px] hover:shadow-sm transition-shadow ${tone}`}
                    >
                      <p className="text-[10px] text-[#9CA3AF]">#{i + 1}</p>
                      <p className="text-xs font-mono font-semibold text-[#1A1A1A]">{b.code}</p>
                      <p className="text-[11px] text-[#6B6B6B]">
                        {t("ขายแล้ว", "Sold", "已售")} <span className="font-semibold text-[#1A1A1A]">{fmt(b.qty)}</span> {t("ชิ้น", "pcs", "件")}
                      </p>
                      <p className="text-[11px]">
                        {b.stock ? (
                          <span className={b.stock.available <= 0 ? "text-red-600 font-semibold" : "text-green-700 font-semibold"}>
                            {t("คงเหลือ", "In stock", "库存")} {fmt(b.stock.available)}
                          </span>
                        ) : (
                          <span className="text-[#9CA3AF]">{t("ไม่อยู่ในรายการสต็อก", "not in stock list", "不在库存列表")}</span>
                        )}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="bg-white rounded-xl shadow-sm p-4 space-y-3">
            <div className="flex flex-wrap gap-2">
              <div className="relative flex-1 min-w-[220px]">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#9CA3AF]" />
                <Input
                  className="pl-9"
                  value={query}
                  onChange={(e) => { setQuery(e.target.value); setLimit(PAGE); }}
                  placeholder={t("ค้นหารหัสสินค้า / หมวดหมู่ / ขนาด...", "Search code / category / size...", "搜索编号 / 分类 / 尺寸...")}
                />
              </div>
              <Select value={statusFilter} onValueChange={(v) => { setStatusFilter((v ?? "all") as StatusFilter); setKpiExtra("none"); setLimit(PAGE); }}>
                <SelectTrigger className="w-44">
                  <SelectValue>
                    {(v: StatusFilter) => (v === "all" ? t("ทุกสถานะ", "All statuses", "全部状态") : STATUS_LABEL[v])}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t("ทุกสถานะ", "All statuses", "全部状态")}</SelectItem>
                  {(["ok", "low", "out", "untracked"] as StatusKey[]).map((s) => (
                    <SelectItem key={s} value={s}>{STATUS_LABEL[s]}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <button
                type="button"
                onClick={() => { setShowroomOnly((v) => !v); setLimit(PAGE); }}
                className={`inline-flex items-center gap-1.5 px-3 rounded-md text-xs font-semibold transition-colors ${showroomOnly ? "bg-purple-600 text-white" : "bg-[#F0EDE6] text-[#6B6B6B] hover:bg-[#E8E5E0]"}`}
              >
                <Store size={14} />
                {t("เฉพาะในโชว์รูม", "Showroom only", "仅展厅")} ({showroomCount})
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => { setCat("all"); setLimit(PAGE); }}
                className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${cat === "all" ? "bg-[#1A1A1A] text-white" : "bg-[#F0EDE6] text-[#6B6B6B] hover:bg-[#E8E5E0]"}`}
              >
                {t("ทั้งหมด", "All", "全部")} ({visibleProductCount})
              </button>
              <button
                type="button"
                onClick={() => { setCat(CUSTOM); setLimit(PAGE); }}
                className={`px-3 py-1 rounded-full text-xs font-semibold transition-colors ${cat === CUSTOM ? "bg-amber-600 text-white" : "bg-amber-100 text-amber-800 hover:bg-amber-200"}`}
              >
                {t("สั่งทำ / Custom / 定制", "Custom order / 定制", "定制 / Custom")} ({catCounts.get(CUSTOM) ?? 0})
              </button>
              {CATEGORIES.filter((c) => !HIDDEN_CATEGORIES.has(c.key)).map((c) => (
                <button
                  key={c.key}
                  type="button"
                  onClick={() => { setCat(c.key); setLimit(PAGE); }}
                  className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${cat === c.key ? "bg-[#C8102E] text-white" : "bg-[#F0EDE6] text-[#6B6B6B] hover:bg-[#E8E5E0]"}`}
                >
                  {t(c.th, c.en, c.zh)} ({catCounts.get(c.key) ?? 0})
                </button>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-sm overflow-x-auto">
            <Table>
              <TableHeader className="sticky top-0 z-10">
                <TableRow className="bg-[#FAF7F2]">
                  <TableHead className="text-xs w-10 text-center">
                    <Checkbox checked={allVisibleSelected} onCheckedChange={toggleSelectAllVisible} aria-label={t("เลือกทั้งหมด", "Select all", "全选")} />
                  </TableHead>
                  <TableHead className="text-xs w-32 text-center">{t("รูป", "Photo", "图片")}</TableHead>
                  <TableHead className="text-xs">{t("รหัสสินค้า", "Code", "编号")}</TableHead>
                  <TableHead className="text-xs">{t("ขนาด (มม.) / ราคา ฿", "Size (mm) / Price ฿", "尺寸(mm) / 价格 ฿")}</TableHead>
                  <TableHead className="text-xs w-24 text-center">{t("พร้อมขาย", "Available", "可售")}</TableHead>
                  <TableHead className="text-xs w-24 text-center">{t("จอง/รอส่ง", "Reserved", "已预订")}</TableHead>
                  <TableHead className="text-xs w-24 text-center">{t("ตำหนิ/เคลม", "Defective", "瑕疵")}</TableHead>
                  <TableHead className="text-xs w-32 text-center">{t("ตำแหน่งเก็บ", "Location", "库位")}</TableHead>
                  <TableHead className="text-xs text-center">{t("สถานะ", "Status", "状态")}</TableHead>
                  <TableHead className="text-xs" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={10} className="text-center py-12 text-[#6B6B6B]">
                      <PackageSearch size={28} className="mx-auto mb-2 opacity-40" />
                      {t("ไม่พบสินค้าที่ตรงกับตัวกรอง", "No products match your filters", "没有符合筛选条件的产品")}
                    </TableCell>
                  </TableRow>
                ) : (
                  visibleRows.map(({ p, vs }) => {
                    const span = Math.max(vs.length, 1);
                    return (
                      <Fragment key={p.id}>
                        {(vs.length ? vs : [null]).map((v, n) => {
                          const first = n === 0;
                          const st = v ? statusOf(v) : "untracked";
                          return (
                            <TableRow
                              key={v?.id ?? "empty"}
                              onDragOver={(e) => {
                                if (draggedProductId == null || draggedProductId === p.id) return;
                                e.preventDefault();
                                e.dataTransfer.dropEffect = "move";
                                if (dragOverProductId !== p.id) setDragOverProductId(p.id);
                              }}
                              onDragLeave={() => {
                                if (dragOverProductId === p.id) setDragOverProductId(null);
                              }}
                              onDrop={(e) => {
                                e.preventDefault();
                                if (draggedProductId != null) reorderProducts(draggedProductId, p.id);
                                setDraggedProductId(null);
                                setDragOverProductId(null);
                              }}
                              className={`hover:bg-[#FAF7F2]/50 ${first ? "border-t-2 border-t-[#E8E5E0]" : ""} ${
                                p.shared_stock && v?.is_shared_reference ? "bg-blue-50/60 hover:bg-blue-50" : ""
                              } ${
                                dragOverProductId === p.id ? "bg-[#C8102E]/5 outline outline-2 outline-[#C8102E]/40 -outline-offset-2" : ""
                              } ${draggedProductId === p.id ? "opacity-50" : ""}`}
                            >
                              {first && (
                                <TableCell rowSpan={span} className="align-top text-center">
                                  <Checkbox
                                    checked={selectedProductIds.has(p.id)}
                                    onCheckedChange={() => toggleProductSelected(p.id)}
                                    aria-label={t(`เลือก ${p.code}`, `Select ${p.code}`, `选择 ${p.code}`)}
                                  />
                                </TableCell>
                              )}
                              <TableCell className="align-top text-center">
                                {(() => {
                                  const photos = effectivePhotos(p, v, first);
                                  // Read-only preview here — adding/removing photos (including
                                  // per-size ones) happens in "รายละเอียด / แก้ไข" so the row
                                  // doesn't get cluttered with upload controls on every size.
                                  if (photos.length === 0) {
                                    return (
                                      <button type="button" onClick={() => openDetail(p)} className="text-[10px] text-[#9CA3AF]">-</button>
                                    );
                                  }
                                  return (
                                    <div className="flex flex-col items-center gap-1.5">
                                      {photos.map((url, i) => (
                                        <button
                                          key={url + i}
                                          type="button"
                                          onClick={() => openDetail(p)}
                                          className="relative block w-24 h-24 rounded-lg bg-white overflow-hidden border border-[#E8E5E0] hover:border-[#C8102E] transition-colors"
                                          aria-label={p.code}
                                        >
                                          <Image src={url} alt={p.code} fill sizes="96px" unoptimized className="object-contain" />
                                        </button>
                                      ))}
                                    </div>
                                  );
                                })()}
                              </TableCell>
                              {first && (
                                <>
                                  <TableCell rowSpan={span} className="align-top">
                                    <p className="text-sm font-mono font-medium">{p.code}</p>
                                    <p className="text-[10px] text-[#9CA3AF]">{catLabel(p.category)}</p>
                                    <div className="flex flex-wrap gap-1 mt-1">
                                      <button
                                        type="button"
                                        onClick={() => toggleShowroom(p)}
                                        title={t("กดเพื่อตั้ง/ยกเลิกว่าอยู่ในโชว์รูมตอนนี้", "Click to toggle whether this is currently in the showroom", "点击切换是否当前陈列在展厅")}
                                        className={`inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[10px] font-semibold transition-colors ${
                                          p.in_showroom ? "bg-purple-100 text-purple-700 hover:bg-purple-200" : "bg-[#F0EDE6] text-[#9CA3AF] hover:bg-[#E8E5E0]"
                                        }`}
                                      >
                                        <Store size={10} />
                                        {t("โชว์รูม", "Showroom", "展厅")}
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => toggleShowOnWebsite(p)}
                                        title={t("กดเพื่อแสดง/ซ่อนสินค้านี้ในหน้าเว็บไซต์ \"สินค้าทั้งหมด\"", "Click to show/hide this product on the public \"All products\" page", "点击在公开的\"全部产品\"页面显示/隐藏此产品")}
                                        className={`inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[10px] font-semibold transition-colors ${
                                          p.show_on_website ? "bg-green-100 text-green-700 hover:bg-green-200" : "bg-[#F0EDE6] text-[#9CA3AF] hover:bg-[#E8E5E0]"
                                        }`}
                                      >
                                        <Globe size={10} />
                                        {t("หน้าเว็บไซต์", "Website", "网站")}
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => toggleSharedStock(p)}
                                        title={t("สต็อกร่วม — ทุกขนาดของรุ่นนี้ใช้สต็อกร่วมกัน", "Shared stock — every size of this model shares one pool", "共享库存 — 该型号所有规格共用一个库存池")}
                                        className={`inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[10px] font-semibold transition-colors ${
                                          p.shared_stock ? "bg-blue-100 text-blue-700 hover:bg-blue-200" : "bg-[#F0EDE6] text-[#9CA3AF] hover:bg-[#E8E5E0]"
                                        }`}
                                      >
                                        <Database size={10} />
                                        {t("สต็อกร่วม", "Shared stock", "共享库存")}
                                      </button>
                                    </div>
                                    {p.shared_stock && (
                                      <div className="mt-1 text-[10px] text-blue-700 bg-blue-50 rounded px-1.5 py-1 space-y-0.5">
                                        <p className="text-[9px] text-blue-600/70">
                                          {t(`ตัวเลขดูได้ที่แถว ${sharedReferenceLabel(p)} ด้านขวา`, `See the ${sharedReferenceLabel(p)} row for the number`, `数量见右侧${sharedReferenceLabel(p)}行`)}
                                        </p>
                                        {!archivedView && (
                                          <div className="flex flex-wrap gap-1 pt-0.5">
                                            <button type="button" onClick={() => openAdjustModal(p, null, "IN")} className="px-1.5 py-0.5 rounded bg-[#1A1A1A] text-white hover:bg-[#C8102E]">
                                              {t("ปรับยอด / จอง", "Adjust / reserve", "调整/预订")}
                                            </button>
                                            {sharedReferenceVariant(p) && (
                                              <button type="button" onClick={() => openStockCard(p, sharedReferenceVariant(p)!)} title={t("ดูประวัติ Stock Card", "View Stock Card history", "查看库存卡记录")} className="p-1 rounded text-[#9CA3AF] hover:text-[#1A1A1A] hover:bg-white border border-transparent hover:border-[#E8E5E0]">
                                                <History size={10} />
                                              </button>
                                            )}
                                            {sharedSetsReserved(p) > 0 && (
                                              <button type="button" onClick={() => openReservations(p)} className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 hover:bg-blue-100">
                                                <ClipboardList size={9} /> {t("รายการจอง", "Reservations", "预订明细")}
                                              </button>
                                            )}
                                          </div>
                                        )}
                                      </div>
                                    )}
                                    {p.from_stock && (
                                      <p className="text-[10px] text-amber-700">{t("มีเฉพาะในตารางสต็อกเดิม (ยังไม่มีในไฟล์รหัสสินค้า)", "only in the old stock sheet (not in the product-code file)", "仅在旧库存表中（编号文件中没有）")}</p>
                                    )}
                                    {showCodePerRow(p) && (
                                      <p className="text-[10px] text-[#9CA3AF] italic">
                                        {t(`รุ่นเดียวกัน ${activeVariants(p).length} ขนาด/รหัส`, `same model · ${activeVariants(p).length} sizes/codes`, `同款 · ${activeVariants(p).length} 个规格/编号`)}
                                      </p>
                                    )}
                                  </TableCell>
                                </>
                              )}
                              {v ? (
                                <>
                                  <TableCell className="text-xs text-[#6B6B6B]">
                                    {showCodePerRow(p) && <p className="text-sm font-mono font-semibold text-[#1A1A1A]">{v.code}</p>}
                                    <p className="font-mono">
                                      {sizeLabel(v)}
                                      {v.flag && (
                                        <span title={v.flag} className="ml-1.5 inline-flex align-middle text-amber-600">
                                          <TriangleAlert size={12} />
                                        </span>
                                      )}
                                      {p.shared_stock && v.is_shared_reference && (
                                        <span
                                          title={t(
                                            "แถวนี้คือตัวนับหลักของสต็อกร่วม — แก้ตัวเลขที่นี่ ไซส์อื่นคำนวณตามอัตโนมัติ",
                                            "This is the main counter for the shared pool — edit the number here, other sizes follow automatically",
                                            "这是共享库存的主计数行 — 在此修改数量，其他尺寸会自动跟随"
                                          )}
                                          className="ml-1.5 inline-flex items-center gap-0.5 align-middle text-[9px] font-semibold px-1.5 py-0.5 rounded-full bg-blue-100 text-blue-700"
                                        >
                                          <Database size={9} /> {t("ตัวนับหลัก", "Main counter", "主计数行")}
                                        </span>
                                      )}
                                    </p>
                                    {p.shared_stock && !v.is_shared_reference && (
                                      <p className="text-[10px] text-blue-600/70">
                                        → {t(`นับที่แถว "${sharedReferenceLabel(p)}"`, `see the "${sharedReferenceLabel(p)}" row`, `数量见"${sharedReferenceLabel(p)}"行`)}
                                      </p>
                                    )}
                                    {v.available < 0 && (
                                      <p className="text-amber-700">{t(`ล็อกเกินของในโกดัง ${fmt(-v.available)} ชิ้น`, `over-locked by ${fmt(-v.available)}`, `锁单超出库存 ${fmt(-v.available)}`)}</p>
                                    )}
                                    {v.stock_note && <p className="text-[10px] text-[#9CA3AF] max-w-[16rem] break-words">🔒 {v.stock_note}</p>}
                                    <p className="font-semibold text-[#1A1A1A]">
                                      {v.price != null ? fmt(v.price) : <span className="font-normal text-[#9CA3AF]">{t("ยังไม่มีราคา", "No price yet", "暂无价格")}</span>}
                                      {v.note && <span className="ml-1.5 font-normal text-[#9CA3AF]">· {v.note}</span>}
                                    </p>
                                  </TableCell>
                                  {(["available", "reserved", "defective"] as const).map((f) => {
                                    // For a shared-stock product, only the variant flagged
                                    // is_shared_reference carries the real number now — shown as
                                    // the exact set count (e.g. 4.5), not its own floor-divided
                                    // piece count, so it matches what receive/reserve/adjust use.
                                    // Every other size is left blank here (the "→ นับที่..." note
                                    // above points to the reference row; the picker still shows a
                                    // real sellable count per size when selling).
                                    const isReferenceRow = p.shared_stock && v.is_shared_reference;
                                    const hideForSharedStock = p.shared_stock && !v.is_shared_reference;
                                    const sharedPreciseValue =
                                      f === "available" ? sharedSetsAvailable(p) : f === "reserved" ? sharedSetsReserved(p) : sharedSetsDefective(p);
                                    return (
                                      <TableCell key={f} className="text-center">
                                        <Input
                                          type="number"
                                          step="any"
                                          disabled
                                          readOnly
                                          title={t("แก้ตรงนี้ไม่ได้ — ใช้ปุ่มด้านล่างเพื่อปรับยอด จะได้เก็บประวัติการแก้ไขไว้ทุกครั้ง", "Can't type over this — use the button below so every change is logged", "此处无法直接编辑 — 请使用下方按钮调整，以保留每次修改记录")}
                                          className="h-8 w-20 text-xs mx-auto bg-[#F5F3EF] cursor-not-allowed"
                                          value={hideForSharedStock ? "" : isReferenceRow ? sharedPreciseValue : v[f] || ""}
                                          placeholder={hideForSharedStock ? "–" : "0"}
                                        />
                                        {f === "available" && !archivedView && !p.shared_stock && (
                                          <div className="flex justify-center mt-1">
                                            <button
                                              type="button"
                                              onClick={() => openAdjustModal(p, v, "IN")}
                                              title={t("รับเข้า / จอง / ตัดส่งออก / ตำหนิ / ตรวจนับ", "Receive / reserve / ship / defect / stocktake", "入库/预订/出库/次品/盘点")}
                                              className="text-[9px] px-1.5 py-0.5 rounded bg-[#1A1A1A] text-white hover:bg-[#C8102E]"
                                            >
                                              {t("ปรับยอด / จอง", "Adjust / reserve", "调整/预订")}
                                            </button>
                                          </div>
                                        )}
                                        {f === "reserved" && v.reserved > 0 && (
                                          <div className="flex justify-center mt-1">
                                            <button
                                              type="button"
                                              onClick={() => openReservations(p)}
                                              title={t("ดูว่าจองให้ใครไว้บ้าง", "See who it's reserved for", "查看预订明细")}
                                              className="inline-flex items-center gap-0.5 text-[9px] px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 hover:bg-blue-100"
                                            >
                                              <ClipboardList size={9} /> {t("รายการจอง", "Reservations", "预订明细")}
                                            </button>
                                          </div>
                                        )}
                                      </TableCell>
                                    );
                                  })}
                                  <TableCell className="text-center">
                                    <Input
                                      className="h-8 w-28 text-xs mx-auto"
                                      disabled={archivedView}
                                      value={v.location}
                                      placeholder={t("เช่น โกดัง1-A2", "e.g. WH1-A2", "如 仓1-A2")}
                                      onChange={(e) => editVariant(p.id, v.id, { location: e.target.value })}
                                    />
                                  </TableCell>
                                  <TableCell className="text-center">
                                    <div className="inline-flex items-center gap-1.5">
                                      <span className={`text-[11px] font-medium px-2 py-1 rounded whitespace-nowrap ${STATUS_STYLE[st]}`}>
                                        {STATUS_LABEL[st]}
                                      </span>
                                      {!archivedView && !p.shared_stock && (
                                        <button
                                          type="button"
                                          onClick={() => openStockCard(p, v)}
                                          title={t("ดูประวัติ Stock Card", "View Stock Card history", "查看库存卡记录")}
                                          className="p-1 rounded text-[#9CA3AF] hover:text-[#1A1A1A] hover:bg-[#F5F3EF] border border-transparent hover:border-[#E8E5E0]"
                                        >
                                          <History size={13} />
                                        </button>
                                      )}
                                    </div>
                                  </TableCell>
                                </>
                              ) : (
                                <TableCell colSpan={7} className="text-xs text-[#9CA3AF]">{t("ยังไม่มีขนาด — กด \"รายละเอียด\" เพื่อเพิ่ม", "No sizes yet — open Details to add one", "暂无规格 — 打开详情添加")}</TableCell>
                              )}
                              {first && (
                                <TableCell rowSpan={span} className="align-top">
                                  <div className="flex items-start gap-1.5">
                                    {archivedView ? (
                                      <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => setProductArchived(p.id, false)}>
                                        <ArchiveRestore size={12} className="mr-1" /> {t("กู้คืน", "Restore", "恢复")}
                                      </Button>
                                    ) : (
                                      <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => openDetail(p)}>
                                        {t("รายละเอียด / แก้ไข", "Details / Edit", "详情 / 编辑")}
                                      </Button>
                                    )}
                                    {!archivedView && (
                                      <div
                                        draggable
                                        onDragStart={(e) => {
                                          setDraggedProductId(p.id);
                                          e.dataTransfer.effectAllowed = "move";
                                        }}
                                        onDragEnd={() => {
                                          setDraggedProductId(null);
                                          setDragOverProductId(null);
                                        }}
                                        title={t("คลิกค้างแล้วลากเพื่อย้ายตำแหน่ง", "Click and hold, then drag to reorder", "按住并拖动以排序")}
                                        className="cursor-grab active:cursor-grabbing text-[#9CA3AF] hover:text-[#1A1A1A] self-center"
                                      >
                                        <GripVertical size={16} />
                                      </div>
                                    )}
                                  </div>
                                </TableCell>
                              )}
                            </TableRow>
                          );
                        })}
                      </Fragment>
                    );
                  })
                )}
              </TableBody>
            </Table>
            {rows.length > limit && (
              <div className="p-3 text-center border-t border-[#E8E5E0]">
                <Button size="sm" variant="outline" onClick={() => setLimit((l) => l + PAGE)}>
                  {t("แสดงเพิ่ม", "Show more", "显示更多")} ({rows.length - limit})
                </Button>
              </div>
            )}
          </div>
        </>
      )}

      {/* ── details / edit ── */}
      <Dialog open={!!detail} onOpenChange={(o) => !o && setDetailId(null)}>
        <DialogContent className="max-w-6xl sm:max-w-6xl max-h-[92vh] flex flex-col">
          <DialogHeader>
            <DialogTitle>
              <span className="font-mono">{detail?.code}</span>
              <span className="ml-2 text-sm font-normal text-[#6B6B6B]">{detail && catLabel(detail.category)}</span>
            </DialogTitle>
          </DialogHeader>

          {detail && (
            <div className="flex-1 min-h-0 overflow-y-auto space-y-4 py-1">
              <div className="flex flex-col sm:flex-row gap-4">
                <div className="w-full sm:w-72 shrink-0 space-y-2">
                  <div className="relative w-full aspect-square rounded-lg bg-white overflow-hidden border border-[#E8E5E0]">
                    {draft.image_url ? (
                      <Image src={draft.image_url} alt={draft.code} fill sizes="288px" unoptimized className="object-contain" />
                    ) : (
                      <p className="absolute inset-0 flex items-center justify-center text-xs text-[#9CA3AF]">{t("ยังไม่มีรูป", "No photo yet", "暂无图片")}</p>
                    )}
                    {uploading && (
                      <div className="absolute inset-0 bg-white/80 flex items-center justify-center">
                        <Loader2 className="animate-spin text-[#C8102E]" />
                      </div>
                    )}
                  </div>
                  <label className="flex items-center justify-center gap-1.5 text-xs font-medium border rounded-md px-3 py-1.5 cursor-pointer bg-white hover:bg-[#F0EDE6]">
                    <Upload size={13} /> {draft.image_url ? t("เปลี่ยนรูป", "Change photo", "更换图片") : t("อัปโหลดรูป", "Upload photo", "上传图片")}
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) uploadFor((url) => setDraft((d) => ({ ...d, image_url: url })), f);
                        e.target.value = "";
                      }}
                    />
                  </label>

                  {/* Up to 2 extra photos (3 total with the main one above) — same model
                      from another angle, a detail shot, etc. */}
                  <div>
                    <Label className="text-xs">{t("รูปเพิ่มเติม (สูงสุด 2 รูป)", "Extra photos (up to 2)", "更多图片（最多2张）")}</Label>
                    <div className="flex gap-2 mt-1">
                      {draft.image_urls.map((url, i) => (
                        <div key={url + i} className="relative w-16 h-16 rounded-md bg-white border border-[#E8E5E0] overflow-hidden group">
                          <Image src={url} alt="" fill sizes="64px" unoptimized className="object-contain" />
                          <button
                            type="button"
                            onClick={() => setDraft((d) => ({ ...d, image_urls: d.image_urls.filter((_, j) => j !== i) }))}
                            className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 flex items-center justify-center text-white text-xs transition-opacity"
                          >
                            {t("ลบ", "Remove", "删除")}
                          </button>
                        </div>
                      ))}
                      {draft.image_urls.length < 2 && (
                        <label className="w-16 h-16 rounded-md border border-dashed border-[#E8E5E0] flex items-center justify-center cursor-pointer bg-white hover:bg-[#F0EDE6] text-[#9CA3AF]">
                          <Plus size={16} />
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              if (f) uploadFor((url) => setDraft((d) => ({ ...d, image_urls: [...d.image_urls, url] })), f);
                              e.target.value = "";
                            }}
                          />
                        </label>
                      )}
                    </div>
                  </div>
                </div>
                <div className="flex-1 grid grid-cols-2 gap-3 content-start">
                  <div>
                    <Label className="text-xs">{t("รหัสสินค้า", "Product code", "产品编号")}</Label>
                    <Input className="mt-1 font-mono" value={draft.code} onChange={(e) => setDraft({ ...draft, code: e.target.value })} />
                  </div>
                  <div>
                    <Label className="text-xs">{t("หมวดหมู่", "Category", "分类")}</Label>
                    <Select value={draft.category} onValueChange={(v) => setDraft({ ...draft, category: v ?? draft.category })}>
                      <SelectTrigger className="mt-1 w-full">
                        <SelectValue>{(v: string) => catLabel(v)}</SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        {CATEGORIES.map((c) => (
                          <SelectItem key={c.key} value={c.key}>{t(c.th, c.en, c.zh)}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="col-span-2">
                    <Label className="text-xs">{t("ชื่อ / รายละเอียด / จุดเด่น", "Name / description / highlights", "名称 / 描述 / 卖点")}</Label>
                    <Textarea className="mt-1" rows={2} value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} />
                  </div>
                  <div>
                    <Label className="text-xs">{t("สี", "Color", "颜色")}</Label>
                    <Input className="mt-1" value={draft.color} onChange={(e) => setDraft({ ...draft, color: e.target.value })} />
                  </div>
                  <div>
                    <Label className="text-xs">{t("วัสดุ", "Material", "材质")}</Label>
                    <Input className="mt-1" value={draft.material} onChange={(e) => setDraft({ ...draft, material: e.target.value })} />
                  </div>
                  <div>
                    <Label className="text-xs">{t("จำนวนกล่องต่อ 1 ชิ้น", "Boxes per item", "每件箱数")}</Label>
                    <Input type="number" min={1} className="mt-1" value={draft.boxes_per_item} onChange={(e) => setDraft({ ...draft, boxes_per_item: Math.max(1, Number(e.target.value) || 1) })} />
                  </div>
                  <div className="flex items-end gap-2">
                    <Button onClick={saveProduct} disabled={savingProduct}>
                      {savingProduct ? t("กำลังบันทึก...", "Saving...", "保存中...") : t("บันทึกข้อมูลสินค้า", "Save product info", "保存产品信息")}
                    </Button>
                    <Button variant="outline" onClick={() => setProductArchived(detail.id, true)}>
                      <Archive size={14} className="mr-1.5" /> {t("เก็บเข้าคลัง", "Archive", "归档")}
                    </Button>
                  </div>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <p className="text-sm font-semibold text-[#1A1A1A]">{t("ขนาด / ราคา / สต็อก (บันทึกอัตโนมัติ)", "Sizes / price / stock (auto-saved)", "规格 / 价格 / 库存（自动保存）")}</p>
                  <Button size="sm" variant="outline" onClick={() => addVariant(detail.id)}>
                    <Plus size={13} className="mr-1" /> {t("เพิ่มขนาด", "Add size", "添加规格")}
                  </Button>
                </div>
                {detail.shared_stock && (
                  <div className="mb-2 text-xs text-blue-700 bg-blue-50 rounded-lg px-3 py-2 flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 text-blue-600/80">
                      <Database size={11} />
                      {t(
                        `สต็อกร่วม — ตัวเลขแต่ละไซซ์ล็อกไว้ ปรับได้จากปุ่มนี้เท่านั้น (เทียบเท่า ${sharedReferenceLabel(detail)})`,
                        `Shared stock — each size's number is locked, adjust from these buttons only (in ${sharedReferenceLabel(detail)} equivalent)`,
                        `共享库存 — 各规格数字已锁定，仅能从此处按钮调整（按${sharedReferenceLabel(detail)}换算）`
                      )}
                    </span>
                    <button type="button" onClick={() => openAdjustModal(detail, null, "IN")} className="px-2 py-1 rounded bg-[#1A1A1A] text-white hover:bg-[#C8102E] font-medium">
                      {t("ปรับยอด / จอง", "Adjust / reserve", "调整/预订")}
                    </button>
                    {sharedSetsReserved(detail) > 0 && (
                      <button type="button" onClick={() => openReservations(detail)} className="inline-flex items-center gap-1 px-2 py-1 rounded bg-blue-50 text-blue-700 hover:bg-blue-100 font-medium">
                        <ClipboardList size={11} /> {t("รายการจอง", "Reservations", "预订明细")}
                      </button>
                    )}
                  </div>
                )}
                <div className="overflow-x-auto border border-[#E8E5E0] rounded-lg">
                  <Table>
                    <TableHeader>
                      <TableRow className="bg-[#FAF7F2]">
                        <TableHead className="text-xs">{t("รหัส", "Code", "编号")}</TableHead>
                        <TableHead className="text-xs">{t("รูป (เฉพาะขนาดนี้)", "Photo (this size)", "图片（仅此规格）")}</TableHead>
                        <TableHead className="text-xs">{t("ขนาด (มม.)", "Size (mm)", "尺寸")}</TableHead>
                        <TableHead className="text-xs">{t("ราคา ฿", "Price ฿", "价格")}</TableHead>
                        <TableHead className="text-xs">{t("หมายเหตุ", "Note", "备注")}</TableHead>
                        <TableHead className="text-xs">{t("พร้อมขาย", "Available", "可售")}</TableHead>
                        <TableHead className="text-xs">{t("จอง/รอส่ง", "Reserved", "已预订")}</TableHead>
                        <TableHead className="text-xs">{t("ตำหนิ/เคลม", "Defective", "瑕疵")}</TableHead>
                        <TableHead className="text-xs">{t("จุดสั่งซื้อ", "Reorder pt.", "补货点")}</TableHead>
                        <TableHead className="text-xs">{t("ตำแหน่ง", "Location", "库位")}</TableHead>
                        <TableHead className="text-xs">ETA</TableHead>
                        <TableHead className="text-xs">{t("ล็อต/ตู้", "Batch", "批次")}</TableHead>
                        <TableHead className="text-xs">{t("หมายเหตุสต็อก / ลูกค้าที่ล็อก", "Stock note / locked for", "库存备注/锁单客户")}</TableHead>
                        {showCost && <TableHead className="text-xs text-[#C8102E]">{t("ต้นทุน", "Landed cost", "到岸成本")}</TableHead>}
                        <TableHead className="text-xs" />
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {activeVariants(detail).map((v) => (
                        <TableRow key={v.id}>
                          <TableCell><Input className="h-8 w-28 text-xs font-mono" value={v.code} onChange={(e) => editVariant(detail.id, v.id, { code: e.target.value })} /></TableCell>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              {(v.image_urls ?? []).map((url, i) => (
                                <div key={url + i} className="relative w-9 h-9 shrink-0">
                                  <div
                                    onClick={() => setLightboxUrl(url)}
                                    className="relative w-9 h-9 rounded border border-[#E8E5E0] overflow-hidden cursor-pointer"
                                  >
                                    <Image src={url} alt="" fill sizes="36px" unoptimized className="object-contain" />
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => removeVariantPhoto(detail, v, url)}
                                    className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-red-600 text-white text-[9px] leading-none flex items-center justify-center shadow hover:bg-red-700"
                                  >
                                    ✕
                                  </button>
                                </div>
                              ))}
                              {(v.image_urls ?? []).length < 3 && (
                                <label
                                  title={t("ใช้เมื่อขนาดนี้หน้าตาต่างจากรูปหลักของรุ่น", "Use when this size looks different from the model's main photo", "当此规格与主图不同时使用")}
                                  className="w-9 h-9 rounded border-2 border-dashed border-[#C8102E]/40 flex items-center justify-center cursor-pointer bg-white hover:bg-[#F0EDE6] hover:border-[#C8102E] text-[#C8102E] shrink-0"
                                >
                                  <Plus size={16} strokeWidth={2.5} />
                                  <input
                                    type="file"
                                    accept="image/*"
                                    className="hidden"
                                    onChange={(e) => {
                                      const f = e.target.files?.[0];
                                      if (f) addVariantPhoto(detail, v, f);
                                      e.target.value = "";
                                    }}
                                  />
                                </label>
                              )}
                            </div>
                          </TableCell>
                          <TableCell>
                            <Input className="h-8 w-36 text-xs font-mono" value={v.is_round || v.width_mm == null ? v.size_text : `${v.width_mm}*${v.depth_mm ?? ""}${v.height_mm != null ? "*" + v.height_mm : ""}`} onChange={(e) => editSize(detail.id, v.id, e.target.value)} />
                            {v.flag && <p className="text-[10px] text-amber-700 max-w-[10rem] mt-0.5">{v.flag}</p>}
                            {detail.shared_stock && v.is_shared_reference && (
                              <p className="inline-flex items-center gap-0.5 mt-0.5 text-[9px] font-semibold px-1.5 py-0.5 rounded-full bg-blue-100 text-blue-700">
                                <Database size={9} /> {t("ตัวนับหลัก", "Main counter", "主计数行")}
                              </p>
                            )}
                            {detail.shared_stock && !v.is_shared_reference && (
                              <p className="text-[9px] text-blue-600/70 mt-0.5">
                                → {t(`นับที่แถว "${sharedReferenceLabel(detail)}"`, `see the "${sharedReferenceLabel(detail)}" row`, `数量见"${sharedReferenceLabel(detail)}"行`)}
                              </p>
                            )}
                          </TableCell>
                          <TableCell><Input type="number" min={0} className="h-8 w-24 text-xs" value={v.price ?? ""} onChange={(e) => editVariant(detail.id, v.id, { price: e.target.value === "" ? null : num(e.target.value) })} /></TableCell>
                          <TableCell><Input className="h-8 w-28 text-xs" value={v.note} onChange={(e) => editVariant(detail.id, v.id, { note: e.target.value })} /></TableCell>
                          {(["available", "reserved", "defective", "reorder_point"] as const).map((f) => {
                            const isMovementField = f === "available" || f === "reserved" || f === "defective";
                            if (!isMovementField) {
                              return (
                                <TableCell key={f}>
                                  <Input
                                    type="number"
                                    step="any"
                                    className="h-8 w-20 text-xs"
                                    value={v[f] || ""}
                                    placeholder="0"
                                    onChange={(e) => editVariant(detail.id, v.id, { [f]: num(e.target.value) })}
                                  />
                                </TableCell>
                              );
                            }
                            const isReferenceRow = detail.shared_stock && v.is_shared_reference;
                            const hideForSharedStock = detail.shared_stock && !v.is_shared_reference;
                            const sharedPreciseValue =
                              f === "available" ? sharedSetsAvailable(detail) : f === "reserved" ? sharedSetsReserved(detail) : sharedSetsDefective(detail);
                            return (
                              <TableCell key={f}>
                                <Input
                                  type="number"
                                  step="any"
                                  disabled
                                  readOnly
                                  title={t("แก้ตรงนี้ไม่ได้ — ใช้ปุ่มด้านล่างเพื่อปรับยอด จะได้เก็บประวัติการแก้ไขไว้ทุกครั้ง", "Can't type over this — use the button below so every change is logged", "此处无法直接编辑 — 请使用下方按钮调整，以保留每次修改记录")}
                                  className="h-8 w-20 text-xs bg-[#F5F3EF] cursor-not-allowed"
                                  value={hideForSharedStock ? "" : isReferenceRow ? sharedPreciseValue : v[f] || ""}
                                  placeholder={hideForSharedStock ? "–" : "0"}
                                />
                                {!detail.shared_stock && (
                                  <div className="flex gap-1 mt-1 flex-wrap">
                                    {f === "available" && (
                                      <button type="button" onClick={() => openAdjustModal(detail, v, "IN")} title={t("รับเข้า / จอง / ตัดส่งออก / ตำหนิ / ตรวจนับ", "Receive / reserve / ship / defect / stocktake", "入库/预订/出库/次品/盘点")} className="text-[9px] px-1.5 py-0.5 rounded bg-[#1A1A1A] text-white hover:bg-[#C8102E]">
                                        {t("ปรับยอด / จอง", "Adjust / reserve", "调整/预订")}
                                      </button>
                                    )}
                                    {f === "reserved" && v.reserved > 0 && (
                                      <button type="button" onClick={() => openReservations(detail)} title={t("ดูว่าจองให้ใครไว้บ้าง", "See who it's reserved for", "查看预订明细")} className="inline-flex items-center gap-0.5 text-[9px] px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 hover:bg-blue-100">
                                        <ClipboardList size={9} /> {t("รายการจอง", "Reservations", "预订明细")}
                                      </button>
                                    )}
                                  </div>
                                )}
                              </TableCell>
                            );
                          })}
                          <TableCell><Input className="h-8 w-28 text-xs" value={v.location} onChange={(e) => editVariant(detail.id, v.id, { location: e.target.value })} /></TableCell>
                          <TableCell><Input type="date" className="h-8 w-36 text-xs" value={v.eta ?? ""} onChange={(e) => editVariant(detail.id, v.id, { eta: e.target.value || null })} /></TableCell>
                          <TableCell><Input className="h-8 w-28 text-xs" value={v.batch_no} onChange={(e) => editVariant(detail.id, v.id, { batch_no: e.target.value })} /></TableCell>
                          <TableCell><Input className="h-8 w-56 text-xs" value={v.stock_note} onChange={(e) => editVariant(detail.id, v.id, { stock_note: e.target.value })} /></TableCell>
                          {showCost && (
                            <TableCell>
                              <Input type="number" min={0} className="h-8 w-24 text-xs" value={v.landed_cost ?? ""} onChange={(e) => editVariant(detail.id, v.id, { landed_cost: e.target.value === "" ? null : num(e.target.value) })} />
                            </TableCell>
                          )}
                          <TableCell>
                            <Button size="icon-sm" variant="ghost" onClick={() => archiveVariant(detail.id, v.id)} aria-label={t("เก็บเข้าคลัง", "Archive", "归档")}>
                              <Trash2 size={13} className="text-red-500" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                      {activeVariants(detail).length === 0 && (
                        <TableRow>
                          <TableCell colSpan={15} className="text-center text-xs text-[#9CA3AF] py-6">{t("ยังไม่มีขนาด กด \"เพิ่มขนาด\"", "No sizes yet — click Add size", "暂无规格，点击添加规格")}</TableCell>
                        </TableRow>
                      )}โ
                    </TableBody>
                  </Table>
                </div>
              </div>

              <div>
                <p className="text-sm font-semibold text-[#1A1A1A] mb-2 flex items-center gap-1.5">
                  <History size={14} /> {t("ประวัติการแก้ไขสต็อก", "Stock edit history", "库存修改记录")}
                </p>
                {movements.length === 0 ? (
                  <p className="text-xs text-[#9CA3AF]">{t("ยังไม่มีประวัติ", "No history yet", "暂无记录")}</p>
                ) : (
                  <div className="max-h-56 overflow-y-auto border border-[#E8E5E0] rounded-lg divide-y divide-[#F0EDE6]">
                    {movements.map((m) => {
                      const v = detail.stock_variants.find((x) => x.id === m.variant_id);
                      const fieldLabel: Record<string, string> = {
                        available: t("พร้อมขาย", "Available", "可售"),
                        reserved: t("จอง/รอส่ง", "Reserved", "已预订"),
                        defective: t("ตำหนิ/เคลม", "Defective", "瑕疵"),
                      };
                      const diff = (m.new_value ?? 0) - (m.old_value ?? 0);
                      return (
                        <div key={m.id} className="px-3 py-2 text-sm">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-[#1A1A1A] font-medium truncate">{v ? `${v.code} ${sizeLabel(v)}` : "-"}</span>
                            <span className={`font-semibold shrink-0 ${diff > 0 ? "text-emerald-600" : diff < 0 ? "text-red-500" : "text-[#6B6B6B]"}`}>
                              {fmt(m.old_value ?? 0)} → {fmt(m.new_value ?? 0)}
                              <span className="ml-1 text-xs">({diff > 0 ? "+" : ""}{fmt(diff)})</span>
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5 mt-0.5 text-xs text-[#9CA3AF]">
                            <span className="px-1.5 py-0.5 rounded bg-[#F5F3EF] text-[#6B6B6B]">{fieldLabel[m.field] ?? m.field}</span>
                            <span>{new Date(m.created_at).toLocaleString("th-TH", { dateStyle: "short", timeStyle: "short" })}</span>
                            {m.actor && <span className="text-blue-600/70">· {t("โดย", "by", "由")} {m.actor}</span>}
                            {m.note && <span className="italic truncate">· {m.note}</span>}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setDetailId(null)}>{t("ปิด", "Close", "关闭")}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── itemized "who reserved what" list, released one entry at a time ── */}
      <Dialog open={!!reservationsForId} onOpenChange={(v) => !v && setReservationsForId(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {t("รายการจอง", "Reservations", "预订明细")}
              {reservationsProduct && <span className="font-mono text-sm text-[#6B6B6B] ml-1.5">{reservationsProduct.code}</span>}
            </DialogTitle>
          </DialogHeader>
          {reservationsLoading ? (
            <p className="text-sm text-[#9CA3AF] py-6 text-center">{t("กำลังโหลด...", "Loading...", "加载中...")}</p>
          ) : reservations.length === 0 ? (
            <p className="text-sm text-[#9CA3AF] py-6 text-center">
              {t(
                "ยังไม่มีรายการจองที่บันทึกไว้ (อาจเป็นยอดจองเก่าก่อนมีฟีเจอร์นี้ — ปิดหน้าต่างนี้แล้วกดปุ่ม \"ปรับยอด / จอง\" ของสินค้านี้แทน แล้วเลือกประเภท \"ปรับยอดจองตรวจนับ\")",
                'No itemized reservations logged yet (may be an older reservation from before this feature — close this and use this product\'s "Adjust / reserve" button instead, with the "Reserved correction" type)',
                '暂无已记录的预订明细（可能是此功能上线前的旧预订 — 请关闭此窗口，改用该产品的"调整/预订"按钮，选择"预订量修正"类型）'
              )}
            </p>
          ) : (
            <div className="divide-y divide-[#F0EDE6] -mx-1 max-h-[60vh] overflow-y-auto">
              {reservations.map((r) => {
                const v = reservationsProduct?.stock_variants.find((vv) => vv.id === r.variant_id);
                return (
                  <div key={r.id} className="flex items-center justify-between gap-3 px-1 py-2.5 text-sm">
                    <div className="min-w-0">
                      <p className="font-semibold text-[#1A1A1A]">
                        {fmt(r.qty)} {t("ตัว", "pcs", "件")}
                        {v && <span className="font-normal text-[#6B6B6B] ml-1">· {sizeLabel(v)}</span>}
                      </p>
                      <p className="text-xs text-[#6B6B6B] truncate">{r.note || t("(ไม่มีโน้ต)", "(no note)", "（无备注）")}</p>
                      <p className="text-[10px] text-[#9CA3AF]">
                        {new Date(r.created_at).toLocaleString("th-TH")}
                        {r.actor && <> · {t("โดย", "by", "由")} {r.actor}</>}
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => reservationsProduct && releaseReservation(reservationsProduct, r)}
                      className="shrink-0"
                    >
                      {t("ปล่อยคืน", "Release", "释放")}
                    </Button>
                  </div>
                );
              })}
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setReservationsForId(null)}>{t("ปิด", "Close", "关闭")}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── update from the latest stock workbook ── */}
      <Dialog open={syncOpen} onOpenChange={setSyncOpen}>
        <DialogContent className="max-w-3xl sm:max-w-3xl max-h-[92vh] flex flex-col">
          <DialogHeader>
            <DialogTitle>
              {t("อัปเดตสต็อกจากไฟล์ล่าสุด", "Update stock from the latest file", "从最新文件更新库存")}
              {syncPlan && <span className="ml-2 text-sm font-normal text-[#6B6B6B]">{syncPlan.label}</span>}
            </DialogTitle>
          </DialogHeader>
          <div className="flex-1 min-h-0 overflow-y-auto space-y-3 py-1">
            {syncLoading && (
              <p className="text-sm text-[#6B6B6B] py-8 text-center">
                <Loader2 className="inline animate-spin mr-2" size={16} /> {t("กำลังเทียบกับข้อมูลปัจจุบัน...", "Comparing with the current data...", "正在与当前数据对比...")}
              </p>
            )}
            {syncError && <p className="text-sm text-red-600">{syncError}</p>}
            {syncPlan && (
              <>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
                  {[
                    { label: t("แถวในไฟล์", "Rows in file", "文件行数"), value: syncPlan.plan.rows, tone: "" },
                    { label: t("ตัวเลขเปลี่ยน", "Will change", "将更新"), value: syncPlan.plan.updates.length, tone: "text-[#C8102E]" },
                    { label: t("เหมือนเดิม", "Unchanged", "无变化"), value: syncPlan.plan.unchanged, tone: "" },
                    { label: t("รายการใหม่", "New items", "新增"), value: syncPlan.plan.newVariants.length + syncPlan.plan.newProducts.length, tone: "" },
                  ].map((c) => (
                    <div key={c.label} className="bg-[#FAF7F2] rounded-lg py-2">
                      <p className="text-[10px] text-[#6B6B6B]">{c.label}</p>
                      <p className={`text-xl font-bold ${c.tone || "text-[#1A1A1A]"}`}>{c.value}</p>
                    </div>
                  ))}
                </div>

                {syncPlan.plan.updates.length > 0 && (
                  <div>
                    <p className="text-xs font-semibold text-[#1A1A1A] mb-1">{t("รายการที่จะเปลี่ยน", "Changes", "变更明细")}</p>
                    <div className="border border-[#E8E5E0] rounded-lg overflow-hidden">
                      <Table>
                        <TableHeader>
                          <TableRow className="bg-[#FAF7F2]">
                            <TableHead className="text-xs">{t("รหัส / ขนาด", "Code / size", "编号 / 尺寸")}</TableHead>
                            <TableHead className="text-xs text-right">{t("พร้อมขาย", "Available", "可售")}</TableHead>
                            <TableHead className="text-xs text-right">{t("จอง/รอส่ง", "Reserved", "已预订")}</TableHead>
                            <TableHead className="text-xs">{t("หมายเหตุ", "Note", "备注")}</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {syncPlan.plan.updates.map((u) => (
                            <TableRow key={u.variantId}>
                              <TableCell className="text-xs">
                                <p className="font-mono font-semibold">{u.code}</p>
                                <p className="text-[#9CA3AF] font-mono">{u.size || "-"}</p>
                              </TableCell>
                              <TableCell className="text-xs text-right whitespace-nowrap">
                                {u.before.available === u.after.available ? fmt(u.after.available) : (
                                  <><span className="text-[#9CA3AF]">{fmt(u.before.available)}</span> → <span className="font-semibold">{fmt(u.after.available)}</span></>
                                )}
                              </TableCell>
                              <TableCell className="text-xs text-right whitespace-nowrap">
                                {u.before.reserved === u.after.reserved ? fmt(u.after.reserved) : (
                                  <><span className="text-[#9CA3AF]">{fmt(u.before.reserved)}</span> → <span className="font-semibold">{fmt(u.after.reserved)}</span></>
                                )}
                              </TableCell>
                              <TableCell className="text-[11px] text-[#6B6B6B] max-w-[16rem] break-words">
                                {u.before.note !== u.after.note ? u.after.note || t("(ลบหมายเหตุ)", "(note removed)", "（备注已清除）") : ""}
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  </div>
                )}

                {(syncPlan.plan.newVariants.length > 0 || syncPlan.plan.newProducts.length > 0) && (
                  <div>
                    <p className="text-xs font-semibold text-[#1A1A1A] mb-1">{t("จะเพิ่มใหม่", "Will be added", "将新增")}</p>
                    <ul className="text-xs text-[#6B6B6B] space-y-0.5">
                      {syncPlan.plan.newVariants.map((v, i) => (
                        <li key={`v${i}`}>+ {v.productCode} — {v.size || "-"} ({t("ขนาดใหม่", "new size", "新规格")})</li>
                      ))}
                      {syncPlan.plan.newProducts.map((p) => (
                        <li key={p.code + p.category}>+ {p.code} — {catLabel(p.category)} ({p.variants.length})</li>
                      ))}
                    </ul>
                  </div>
                )}

                {syncPlan.plan.overLocked.length > 0 && (
                  <p className="text-xs text-amber-700 flex items-start gap-1">
                    <TriangleAlert size={13} className="mt-0.5 shrink-0" />
                    {t("ล็อกเกินของในโกดัง:", "Locked more than in stock:", "锁单超出库存：")} {syncPlan.plan.overLocked.join(", ")}
                  </p>
                )}
                {syncPlan.plan.skippedSharedStock.length > 0 && (
                  <p className="text-xs text-blue-700 flex items-start gap-1">
                    <TriangleAlert size={13} className="mt-0.5 shrink-0" />
                    {t(
                      "ข้ามไป (เป็นสต็อกร่วม ต้องปรับที่ระดับรุ่นเท่านั้น):",
                      "Skipped (shared stock — adjust at the model level only):",
                      "已跳过（共享库存，仅能在型号层级调整）："
                    )}{" "}
                    {syncPlan.plan.skippedSharedStock.join(", ")}
                  </p>
                )}
                <p className="text-[11px] text-[#9CA3AF]">
                  {t(
                    "ไฟล์เป็นตัวตั้ง: ตัวเลขพร้อมขาย/จอง/หมายเหตุในระบบจะถูกแทนที่ด้วยค่าจากไฟล์ (ตำแหน่ง ETA ล็อต ต้นทุนไม่ถูกแตะ) และการเปลี่ยนตัวเลขทุกรายการจะถูกบันทึกในประวัติ",
                    "The file wins: available / reserved / notes in the system are replaced by the values in the file (location, ETA, batch and cost are untouched), and every number change is logged in the history",
                    "以文件为准：系统中的可售/预订/备注将被文件数值替换（库位、ETA、批次、成本不变），每项数字变化都会记录在历史中"
                  )}
                </p>
              </>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSyncOpen(false)}>{t("ยกเลิก", "Cancel", "取消")}</Button>
            <Button
              onClick={applySync}
              disabled={
                syncApplying || !syncPlan || (syncPlan.plan.updates.length + syncPlan.plan.newVariants.length + syncPlan.plan.newProducts.length === 0)
              }
            >
              {syncApplying ? t("กำลังอัปเดต...", "Updating...", "更新中...") : t("ยืนยันอัปเดต", "Apply update", "确认更新")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── add product ── */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="max-w-2xl sm:max-w-2xl max-h-[92vh] flex flex-col">
          <DialogHeader>
            <DialogTitle>{t("เพิ่มสินค้าใหม่", "Add new product", "添加新产品")}</DialogTitle>
          </DialogHeader>
          <div className="flex-1 min-h-0 overflow-y-auto space-y-3 py-1">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs">{t("รหัสสินค้า", "Product code", "产品编号")}</Label>
                <Input className="mt-1 font-mono" value={newProd.code} onChange={(e) => setNewProd({ ...newProd, code: e.target.value })} />
              </div>
              <div>
                <Label className="text-xs">{t("หมวดหมู่", "Category", "分类")}</Label>
                <Select value={newProd.category} onValueChange={(v) => setNewProd({ ...newProd, category: v ?? newProd.category })}>
                  <SelectTrigger className="mt-1 w-full">
                    <SelectValue>{(v: string) => catLabel(v)}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {CATEGORIES.map((c) => (
                      <SelectItem key={c.key} value={c.key}>{t(c.th, c.en, c.zh)}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="col-span-2">
                <Label className="text-xs">{t("ชื่อ / รายละเอียด", "Name / description", "名称 / 描述")}</Label>
                <Textarea className="mt-1" rows={2} value={newProd.description} onChange={(e) => setNewProd({ ...newProd, description: e.target.value })} />
              </div>
              <div className="col-span-2 flex items-center gap-3">
                <div className="relative w-20 h-20 rounded-lg bg-white overflow-hidden border border-[#E8E5E0] shrink-0">
                  {newProd.image_url && <Image src={newProd.image_url} alt="" fill sizes="80px" unoptimized className="object-contain" />}
                  {uploading && (
                    <div className="absolute inset-0 bg-white/80 flex items-center justify-center">
                      <Loader2 size={16} className="animate-spin text-[#C8102E]" />
                    </div>
                  )}
                </div>
                <label className="flex items-center gap-1.5 text-xs font-medium border rounded-md px-3 py-1.5 cursor-pointer bg-white hover:bg-[#F0EDE6]">
                  <Upload size={13} /> {t("อัปโหลดรูป", "Upload photo", "上传图片")}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) uploadFor((url) => setNewProd((d) => ({ ...d, image_url: url })), f);
                      e.target.value = "";
                    }}
                  />
                </label>
              </div>
            </div>

            <div>
              <p className="text-xs font-semibold text-[#1A1A1A] mb-1.5">{t("ขนาด / ราคา (ไม่ใส่ราคา = สั่งทำ)", "Sizes / prices (no price = custom order)", "规格 / 价格（无价格 = 定制）")}</p>
              <div className="space-y-2">
                {newSizes.map((s, i) => (
                  <div key={i} className="flex gap-2">
                    <Input className="h-8 text-xs font-mono flex-1" placeholder={t("ขนาด เช่น 1800*600*750", "Size e.g. 1800*600*750", "尺寸 如 1800*600*750")} value={s.size_text} onChange={(e) => setNewSizes((l) => l.map((x, j) => (j === i ? { ...x, size_text: e.target.value } : x)))} />
                    <Input type="number" min={0} className="h-8 text-xs w-28" placeholder={t("ราคา ฿", "Price ฿", "价格")} value={s.price} onChange={(e) => setNewSizes((l) => l.map((x, j) => (j === i ? { ...x, price: e.target.value } : x)))} />
                    <Input className="h-8 text-xs w-36" placeholder={t("หมายเหตุ", "Note", "备注")} value={s.note} onChange={(e) => setNewSizes((l) => l.map((x, j) => (j === i ? { ...x, note: e.target.value } : x)))} />
                    <Button size="icon-sm" variant="ghost" disabled={newSizes.length === 1} onClick={() => setNewSizes((l) => l.filter((_, j) => j !== i))}>
                      <Trash2 size={13} className="text-red-500" />
                    </Button>
                  </div>
                ))}
              </div>
              <Button size="sm" variant="outline" className="mt-2" onClick={() => setNewSizes((l) => [...l, { size_text: "", price: "", note: "" }])}>
                <Plus size={13} className="mr-1" /> {t("เพิ่มขนาด", "Add size", "添加规格")}
              </Button>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddOpen(false)}>{t("ยกเลิก", "Cancel", "取消")}</Button>
            <Button onClick={createProduct} disabled={creating}>
              {creating ? t("กำลังบันทึก...", "Saving...", "保存中...") : t("เพิ่มสินค้า", "Add product", "添加产品")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!lightboxUrl} onOpenChange={(o) => !o && setLightboxUrl(null)}>
        <DialogContent className="max-w-2xl p-2">
          {lightboxUrl && (
            <div className="relative w-full aspect-square">
              <Image src={lightboxUrl} alt="" fill sizes="672px" unoptimized className="object-contain" />
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* ── Single modal for every stock movement, shared-stock included ── */}
      <Dialog open={!!adjustTarget} onOpenChange={(o) => !o && closeAdjustModal()}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{t("ปรับยอด / จองสินค้า", "Adjust / Reserve Stock", "调整/预订库存")}</DialogTitle>
          </DialogHeader>
          {adjustTarget && (() => {
            const { product: p, variant: v } = adjustTarget;
            const shared = p.shared_stock;
            const snapAvailable = shared ? sharedSetsAvailable(p) : v?.available ?? 0;
            const snapReserved = shared ? sharedSetsReserved(p) : v?.reserved ?? 0;
            const snapDefective = shared ? sharedSetsDefective(p) : v?.defective ?? 0;
            const unitHint = shared ? ` (${t("เทียบเท่า", "≈", "按")} ${sharedReferenceLabel(p)})` : "";
            return (
            <div className="space-y-4">
              <p className="text-xs text-[#6B6B6B] font-mono -mt-2">
                {p.code} •{" "}
                {shared
                  ? t("สต็อกร่วมทุกไซส์", "shared pool, all sizes", "共享库存池，全尺寸")
                  : (v ? sizeLabel(v) : "") || t("ไม่ระบุขนาด", "no size", "无规格")}
              </p>

              <div className="grid grid-cols-3 gap-2 bg-[#F5F3EF] rounded-xl p-3 border border-[#E8E5E0] text-center text-xs">
                <div>
                  <div className="text-[#9CA3AF]">{t("พร้อมขาย", "Available", "可售")}</div>
                  <div className="text-lg font-bold text-[#1A1A1A]">{fmt(snapAvailable)}</div>
                </div>
                <div className="border-x border-[#E8E5E0]">
                  <div className="text-[#9CA3AF]">{t("จอง/รอส่ง", "Reserved", "已预订")}</div>
                  <div className="text-lg font-bold text-amber-600">{fmt(snapReserved)}</div>
                </div>
                <div>
                  <div className="text-[#9CA3AF]">{t("ตำหนิ/เคลม", "Defective", "瑕疵")}</div>
                  <div className="text-lg font-bold text-red-600">{fmt(snapDefective)}</div>
                </div>
              </div>

              <div>
                <Label className="text-xs font-semibold text-[#1A1A1A] mb-1.5 block">{t("เลือกประเภทรายการ", "Action type", "选择操作类型")}</Label>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      ["IN", t("+ รับเข้าสต็อก", "+ Receive stock", "+ 入库"), "border-emerald-500 bg-emerald-50 text-emerald-700"],
                      ["RESERVE", t("จองสินค้า / รอส่ง", "Reserve for customer", "客户预订"), "border-amber-500 bg-amber-50 text-amber-700"],
                      ["OUT", t("ตัดส่งออก (ขาย)", "Ship out (sale)", "出库（销售）"), "border-sky-500 bg-sky-50 text-sky-700"],
                      ["DEFECT", t("ย้ายไปตำหนิ / เคลม", "Move to defective", "移至瑕疵"), "border-rose-500 bg-rose-50 text-rose-700"],
                    ] as const
                  ).map(([val, label, activeClass]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => switchAdjustType(val)}
                      className={`px-3 py-2.5 rounded-xl border text-xs font-medium text-center transition ${
                        adjustType === val ? activeClass : "border-[#E8E5E0] text-[#6B6B6B] hover:bg-[#F5F3EF]"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => switchAdjustType("ADJUST")}
                    className={`col-span-2 px-3 py-2.5 rounded-xl border text-xs font-medium text-center transition ${
                      adjustType === "ADJUST" ? "border-[#1A1A1A] bg-[#1A1A1A] text-white" : "border-[#E8E5E0] text-[#6B6B6B] hover:bg-[#F5F3EF]"
                    }`}
                  >
                    {t("ปรับยอดตรวจนับ (ระบุยอดพร้อมขายใหม่)", "Stocktake correction (set exact available)", "盘点修正（设定可售实际数量）")}
                  </button>
                  <button
                    type="button"
                    onClick={() => switchAdjustType("ADJUST_RESERVED")}
                    className={`col-span-2 px-3 py-2.5 rounded-xl border text-xs font-medium text-center transition ${
                      adjustType === "ADJUST_RESERVED" ? "border-amber-600 bg-amber-600 text-white" : "border-[#E8E5E0] text-[#6B6B6B] hover:bg-[#F5F3EF]"
                    }`}
                  >
                    {t("ปรับยอดจองตรวจนับ (ระบุยอดจองใหม่)", "Reserved correction (set exact reserved)", "预订量修正（设定实际预订数）")}
                  </button>
                </div>
              </div>

              <div>
                <Label className="text-xs font-semibold text-[#1A1A1A] mb-1.5 block">
                  {adjustType === "IN" && t("จำนวนที่รับเข้า (ชิ้น)", "Qty received (pcs)", "入库数量（件）")}
                  {adjustType === "RESERVE" && t("จำนวนที่จอง (ชิ้น)", "Qty reserved (pcs)", "预订数量（件）")}
                  {adjustType === "OUT" && t("จำนวนที่ตัดส่งออก (ชิ้น)", "Qty shipped out (pcs)", "出库数量（件）")}
                  {adjustType === "DEFECT" && t("จำนวนที่มีตำหนิ (ชิ้น)", "Qty defective (pcs)", "瑕疵数量（件）")}
                  {adjustType === "ADJUST" && t("ยอดพร้อมขายที่ถูกต้อง (ชิ้น)", "Correct available qty (pcs)", "正确的可售数量（件）")}
                  {adjustType === "ADJUST_RESERVED" && t("ยอดจองที่ถูกต้อง (ชิ้น)", "Correct reserved qty (pcs)", "正确的预订数量（件）")}
                  {unitHint}
                </Label>
                <Input
                  type="number"
                  min={adjustType === "ADJUST" || adjustType === "ADJUST_RESERVED" ? 0 : 1}
                  value={adjustQty}
                  onChange={(e) => setAdjustQty(e.target.value)}
                  className="font-bold"
                />
                <p className="text-[11px] text-[#9CA3AF] mt-1">
                  {adjustType === "IN" && t('ระบบจะบวกเพิ่มเข้าช่อง "พร้อมขาย" อัตโนมัติ', 'Adds straight to "available"', '自动加入"可售"')}
                  {adjustType === "RESERVE" && t('ระบบจะย้ายจาก "พร้อมขาย" ไปยัง "จอง"', 'Moves from "available" to "reserved"', '从"可售"移至"已预订"')}
                  {adjustType === "OUT" &&
                    t(
                      'ระบบจะหักออกจาก "พร้อมขาย" ทันที (ไม่ผ่านรายงานการส่งออกรายวัน — ถ้าต้องผูกกับใบเสนอราคา/PO ให้ไปที่หน้า "การส่งออกรายวัน" แทน)',
                      'Deducts "available" right away (does not go through the Daily Export report — use that page instead if this needs to tie to a quotation/PO)',
                      '立即从"可售"扣除（不计入每日出库报表 — 若需关联报价单/PO请改用"每日出库"页面）'
                    )}
                  {adjustType === "DEFECT" && t('ระบบจะย้ายจาก "พร้อมขาย" ไปยัง "ตำหนิ/เคลม"', 'Moves from "available" to "defective"', '从"可售"移至"瑕疵"')}
                  {adjustType === "ADJUST" && t("ระบุจำนวนคงเหลือจริงจากการตรวจนับ (ใส่ 0 ได้)", "Enter the real counted qty (0 is fine)", "输入实际盘点数量（可为0）")}
                  {adjustType === "ADJUST_RESERVED" &&
                    t(
                      'ใช้แก้ยอดจองเก่าที่ไม่มีประวัติละเอียดในปุ่ม "รายการจอง" (ใส่ 0 ได้) — ไม่กระทบ "พร้อมขาย" เลย ถ้าต้องการคืนของเข้าขายด้วย ให้กด "+ รับเข้าสต็อก" เพิ่มแยกต่างหาก',
                      'For legacy reserved counts with no itemized history under "Reservations" (0 is fine) — never touches "available". If the stock should also go back on sale, add it separately via "+ Receive stock"',
                      '用于修正"预订明细"中没有记录的旧预订数量（可为0）— 完全不影响"可售"。如需同时将库存放回可售，请另外使用"+入库"'
                    )}
                </p>
              </div>

              <div>
                <Label className="text-xs font-semibold text-[#1A1A1A] mb-1.5 block">
                  {t("หมายเหตุ / เลขที่เอกสารอ้างอิง", "Note / reference no.", "备注/单号")} <span className="text-red-500">*</span>
                </Label>
                <Input
                  value={adjustNote}
                  onChange={(e) => setAdjustNote(e.target.value)}
                  placeholder={t(
                    "เช่น รับตู้คอนเทนเนอร์ พ.ย., จองให้ บจก.กรีน #PO...",
                    "e.g. Nov container arrival, reserved for Green Co. #PO...",
                    "如：11月集装箱到货、为Green公司预订 #PO..."
                  )}
                />
              </div>

              {adjustError && <div className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-xl px-3 py-2">{adjustError}</div>}
            </div>
            );
          })()}
          <DialogFooter>
            <Button variant="outline" onClick={closeAdjustModal}>{t("ยกเลิก", "Cancel", "取消")}</Button>
            <Button onClick={submitAdjust} disabled={adjustSaving}>
              {adjustSaving ? t("กำลังบันทึก...", "Saving...", "保存中...") : t("บันทึกและอัปเดตสต็อก", "Save & update stock", "保存并更新库存")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Stock Card: quick per-variant history, slide-over from the right ── */}
      <Dialog open={!!stockCardTarget} onOpenChange={(o) => !o && setStockCardTarget(null)}>
        <DialogContent
          showCloseButton
          className="top-0 right-0 left-auto bottom-0 translate-x-0 translate-y-0 h-screen max-h-screen w-full sm:max-w-md rounded-none grid-rows-[auto_auto_1fr_auto] gap-0 p-0"
        >
          <DialogHeader className="px-5 py-4 border-b border-[#E8E5E0] bg-[#FAF7F2]">
            <div className="flex items-center gap-2 pr-8">
              <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-[#1A1A1A] text-white shrink-0">Stock Card</span>
              <DialogTitle className="text-sm font-bold text-[#1A1A1A] truncate">{stockCardTarget?.product.code}</DialogTitle>
            </div>
            <p className="text-xs text-[#6B6B6B]">{stockCardTarget ? sizeLabel(stockCardTarget.variant) : ""}</p>
          </DialogHeader>

          <div className="px-5 py-3 border-b border-[#F0EDE6] flex items-center justify-between text-xs">
            <span className="text-[#6B6B6B] font-medium">{t("ยอดคงเหลือปัจจุบัน", "Current balance", "当前余额")}</span>
            <div className="flex items-center gap-3 font-semibold">
              <span className="text-emerald-700">{t("พร้อมขาย", "Avail.", "可售")}: {fmt(stockCardTarget?.variant.available ?? 0)}</span>
              <span className="text-amber-600">{t("จอง", "Rsv.", "预订")}: {fmt(stockCardTarget?.variant.reserved ?? 0)}</span>
              <span className="text-red-600">{t("ตำหนิ", "Def.", "瑕疵")}: {fmt(stockCardTarget?.variant.defective ?? 0)}</span>
            </div>
          </div>

          <div className="overflow-y-auto p-5 space-y-3">
            {cardMovementsLoading ? (
              <p className="text-xs text-[#9CA3AF] text-center py-8">{t("กำลังโหลด...", "Loading...", "加载中...")}</p>
            ) : cardMovements.length === 0 ? (
              <p className="text-xs text-[#9CA3AF] text-center py-8">{t("ยังไม่มีประวัติเคลื่อนไหวสำหรับไซส์นี้", "No history yet for this size", "该规格暂无记录")}</p>
            ) : (
              cardMovements.map((m) => {
                const diff = (m.new_value ?? 0) - (m.old_value ?? 0);
                const fieldLabel: Record<string, string> = {
                  available: t("พร้อมขาย", "Available", "可售"),
                  reserved: t("จอง/รอส่ง", "Reserved", "已预订"),
                  defective: t("ตำหนิ/เคลม", "Defective", "瑕疵"),
                };
                return (
                  <div key={m.id} className="bg-[#FAF7F2] border border-[#F0EDE6] rounded-xl p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#1A1A1A]">{fieldLabel[m.field] ?? m.field}</span>
                      <span className={`text-xs font-bold shrink-0 ${diff > 0 ? "text-emerald-600" : diff < 0 ? "text-red-500" : "text-[#6B6B6B]"}`}>
                        {fmt(m.old_value ?? 0)} → {fmt(m.new_value ?? 0)}
                      </span>
                    </div>
                    {m.note && <p className="text-xs text-[#6B6B6B] mt-1">{m.note}</p>}
                    <div className="flex items-center justify-between text-[10px] text-[#9CA3AF] mt-2 pt-2 border-t border-[#E8E5E0]">
                      <span>{m.actor && `${t("โดย", "by", "由")} ${m.actor} • `}{new Date(m.created_at).toLocaleString("th-TH", { dateStyle: "short", timeStyle: "short" })}</span>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <div className="px-5 py-3 border-t border-[#E8E5E0] bg-[#FAF7F2] flex items-center justify-between gap-2">
            <span className="text-[10px] text-[#9CA3AF]">{t("บันทึกอัตโนมัติทุกครั้งที่ปรับยอด", "Logged automatically on every change", "每次调整自动记录")}</span>
            <Button
              size="sm"
              onClick={() => {
                const target = stockCardTarget;
                setStockCardTarget(null);
                if (target) openAdjustModal(target.product, target.variant, "IN");
              }}
            >
              {t("+ ปรับยอด / จอง", "+ Adjust / reserve", "+ 调整/预订")}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
