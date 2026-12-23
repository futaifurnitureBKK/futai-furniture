import "server-only";
import { unstable_cache } from "next/cache";
import { supabaseServer, supabaseAdmin } from "@/lib/supabase/server";
import type { Category, Product } from "@/types";

// These listing queries back the homepage and category pages, which are hit
// on nearly every visit — without caching, each visit (even several in the
// same second) re-ran the full query against Supabase from scratch. Caching
// them for 60s cuts that down to roughly one query per minute per key, with
// visitors in between served from the Next.js data cache. Product detail
// lookups (getProductBySku) stay uncached on purpose, so a product an admin
// just flipped live shows up immediately rather than after up to 60s.

export const getCategories = unstable_cache(
  async (): Promise<Category[]> => {
    const { data, error } = await supabaseServer
      .from("categories")
      .select("*")
      .order("sort_order", { ascending: true });
    if (error) throw error;
    return data as Category[];
  },
  ["categories-all"],
  { revalidate: 60, tags: ["categories"] }
);

export const getCategoryBySlug = unstable_cache(
  async (slug: string): Promise<Category | undefined> => {
    const { data, error } = await supabaseServer.from("categories").select("*").eq("slug", slug).maybeSingle();
    if (error) throw error;
    return data ?? undefined;
  },
  ["category-by-slug"],
  { revalidate: 60, tags: ["categories"] }
);

export const getProducts = unstable_cache(
  async (): Promise<Product[]> => {
    const { data, error } = await supabaseServer
      .from("products")
      .select("*")
      .eq("is_active", true)
      .order("created_at", { ascending: false });
    if (error) throw error;
    return data as Product[];
  },
  ["products-active-all"],
  { revalidate: 60, tags: ["products"] }
);

export const getProductsByCategory = unstable_cache(
  async (slug: string): Promise<Product[]> => {
    const { data, error } = await supabaseServer
      .from("products")
      .select("*")
      .eq("category_slug", slug)
      .eq("is_active", true)
      .order("created_at", { ascending: false });
    if (error) throw error;
    return data as Product[];
  },
  ["products-by-category"],
  { revalidate: 60, tags: ["products"] }
);

// Unfiltered by is_active — used by both the admin edit page (must find
// hidden products) and the storefront (which checks is_active itself).
// Left uncached so a product's own page reflects edits immediately.
export async function getProductBySku(sku: string): Promise<Product | undefined> {
  const { data, error } = await supabaseServer.from("products").select("*").eq("sku", sku).maybeSingle();
  if (error) throw error;
  return data ?? undefined;
}

export const getFeaturedProducts = unstable_cache(
  async (limit = 8): Promise<Product[]> => {
    const { data, error } = await supabaseServer
      .from("products")
      .select("*")
      .eq("is_featured", true)
      .eq("is_active", true)
      .order("created_at", { ascending: false })
      .limit(limit);
    if (error) throw error;
    return data as Product[];
  },
  ["products-featured"],
  { revalidate: 60, tags: ["products"] }
);

export interface ProductPageContent {
  shipping_th: string;
  shipping_en: string;
  shipping_zh: string;
  warranty_th: string;
  warranty_en: string;
  warranty_zh: string;
  returns_th: string;
  returns_en: string;
  returns_zh: string;
}

// Matches the copy this accordion shipped with, before any admin edit —
// also the safety net if the migration (scripts/add-product-page-content-
// 2026-12-23.sql) hasn't been run yet, or a field was left blank.
const DEFAULT_PRODUCT_PAGE_CONTENT: ProductPageContent = {
  shipping_th: "จัดส่งฟรีทั่วประเทศจากคลังสินค้าในไทย พร้อมบริการติดตั้งโดยทีมงานมืออาชีพ ไม่มีค่าใช้จ่ายเพิ่มเติม",
  shipping_en: "Free nationwide delivery from our Thailand warehouse, with professional installation included at no extra charge.",
  shipping_zh: "从泰国仓库免费全国配送，并由专业团队提供免费安装服务。",
  warranty_th: "รับประกันโครงสร้างและกลไก 2 ปี (วัสดุสิ้นเปลือง เช่น หนัง/ผ้าบุ 1 ปี) นับจากวันที่ส่งมอบสินค้า ครอบคลุมข้อบกพร่องจากการผลิต",
  warranty_en: "2-year warranty on structure and mechanisms (1 year for wear items like upholstery) from delivery, covering manufacturing defects.",
  warranty_zh: "自交货之日起，结构及机械部件保修2年（易损件如面料保修1年），涵盖生产缺陷。",
  returns_th: "แจ้งปัญหาภายใน 7 วันหลังได้รับสินค้า พร้อมรูปถ่าย/วิดีโอ ทีมงานจะซ่อมหรือเปลี่ยนให้โดยไม่มีค่าใช้จ่าย หากเป็นข้อบกพร่องจากการผลิต",
  returns_en: "Report any issue within 7 days of delivery with photos/video. We'll repair or replace at no cost if it's a manufacturing defect.",
  returns_zh: "收货后7天内提供照片/视频报告问题，如确认为生产缺陷，我们将免费维修或更换。",
};

// Uncached (like getProductBySku) so an admin's edit here shows up on the
// live product page immediately, not after up to 60s. Never throws — this
// is non-critical overlay text, so any read failure (including the table
// not existing yet) just falls back to the default copy.
//
// Uses supabaseAdmin (service-role), not supabaseServer (anon, RLS applies),
// because this table has no anon SELECT policy — reading it with the anon
// client silently returns 0 rows (not an error), masking every saved edit
// behind the default copy. Safe here since this only ever runs server-side.
export async function getProductPageContent(): Promise<ProductPageContent> {
  const { data, error } = await supabaseAdmin().from("product_page_content").select("*").eq("id", 1).maybeSingle();
  if (error || !data) return DEFAULT_PRODUCT_PAGE_CONTENT;
  return {
    shipping_th: data.shipping_th || DEFAULT_PRODUCT_PAGE_CONTENT.shipping_th,
    shipping_en: data.shipping_en || DEFAULT_PRODUCT_PAGE_CONTENT.shipping_en,
    shipping_zh: data.shipping_zh || DEFAULT_PRODUCT_PAGE_CONTENT.shipping_zh,
    warranty_th: data.warranty_th || DEFAULT_PRODUCT_PAGE_CONTENT.warranty_th,
    warranty_en: data.warranty_en || DEFAULT_PRODUCT_PAGE_CONTENT.warranty_en,
    warranty_zh: data.warranty_zh || DEFAULT_PRODUCT_PAGE_CONTENT.warranty_zh,
    returns_th: data.returns_th || DEFAULT_PRODUCT_PAGE_CONTENT.returns_th,
    returns_en: data.returns_en || DEFAULT_PRODUCT_PAGE_CONTENT.returns_en,
    returns_zh: data.returns_zh || DEFAULT_PRODUCT_PAGE_CONTENT.returns_zh,
  };
}
