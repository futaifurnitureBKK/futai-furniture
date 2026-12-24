"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ShoppingCart,
  MapPin,
  Share2,
  User,
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  X,
  Minus,
  Plus,
  LayoutGrid,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { ProductCard } from "@/components/storefront/ProductCard";
import { QuoteModal } from "@/components/storefront/QuoteModal";
import { FadeIn } from "@/components/animations/FadeIn";
import { StaggerChildren, StaggerItem } from "@/components/animations/StaggerChildren";
import { useCart } from "@/store/cart";
import { useLanguage } from "@/store/language";
import { toast } from "sonner";
import type { Category, Product } from "@/types";
import type { ProductPageContent } from "@/lib/products";
import { SizeBlueprint, parseSizeDims, mmToFeetInches } from "@/components/storefront/SizeBlueprint";
import { ConceptCrossBlueprint } from "@/components/storefront/ConceptCrossBlueprint";

function GalleryThumb({
  src,
  active,
  onClick,
}: {
  src: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`relative w-20 h-20 rounded-lg overflow-hidden shrink-0 border-2 transition-colors ${
        active ? "border-[#C8102E]" : "border-transparent"
      }`}
    >
      <Image src={src} alt="" fill sizes="80px" className="object-cover" />
    </button>
  );
}

function InfoAccordionItem({
  title,
  defaultOpen = false,
  children,
}: {
  title: string;
  defaultOpen?: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border-b border-[#E8E5E0] last:border-b-0">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="w-full flex items-center justify-between gap-4 py-5 text-left font-bold text-[#1A1A1A]"
      >
        {title}
        <Plus size={16} className={`shrink-0 transition-transform duration-200 ${open ? "rotate-45" : ""}`} />
      </button>
      {open && <div className="pb-5 text-sm text-[#6B6B6B] leading-relaxed">{children}</div>}
    </div>
  );
}

export function ProductPageClient({
  product,
  related,
  family,
  category,
  pageContent,
}: {
  product: Product;
  related: Product[];
  family: Product[];
  category?: Category | null;
  pageContent: ProductPageContent;
}) {
  const { t, lang } = useLanguage();
  const { addItem } = useCart();
  const [quoteOpen, setQuoteOpen] = useState(false);
  const [activeImg, setActiveImg] = useState(0);
  const [activeVariant, setActiveVariant] = useState(-1); // -1 = no color picked yet
  const [activeSeat, setActiveSeat] = useState(-1); // -1 = no seat count picked yet
  const [activeOrientation, setActiveOrientation] = useState(0); // which orientation (e.g. left/right return) is shown
  const [activeSizeVariant, setActiveSizeVariant] = useState(0); // which photographed size variant is shown
  const [activeSize, setActiveSize] = useState(0); // which of several listed sizes is highlighted (no-photo fallback)
  // Switching between real family members (e.g. DP2820 -> DP1420) is a full
  // page navigation, which would otherwise always reset back to "photo" —
  // dropping the user out of the blueprint they were comparing sizes in.
  // The family-switcher links carry ?view=blueprint so the next page starts
  // in the same view instead.
  const searchParams = useSearchParams();
  const [galleryMode, setGalleryMode] = useState<"photo" | "blueprint">(
    searchParams.get("view") === "blueprint" ? "blueprint" : "photo"
  ); // swaps the main image for the size blueprint diagram
  // Shows the illustrative DP2820 x2 cross-cluster layout in place of the
  // real blueprint. Purely a visual idea — DP2820-X2 has no real SKU,
  // photo, or price, so this never touches the family switcher or the
  // real product's own blueprint/quote data.
  const [showConceptCross, setShowConceptCross] = useState(false);
  // The concept-preview card sits well below the gallery (it's part of the
  // product info column), so on mobile especially, tapping it would update
  // the blueprint above with no visible change in the viewport unless we
  // scroll it back into view ourselves.
  const galleryRef = useRef<HTMLDivElement>(null);
  const [qty, setQty] = useState(1);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [showStickyBar, setShowStickyBar] = useState(false);
  const ctaRef = useRef<HTMLDivElement>(null);
  const colorVariants = product.color_variants ?? [];
  // Order as configured in the admin (reorderable there), not auto-sorted —
  // lets the admin control the button order shown to customers.
  const seatVariants = product.seat_variants ?? [];
  // Non-color, non-seat photo variants (e.g. an L-shaped desk's left-return
  // vs. right-return photos) — same idea as color/seat, just a plain label.
  const orientationVariants = product.orientation_variants ?? [];
  // Photographed size/width options (e.g. a desk sold in several widths,
  // each with its own photo) — distinct from the plain-text size chips
  // below, which are a no-photo fallback for products without these.
  const sizeVariants = product.size_variants ?? [];

  // Dimensions string with no photographed size variants may still list
  // several widths, in any of three forms an admin might type: full
  // "-"-separated strings, shared-suffix shorthand like
  // "2000/2200/2600/3000xD1800xH750 mm", or several complete "WxDxH"
  // strings themselves joined with "/" (e.g. typed one-by-one with no
  // dedicated multi-size input available). All three expand to the same
  // flat list of full dimension strings, shared by the no-photo size chips
  // below and the size blueprint diagram in the accordion.
  const dimensionsTextBase =
    activeSeat >= 0 && seatVariants[activeSeat].size ? seatVariants[activeSeat].size : product.dimensions;
  const slashShorthandMatch = dimensionsTextBase.match(/^((?:[\d.]+\s*\/\s*)+[\d.]+)\s*(x.+)$/i);
  const slashOfFullSizes = dimensionsTextBase.split("/").map((s) => s.trim());
  const textSizes = slashShorthandMatch
    ? slashShorthandMatch[1].split("/").map((n) => `${n.trim()}${slashShorthandMatch[2]}`)
    : slashOfFullSizes.length > 1 && slashOfFullSizes.every((s) => /x/i.test(s))
      ? slashOfFullSizes
      : dimensionsTextBase
          .split("-")
          .map((s) => s.trim())
          .filter(Boolean);

  // Size blueprint diagram — shown whenever every size in the list (whether
  // photographed variants, several plain dimension strings, or just the
  // product's one fixed size) parses cleanly into width/depth/height, so a
  // partial/odd match never renders a broken diagram. A single clean size
  // still gets a diagram (just no size-to-size comparison) — most of the
  // catalog is one fixed size per product. Shares activeSize/activeSizeVariant
  // with the pickers above, so it always reflects whatever's selected.
  const blueprintSizeStrings = sizeVariants.length > 0 ? sizeVariants.map((v) => v.size) : textSizes;
  const blueprintSizeIndex = sizeVariants.length > 0 ? activeSizeVariant : activeSize;
  const blueprintParsed = blueprintSizeStrings.map(parseSizeDims);
  const blueprintSizes = blueprintParsed.filter((s): s is NonNullable<typeof s> => s !== null);
  const showSizeBlueprint = blueprintSizes.length > 0 && blueprintSizes.length === blueprintSizeStrings.length;
  const blueprintSide: "left" | "right" =
    /ซ้าย|left/i.test(orientationVariants[activeOrientation]?.label_th ?? orientationVariants[activeOrientation]?.label_en ?? "")
      ? "left"
      : "right";
  // Real seat count straight from the product's own Thai name (e.g.
  // "โต๊ะพาร์ทิชั่น 2 ที่นั่ง" → 2) — not fabricated, just read off data that's
  // already there — so a shared desk draws one work module per seat instead
  // of misrepresenting a 2+ seat desk as a single-seat one. Scoped to the
  // "workstation" category, which is specifically these partition desks;
  // elsewhere "ที่นั่ง" in a name (e.g. a 3-seat sofa) doesn't mean "tile this
  // many desk modules", so it's ignored outside that category.
  // Narrowed to products actually named "โต๊ะพาร์ทิชั่น" (partition desk),
  // not every "workstation"-category product — real photos of DP1420/
  // DP2820 confirm these specific partition desks are curved-corner
  // cubicles with a pedestal cabinet, which doesn't generalize to every
  // workstation-category product without the same photo evidence.
  const isPartitionDesk = product.category_slug === "workstation" && product.name_th.includes("พาร์ทิชั่น");
  const blueprintSeatMatch = isPartitionDesk ? product.name_th.match(/(\d+)\s*ที่นั่ง/) : null;
  const blueprintSeats = blueprintSeatMatch ? parseInt(blueprintSeatMatch[1], 10) : 1;

  // Real sibling products (e.g. DP1420/DP2820 — same desk, different sizes,
  // each its own SKU/page) tagged by an admin as the same family. Sorted by
  // parsed width when every member parses cleanly, so the switcher reads
  // smallest-to-largest; otherwise left in whatever order the DB returned.
  const familyMembers = [product, ...family];
  const familySortable = familyMembers.every((p) => parseSizeDims(p.dimensions) !== null);
  const sortedFamily = familySortable
    ? [...familyMembers].sort((a, b) => parseSizeDims(a.dimensions)!.widthMm - parseSizeDims(b.dimensions)!.widthMm)
    : familyMembers;

  // One combined strip: cover photo first, then every color's photos, then
  // every seat count's photos, then every orientation's photos, then every
  // size variant's photos — all always visible, regardless of which variant
  // is currently picked. Each entry remembers which color/seat/orientation/
  // size (if any) it belongs to, so picking a thumbnail also syncs the
  // matching selector, and vice versa.
  const galleryEntries = [
    ...product.images.map((src) => ({ src, variantIndex: -1, seatIndex: -1, orientationIndex: -1, sizeIndex: -1 })),
    ...colorVariants.flatMap((v, vi) => v.images.map((src) => ({ src, variantIndex: vi, seatIndex: -1, orientationIndex: -1, sizeIndex: -1 }))),
    ...seatVariants.flatMap((v, si) => v.images.map((src) => ({ src, variantIndex: -1, seatIndex: si, orientationIndex: -1, sizeIndex: -1 }))),
    ...orientationVariants.flatMap((v, oi) => v.images.map((src) => ({ src, variantIndex: -1, seatIndex: -1, orientationIndex: oi, sizeIndex: -1 }))),
    ...sizeVariants.flatMap((v, zi) => v.images.map((src) => ({ src, variantIndex: -1, seatIndex: -1, orientationIndex: -1, sizeIndex: zi }))),
  ];
  const galleryImages = galleryEntries.map((e) => e.src);

  function selectImage(i: number) {
    setActiveImg(i);
    setActiveVariant(galleryEntries[i].variantIndex);
    setActiveSeat(galleryEntries[i].seatIndex);
    // Orientation and size variants default to a pre-selected index (0),
    // not "unselected" (-1) like color/seat — so clicking a thumbnail that
    // belongs to neither (e.g. the base cover photo) should leave whichever
    // orientation/size was already picked alone, rather than blanking it.
    if (galleryEntries[i].orientationIndex >= 0) setActiveOrientation(galleryEntries[i].orientationIndex);
    if (galleryEntries[i].sizeIndex >= 0) setActiveSizeVariant(galleryEntries[i].sizeIndex);
  }

  function selectVariant(idx: number) {
    const i = galleryEntries.findIndex((e) => e.variantIndex === idx);
    setActiveVariant(idx);
    setActiveImg(i >= 0 ? i : 0);
  }

  function selectSeat(idx: number) {
    const i = galleryEntries.findIndex((e) => e.seatIndex === idx);
    setActiveSeat(idx);
    // Fall back to the base cover photo (index 0) when this seat count has
    // no photo of its own — otherwise whatever photo was showing before
    // (e.g. a different seat count's) stays up, wrongly implying it's a
    // match for the newly picked seat count.
    setActiveImg(i >= 0 ? i : 0);
  }

  function selectOrientation(idx: number) {
    const i = galleryEntries.findIndex((e) => e.orientationIndex === idx);
    setActiveOrientation(idx);
    setActiveImg(i >= 0 ? i : 0);
  }

  function selectSizeVariant(idx: number) {
    const i = galleryEntries.findIndex((e) => e.sizeIndex === idx);
    setActiveSizeVariant(idx);
    setActiveImg(i >= 0 ? i : 0);
  }

  function prevImage() {
    selectImage((activeImg - 1 + galleryImages.length) % galleryImages.length);
  }

  function nextImage() {
    selectImage((activeImg + 1) % galleryImages.length);
  }

  useEffect(() => {
    const el = ctaRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(([entry]) => setShowStickyBar(!entry.isIntersecting), {
      threshold: 0,
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const stockLabel: Record<string, string> = {
    in_stock: t("มีสินค้า", "In Stock", "有货"),
    out_of_stock: t("สินค้าหมด", "Out of Stock", "缺货"),
    on_order: t("สั่งจอง", "On Order", "预订"),
  };

  const stockColor: Record<string, string> = {
    in_stock: "bg-green-100 text-green-700",
    out_of_stock: "bg-red-100 text-red-700",
    on_order: "bg-[#C9A876]/20 text-[#7a6040]",
  };

  const handleAddToCart = () => {
    const variant = activeVariant >= 0 ? colorVariants[activeVariant] : undefined;
    const color = variant
      ? { label_th: variant.label_th, label_en: variant.label_en, label_zh: variant.label_zh, hex: variant.hex }
      : undefined;
    const seats = activeSeat >= 0 ? seatVariants[activeSeat].seats : undefined;
    addItem(product, qty, color, seats);
    toast.success(t("เพิ่มลงตะกร้าแล้ว", "Added to cart", "已加入购物车"));
    setQty(1);
  };

  const handleShare = async () => {
    const url = window.location.href;
    const title = t(product.name_th, product.name_en, product.name_zh);
    if (navigator.share) {
      try {
        await navigator.share({ title, url });
      } catch {
        // user dismissed the native share sheet — nothing to do
      }
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      toast.success(t("คัดลอกลิงก์สินค้าแล้ว", "Product link copied", "商品链接已复制"));
    } catch {
      toast.error(t("คัดลอกลิงก์ไม่สำเร็จ", "Couldn't copy the link", "复制链接失败"));
    }
  };

  return (
    <div className="bg-[#FAF7F2] min-h-screen pb-24 lg:pb-0">
      {/* Breadcrumb */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-24 pb-4 text-xs text-[#6B6B6B]">
        <Link href="/" className="hover:text-[#C8102E]">{t("หน้าแรก", "Home", "首页")}</Link>
        <span className="mx-2">›</span>
        <Link href={`/category/${product.category_slug}`} className="hover:text-[#C8102E]">
          {category
            ? t(category.name_th, category.name_en, category.name_zh)
            : product.category_slug.replace(/-/g, " ")}
        </Link>
        <span className="mx-2">›</span>
        <span className="text-[#1A1A1A]">{product.sku}</span>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-20">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12">
          {/* Image gallery */}
          <div ref={galleryRef}>
          <FadeIn className="space-y-4">
            {showSizeBlueprint && (
              <div className="inline-flex p-0.5 rounded-full bg-[#E8E5E0]">
                <button
                  type="button"
                  onClick={() => {
                    setGalleryMode("photo");
                    setShowConceptCross(false);
                  }}
                  className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                    galleryMode === "photo" ? "bg-[#1A1A1A] text-white" : "text-[#6B6B6B] hover:text-[#1A1A1A]"
                  }`}
                >
                  {t("รูปภาพ", "Photos", "图片")}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setGalleryMode("blueprint");
                    setShowConceptCross(false);
                  }}
                  className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                    galleryMode === "blueprint" && !showConceptCross ? "bg-[#1A1A1A] text-white" : "text-[#6B6B6B] hover:text-[#1A1A1A]"
                  }`}
                >
                  {t("แผนผังขนาด", "Blueprint", "尺寸图")}
                </button>
              </div>
            )}
            {galleryMode === "blueprint" && showSizeBlueprint && showConceptCross ? (
              <ConceptCrossBlueprint onBack={() => setShowConceptCross(false)} t={t} />
            ) : galleryMode === "blueprint" && showSizeBlueprint ? (
              <SizeBlueprint
                sizes={blueprintSizes}
                activeIndex={blueprintSizeIndex}
                hasReturn={orientationVariants.length > 0}
                side={blueprintSide}
                seats={blueprintSeats}
                hasPartition={isPartitionDesk}
                cornerDesk={isPartitionDesk}
                orientationLabel={
                  orientationVariants.length > 0
                    ? t(
                        orientationVariants[activeOrientation]?.label_th,
                        orientationVariants[activeOrientation]?.label_en,
                        orientationVariants[activeOrientation]?.label_zh
                      )
                    : undefined
                }
                t={t}
              />
            ) : (
              <>
                <div className="flex gap-4">
                  {galleryImages.length > 1 && (
                    <div
                      className="hidden lg:flex flex-col gap-3 w-20 shrink-0 max-h-[520px] overflow-y-auto"
                      style={{ scrollbarWidth: "none" }}
                    >
                      {galleryImages.map((img, i) => (
                        <GalleryThumb key={i} src={img} active={activeImg === i} onClick={() => selectImage(i)} />
                      ))}
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => setLightboxOpen(true)}
                    aria-label={t("ดูรูปขยาย", "View larger image", "查看大图")}
                    className="group relative flex-1 aspect-square overflow-hidden rounded-xl bg-white cursor-zoom-in"
                  >
                    <Image
                      src={galleryImages[activeImg] ?? galleryImages[0]}
                      alt={t(product.name_th, product.name_en, product.name_zh)}
                      fill
                      sizes="(max-width: 1024px) 100vw, 50vw"
                      className="object-contain p-4 transition-all duration-300"
                      priority
                    />
                    <span className="absolute bottom-3 right-3 w-9 h-9 rounded-full bg-white/90 shadow flex items-center justify-center text-[#6B6B6B] opacity-0 group-hover:opacity-100 transition-opacity">
                      <ZoomIn size={16} />
                    </span>
                  </button>
                </div>
                {galleryImages.length > 1 && (
                  <div className="flex lg:hidden gap-3 overflow-x-auto pb-2">
                    {galleryImages.map((img, i) => (
                      <GalleryThumb key={i} src={img} active={activeImg === i} onClick={() => selectImage(i)} />
                    ))}
                  </div>
                )}
              </>
            )}
          </FadeIn>
          </div>

          {/* Product info */}
          <FadeIn delay={0.1} className="pt-2">
            <div className="flex items-center gap-3 mb-3">
              <p className="text-xs font-mono text-[#6B6B6B] bg-[#E8E5E0] px-2 py-1 rounded">
                {product.sku}
              </p>
              <span className={`text-xs px-2 py-1 rounded font-medium ${stockColor[product.stock_status]}`}>
                {stockLabel[product.stock_status]}
              </span>
              <button
                type="button"
                onClick={handleShare}
                aria-label={t("แชร์สินค้านี้", "Share this product", "分享此产品")}
                title={t("แชร์สินค้านี้", "Share this product", "分享此产品")}
                className="ml-auto w-8 h-8 rounded-full border border-[#E8E5E0] hover:border-[#C8102E] hover:text-[#C8102E] text-[#6B6B6B] flex items-center justify-center transition-colors shrink-0"
              >
                <Share2 size={14} />
              </button>
            </div>

            <h1 className="text-2xl sm:text-3xl font-bold text-[#1A1A1A] leading-tight mb-2">
              {t(product.name_th, product.name_en, product.name_zh)}
            </h1>
            {lang !== "en" && product.name_en && (
              <p className="text-[#6B6B6B] text-sm mb-6">
                {product.name_en}
              </p>
            )}

            {/* Family switcher — real sibling SKUs an admin tagged together
                (e.g. DP1420/DP2820), each linking to its own real product
                page. Not a fake in-page config picker: these are genuinely
                separate listings. */}
            {family.length > 0 && (
              <div className="mb-6">
                <p className="text-xs text-[#6B6B6B] mb-2">
                  {t("เลือกรุ่นในซีรีส์เดียวกัน", "Choose a model in this series", "选择同系列型号")}
                </p>
                <div className="grid grid-cols-1 gap-2">
                  {sortedFamily.map((p) => {
                    const isCurrent = p.sku === product.sku;
                    const card = (
                      <div
                        className={`p-3 rounded-xl border-2 flex items-center justify-between gap-3 transition-all ${
                          isCurrent ? "border-[#C8102E] bg-white" : "border-[#E8E5E0] bg-white/60 hover:border-[#C9A876]"
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[#1A1A1A] truncate">
                            {t(p.name_th, p.name_en, p.name_zh)}
                          </p>
                          <p className="text-[11px] font-mono text-[#6B6B6B] mt-0.5">
                            {p.sku} · {p.dimensions}
                          </p>
                        </div>
                        {isCurrent && (
                          <span className="text-[10px] font-semibold text-[#C8102E] shrink-0">
                            {t("กำลังดู", "Viewing", "正在查看")}
                          </span>
                        )}
                      </div>
                    );
                    return isCurrent ? (
                      <div key={p.sku}>{card}</div>
                    ) : (
                      <Link key={p.sku} href={`/product/${p.sku}${galleryMode === "blueprint" ? "?view=blueprint" : ""}`}>
                        {card}
                      </Link>
                    );
                  })}
                </div>
                {/* Layout idea, not a real sibling SKU — DP2820-X2 has no
                    real product data (no SKU, no photo, no price). Clicking
                    it previews an illustrative diagram in the blueprint
                    panel (so it behaves like the reference mockup's 3rd
                    option), but it never becomes a Link, never gets its own
                    SKU/price, and never joins the real family switcher
                    above — those stay tied to real catalog products only. */}
                {product.tags.includes("ซีรีส์พาร์ทิชั่น DP") && (
                  <button
                    type="button"
                    onClick={() => {
                      setGalleryMode("blueprint");
                      setShowConceptCross(true);
                      galleryRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
                    }}
                    className={`mt-2 w-full text-left p-3 rounded-xl border border-dashed flex items-start gap-3 transition-colors ${
                      showConceptCross
                        ? "border-[#C9A876] bg-[#F7EFDD]"
                        : "border-[#C9A876]/60 bg-[#FBF8F2] hover:border-[#C9A876]"
                    }`}
                  >
                    <div className="w-8 h-8 rounded-lg bg-white border border-[#E8E5E0] flex items-center justify-center text-[#C9A876] shrink-0">
                      <LayoutGrid size={14} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[11px] font-semibold text-[#1A1A1A]">
                        {t("แนวคิดจัดวาง: DP2820 × 2 (รูปกากบาท)", "Layout idea: DP2820 ×2 (plus-cluster)", "布局方案：DP2820 ×2（十字形）")}
                        <span className="ml-1.5 font-normal text-[#6B6B6B]">
                          {showConceptCross
                            ? t("· กำลังดูตัวอย่าง", "· previewing", "· 预览中")
                            : t("· ดูตัวอย่าง (ไม่ใช่สินค้าจริง)", "· tap to preview (not a real product)", "· 点击预览（非真实商品）")}
                        </span>
                      </p>
                      <p className="text-[11px] text-[#6B6B6B] mt-0.5">
                        {t(
                          "4 ที่นั่ง รองรับทุกทิศทาง — นำ DP2820 สองชุดมาวางชนกันเป็นรูปกากบาท ไม่มี SKU แยก ขอใบเสนอราคาเป็น DP2820 จำนวน 2 ชุด",
                          "Seats 4 facing every direction by placing two DP2820 units cross-wise. No separate SKU — request a quote for 2× DP2820.",
                          "4人位全向使用，将两套DP2820十字形拼接摆放。无独立SKU——按2套DP2820报价。"
                        )}
                      </p>
                    </div>
                  </button>
                )}
              </div>
            )}

            {/* Dimensions — three tiers, most specific first:
                1) photographed size variants: own photos, picking one swaps
                   the gallery image exactly like color/seat/orientation do.
                2) no photos, but the selected seat variant's size (seat
                   count changes the desk's physical dimensions).
                3) a plain dimensions string, split into highlighted (but
                   photo-less) chips when it lists several sizes separated
                   by "-" (e.g. multiple conference table lengths). */}
            <div className="bg-[#E8E5E0] rounded-lg px-4 py-3 mb-6">
              {sizeVariants.length > 0 ? (
                <>
                  <p className="text-xs text-[#6B6B6B] mb-1">
                    {t("ขนาด", "Dimensions", "尺寸")}
                    <span className="text-[#1A1A1A] font-medium ml-1">: {sizeVariants[activeSizeVariant]?.size}</span>
                  </p>
                  <div className="flex flex-wrap gap-2 mt-1">
                    {sizeVariants.map((v, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => selectSizeVariant(i)}
                        className={`font-mono text-xs font-medium rounded px-2.5 py-1.5 border-2 transition-all ${
                          activeSizeVariant === i
                            ? "border-[#C8102E] bg-white text-[#1A1A1A]"
                            : "border-transparent bg-white/60 text-[#6B6B6B] hover:border-[#C9A876]"
                        }`}
                      >
                        {v.size}
                      </button>
                    ))}
                  </div>
                </>
              ) : (
                textSizes.length > 1 ? (
                  (() => {
                    const idx = activeSize < textSizes.length ? activeSize : 0;
                    // When every size parses into a clean WxDxH, show roomier
                    // two-line cards (width bold, full depth x height below)
                    // instead of cramming the whole string into one small
                    // chip — easier to scan at a glance.
                    const parsedTextSizes = textSizes.map(parseSizeDims);
                    const canShowSizeGrid = parsedTextSizes.every(
                      (s): s is NonNullable<typeof s> => s !== null
                    );
                    return (
                      <>
                        <p className="text-xs text-[#6B6B6B] mb-1">
                          {t("ขนาด", "Dimensions", "尺寸")}
                          <span className="text-[#1A1A1A] font-medium ml-1">: {textSizes[idx]}</span>
                        </p>
                        {canShowSizeGrid ? (
                          <div className="grid grid-cols-2 gap-2 mt-2">
                            {parsedTextSizes.map((s, i) => (
                              <button
                                key={i}
                                type="button"
                                onClick={() => setActiveSize(i)}
                                className={`p-3 rounded-xl border-2 text-left transition-all ${
                                  idx === i
                                    ? "border-[#C8102E] bg-white shadow-sm"
                                    : "border-transparent bg-white/60 hover:border-[#C9A876]"
                                }`}
                              >
                                <div className="text-sm font-semibold text-[#1A1A1A] font-mono">
                                  {mmToFeetInches(s.widthMm)}
                                </div>
                                <div className="text-[11px] text-[#6B6B6B] font-mono mt-0.5">
                                  {Math.round(s.widthMm / 10)} × {Math.round(s.depthMm / 10)} cm
                                </div>
                              </button>
                            ))}
                          </div>
                        ) : (
                          <div className="flex flex-wrap gap-2 mt-1">
                            {textSizes.map((size, i) => (
                              <button
                                key={i}
                                type="button"
                                onClick={() => setActiveSize(i)}
                                className={`font-mono text-xs font-medium rounded px-2.5 py-1.5 border-2 transition-all ${
                                  idx === i
                                    ? "border-[#C8102E] bg-white text-[#1A1A1A]"
                                    : "border-transparent bg-white/60 text-[#6B6B6B] hover:border-[#C9A876]"
                                }`}
                              >
                                {size}
                              </button>
                            ))}
                          </div>
                        )}
                      </>
                    );
                  })()
                ) : (
                  <>
                    <p className="text-xs text-[#6B6B6B] mb-1">{t("ขนาด", "Dimensions", "尺寸")}</p>
                    <p className="font-mono text-[#1A1A1A] font-medium">{dimensionsTextBase}</p>
                  </>
                )
              )}
            </div>

            {/* Color variants */}
            {colorVariants.length > 0 && (
              <div className="mb-6">
                <p className="text-xs text-[#6B6B6B] mb-2">
                  {t("สี", "Color", "颜色")}
                  {activeVariant >= 0 && (
                    <span className="text-[#1A1A1A] font-medium ml-1">
                      : {t(
                          colorVariants[activeVariant].label_th,
                          colorVariants[activeVariant].label_en,
                          colorVariants[activeVariant].label_zh
                        )}
                    </span>
                  )}
                </p>
                <div className="flex flex-wrap gap-2">
                  {colorVariants.map((v, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => selectVariant(i)}
                      aria-label={t(v.label_th, v.label_en, v.label_zh)}
                      title={t(v.label_th, v.label_en, v.label_zh)}
                      className={`w-8 h-8 rounded-full border-2 transition-all ${
                        activeVariant === i ? "border-[#C8102E] scale-110" : "border-white shadow-sm hover:scale-105"
                      }`}
                      style={{ backgroundColor: v.hex, outline: activeVariant === i ? "none" : "1px solid #E8E5E0" }}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* Seat count variants */}
            {seatVariants.length > 0 && (
              <div className="mb-6">
                <p className="text-xs text-[#6B6B6B] mb-2">
                  {t("จำนวนที่นั่ง", "Seats", "座位数")}
                  {activeSeat >= 0 && (
                    <span className="text-[#1A1A1A] font-medium ml-1">
                      : {seatVariants[activeSeat].seats} {t("ที่นั่ง", "seats", "座")}
                    </span>
                  )}
                </p>
                <div className="flex flex-wrap gap-2">
                  {seatVariants.map((v, i) => (
                    <button
                      key={v.seats}
                      type="button"
                      onClick={() => selectSeat(i)}
                      aria-label={`${v.seats} ${t("ที่นั่ง", "seats", "座")}`}
                      className={`flex flex-col items-center justify-center w-14 h-14 rounded-lg border-2 transition-all ${
                        activeSeat === i
                          ? "border-[#C8102E] bg-[#C8102E]/5 text-[#C8102E]"
                          : "border-[#E8E5E0] text-[#6B6B6B] hover:border-[#C9A876]"
                      }`}
                    >
                      <User size={16} />
                      <span className="text-xs font-medium mt-0.5">{v.seats}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Orientation variants (e.g. left/right return on an L-shaped
                desk) — purely a photo swap like color/seat, no separate
                price or stock, so it's pre-selected rather than required. */}
            {orientationVariants.length > 0 && (
              <div className="mb-6">
                <p className="text-xs text-[#6B6B6B] mb-2">
                  {t("ด้าน", "Side", "朝向")}
                  <span className="text-[#1A1A1A] font-medium ml-1">
                    : {t(
                        orientationVariants[activeOrientation]?.label_th,
                        orientationVariants[activeOrientation]?.label_en,
                        orientationVariants[activeOrientation]?.label_zh
                      )}
                  </span>
                </p>
                <div className="flex flex-wrap gap-2">
                  {orientationVariants.map((v, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => selectOrientation(i)}
                      className={`px-4 h-9 rounded-lg border-2 text-sm font-medium transition-all ${
                        activeOrientation === i
                          ? "border-[#C8102E] bg-[#C8102E]/5 text-[#C8102E]"
                          : "border-[#E8E5E0] text-[#6B6B6B] hover:border-[#C9A876]"
                      }`}
                    >
                      {t(v.label_th, v.label_en, v.label_zh)}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Quantity — only applies to Add to Cart; the quote form
                collects its own quantity separately. */}
            <div className="mb-4">
              <p className="text-xs text-[#6B6B6B] mb-2">{t("จำนวน", "Quantity", "数量")}</p>
              <div className="inline-flex items-center border border-[#E8E5E0] rounded-lg">
                <button
                  type="button"
                  onClick={() => setQty((q) => Math.max(1, q - 1))}
                  aria-label={t("ลดจำนวน", "Decrease quantity", "减少数量")}
                  className="w-9 h-9 flex items-center justify-center text-[#6B6B6B] hover:text-[#C8102E]"
                >
                  <Minus size={14} />
                </button>
                <span className="w-10 text-center text-sm font-medium text-[#1A1A1A]">{qty}</span>
                <button
                  type="button"
                  onClick={() => setQty((q) => q + 1)}
                  aria-label={t("เพิ่มจำนวน", "Increase quantity", "增加数量")}
                  className="w-9 h-9 flex items-center justify-center text-[#6B6B6B] hover:text-[#C8102E]"
                >
                  <Plus size={14} />
                </button>
              </div>
            </div>

            {/* Price / CTA — pricing is hidden storefront-wide (quote-only model) */}
            <div ref={ctaRef} className="space-y-3 mb-8">
              <p className="text-[#6B6B6B] text-sm">
                {t(
                  "สินค้านี้ยังไม่แสดงราคา กรุณาขอใบเสนอราคา",
                  "Price on request — please fill in the quote form.",
                  "该产品暂未标价，请填写报价申请表"
                )}
              </p>
              <Button
                onClick={() => setQuoteOpen(true)}
                className="w-full h-12 bg-[#C8102E] hover:bg-[#a30d25] text-white text-base"
              >
                {t("ขอใบเสนอราคา", "Request Quote", "索取报价")}
              </Button>
              <Button
                onClick={handleAddToCart}
                disabled={
                  product.stock_status === "out_of_stock" ||
                  (colorVariants.length > 0 && activeVariant < 0) ||
                  (seatVariants.length > 0 && activeSeat < 0)
                }
                variant="outline"
                className="w-full h-11 border-[#1A1A1A] text-[#1A1A1A] hover:bg-[#1A1A1A] hover:text-white"
              >
                <ShoppingCart size={16} className="mr-2" />
                {t("เพิ่มลงตะกร้า", "Add to Cart", "加入购物车")}
              </Button>
              {colorVariants.length > 0 && activeVariant < 0 && (
                <p className="text-xs text-[#C8102E]">{t("กรุณาเลือกสีก่อนเพิ่มลงตะกร้า", "Please pick a color before adding to cart", "请先选择颜色再加入购物车")}</p>
              )}
              {seatVariants.length > 0 && activeSeat < 0 && (
                <p className="text-xs text-[#C8102E]">{t("กรุณาเลือกจำนวนที่นั่งก่อนเพิ่มลงตะกร้า", "Please pick a seat count before adding to cart", "请先选择座位数再加入购物车")}</p>
              )}
            </div>

            {/* Tags */}
            {product.tags.length > 0 && (
              <div className="flex flex-wrap gap-2 mb-8">
                {product.tags.map((tag) => (
                  <Badge key={tag} variant="secondary" className="text-xs">
                    {tag}
                  </Badge>
                ))}
              </div>
            )}

            {/* Showroom link */}
            <div className="mt-8 pt-6 border-t border-[#E8E5E0]">
              <Link
                href="/showroom"
                className="flex items-center gap-2 text-sm text-[#6B6B6B] hover:text-[#C8102E] transition-colors"
              >
                <MapPin size={14} />
                {t("ดูสินค้าจริงที่โชว์รูม ตึกฟูไท่ ชั้น 4 →", "See in our showroom, Futai Building 4F →", "到富泰大厦4楼展厅看实物 →")}
              </Link>
            </div>
          </FadeIn>
        </div>

        {/* Info accordion — description, then company-wide shipping/warranty/
            return policy (condensed from the real text on /warranty, linked
            for full terms rather than restated in full here). */}
        <FadeIn className="mt-16">
          <div className="bg-white rounded-xl px-6 sm:px-8 shadow-sm">
            {(product.description_th || product.description_en || product.description_zh) && (
              <InfoAccordionItem title={t("รายละเอียดสินค้า", "Description", "产品详情")} defaultOpen>
                <div
                  className="prose prose-sm max-w-none text-[#6B6B6B] leading-relaxed"
                  dangerouslySetInnerHTML={{
                    __html: t(product.description_th, product.description_en, product.description_zh),
                  }}
                />
              </InfoAccordionItem>
            )}
            <InfoAccordionItem title={t("การจัดส่งและติดตั้ง", "Shipping & Installation", "配送与安装")}>
              <p>
                {t(pageContent.shipping_th, pageContent.shipping_en, pageContent.shipping_zh)}
              </p>
            </InfoAccordionItem>
            <InfoAccordionItem title={t("การรับประกัน", "Warranty", "保修")}>
              <p className="mb-2">
                {t(pageContent.warranty_th, pageContent.warranty_en, pageContent.warranty_zh)}
              </p>
              <Link href="/warranty" className="text-[#C8102E] hover:underline text-xs font-medium">
                {t("ดูเงื่อนไขทั้งหมด →", "See full terms →", "查看完整条款 →")}
              </Link>
            </InfoAccordionItem>
            <InfoAccordionItem title={t("การคืนสินค้า", "Returns", "退换货")}>
              <p className="mb-2">
                {t(pageContent.returns_th, pageContent.returns_en, pageContent.returns_zh)}
              </p>
              <Link href="/warranty" className="text-[#C8102E] hover:underline text-xs font-medium">
                {t("ดูเงื่อนไขทั้งหมด →", "See full terms →", "查看完整条款 →")}
              </Link>
            </InfoAccordionItem>
          </div>
        </FadeIn>

        {/* Related products */}
        {related.length > 0 && (
          <section className="mt-20">
            <FadeIn>
              <h2 className="text-2xl font-bold text-[#1A1A1A] mb-8">
                {t("สินค้าที่เกี่ยวข้อง", "Related Products", "相关产品")}
              </h2>
            </FadeIn>
            <StaggerChildren
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6"
              stagger={0.07}
            >
              {related.map((p) => (
                <StaggerItem key={p.sku}>
                  <ProductCard product={p} />
                </StaggerItem>
              ))}
            </StaggerChildren>
          </section>
        )}
      </div>

      {/* Mobile sticky CTA bar — keeps "request quote" reachable once the
          main buy box scrolls out of view */}
      <div
        className={`fixed bottom-0 inset-x-0 z-40 bg-white border-t border-[#E8E5E0] shadow-[0_-4px_12px_rgba(0,0,0,0.06)] px-4 py-3 flex items-center gap-3 transition-transform duration-200 lg:hidden ${
          showStickyBar ? "translate-y-0" : "translate-y-full"
        }`}
      >
        <div className="relative w-11 h-11 rounded-lg overflow-hidden bg-[#F5F2EC] shrink-0">
          <Image src={galleryImages[0]} alt="" fill sizes="44px" className="object-contain p-1" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-mono text-[#6B6B6B] truncate">{product.sku}</p>
          <p className="text-sm font-medium text-[#1A1A1A] truncate">
            {t(product.name_th, product.name_en, product.name_zh)}
          </p>
        </div>
        <Button
          onClick={() => setQuoteOpen(true)}
          className="h-10 px-4 bg-[#C8102E] hover:bg-[#a30d25] text-white text-sm shrink-0"
        >
          {t("ขอใบเสนอราคา", "Request Quote", "索取报价")}
        </Button>
      </div>

      {/* Image lightbox */}
      <Dialog open={lightboxOpen} onOpenChange={setLightboxOpen}>
        <DialogContent
          showCloseButton={false}
          className="max-w-[94vw] sm:max-w-[80vw] w-auto bg-transparent p-0 ring-0 shadow-none"
        >
          <div className="relative mx-auto w-[90vw] max-w-3xl">
            <button
              type="button"
              onClick={() => setLightboxOpen(false)}
              aria-label={t("ปิด", "Close", "关闭")}
              className="absolute -top-3 -right-3 z-10 w-9 h-9 rounded-full bg-white shadow-md flex items-center justify-center text-[#1A1A1A] hover:text-[#C8102E]"
            >
              <X size={18} />
            </button>
            <div className="relative aspect-square bg-white rounded-xl overflow-hidden">
              <Image
                src={galleryImages[activeImg] ?? galleryImages[0]}
                alt={t(product.name_th, product.name_en, product.name_zh)}
                fill
                sizes="90vw"
                className="object-contain p-6"
              />
            </div>
            {galleryImages.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={prevImage}
                  aria-label={t("รูปก่อนหน้า", "Previous image", "上一张")}
                  className="absolute left-2 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/90 shadow flex items-center justify-center text-[#1A1A1A] hover:text-[#C8102E]"
                >
                  <ChevronLeft size={20} />
                </button>
                <button
                  type="button"
                  onClick={nextImage}
                  aria-label={t("รูปถัดไป", "Next image", "下一张")}
                  className="absolute right-2 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/90 shadow flex items-center justify-center text-[#1A1A1A] hover:text-[#C8102E]"
                >
                  <ChevronRight size={20} />
                </button>
              </>
            )}
          </div>
        </DialogContent>
      </Dialog>

      <QuoteModal
        product={product}
        open={quoteOpen}
        onClose={() => setQuoteOpen(false)}
      />
    </div>
  );
}
