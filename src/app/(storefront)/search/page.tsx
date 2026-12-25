"use client";
import { useEffect, useMemo, useState } from "react";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { supabase } from "@/lib/supabase/browser";
import { ProductCard } from "@/components/storefront/ProductCard";
import { StaggerChildren, StaggerItem } from "@/components/animations/StaggerChildren";
import { FadeIn } from "@/components/animations/FadeIn";
import { useLanguage } from "@/store/language";
import type { Category, Product } from "@/types";

// Only what the cards need: the full rows carry long descriptions, and this
// page loads every matching product at once.
const CARD_COLUMNS =
  "sku,name_th,name_en,name_zh,category_slug,dimensions,images,seat_variants,is_featured";

export default function SearchPage() {
  const { t } = useLanguage();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const q = query.trim();

  useEffect(() => {
    supabase
      .from("categories")
      .select("*")
      .order("sort_order", { ascending: true })
      .then(({ data }) => setCategories((data as Category[]) ?? []));
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    const timer = setTimeout(async () => {
      let request = supabase.from("products").select(CARD_COLUMNS).eq("is_active", true);
      request =
        q.length > 1
          ? request.or(`sku.ilike.%${q}%,name_th.ilike.%${q}%,name_en.ilike.%${q}%,name_zh.ilike.%${q}%`)
          : request.order("created_at", { ascending: false });
      const { data } = await request;
      if (!cancelled) {
        setResults((data as unknown as Product[]) ?? []);
        setLoading(false);
      }
    }, q.length > 1 ? 250 : 0);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [q]);

  const groupedResults = useMemo(() => {
    const sortOrder = new Map(categories.map((c) => [c.slug, c.sort_order]));
    const byCategory = new Map<string, Product[]>();
    for (const product of results) {
      const list = byCategory.get(product.category_slug) ?? [];
      list.push(product);
      byCategory.set(product.category_slug, list);
    }
    return Array.from(byCategory.entries()).sort(
      ([a], [b]) => (sortOrder.get(a) ?? Infinity) - (sortOrder.get(b) ?? Infinity)
    );
  }, [results, categories]);

  const categoryName = (slug: string) => {
    const category = categories.find((c) => c.slug === slug);
    return category ? t(category.name_th, category.name_en, category.name_zh) : slug;
  };

  return (
    <div className="bg-[#FAF7F2] min-h-screen pt-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <FadeIn>
          <h1 className="text-3xl font-bold text-[#1A1A1A] mb-8">
            {q.length > 1 ? t("ค้นหาสินค้า", "Search Products", "搜索产品") : t("สินค้าทั้งหมด", "All Products", "全部产品")}
          </h1>
          <div className="relative max-w-xl mb-10">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-[#6B6B6B]" size={18} />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t("ค้นหาด้วย SKU, ชื่อ, หรือแท็ก...", "Search by SKU, name, or tag...", "按SKU、名称或标签搜索...")}
              className="pl-12 h-12 text-base bg-white border-[#E8E5E0]"
              autoFocus
            />
          </div>
        </FadeIn>

        {!loading && (
          <FadeIn>
            <p className="text-sm text-[#6B6B6B] mb-6">
              {q.length > 1
                ? t(`พบ ${results.length} รายการ สำหรับ "${query}"`, `Found ${results.length} results for "${query}"`, `找到 ${results.length} 个与"${query}"相关的结果`)
                : t(`ทั้งหมด ${results.length} รายการ`, `${results.length} products total`, `共 ${results.length} 件产品`)}
            </p>
          </FadeIn>
        )}

        {groupedResults.length > 0 ? (
          <div className="space-y-12">
            {groupedResults.map(([slug, products]) => (
              <div key={slug}>
                <h2 className="text-lg font-semibold text-[#1A1A1A] mb-4 pb-2 border-b border-[#E8E5E0]">
                  {categoryName(slug)}
                </h2>
                <StaggerChildren
                  className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6"
                  stagger={0.02}
                >
                  {products.map((product) => (
                    <StaggerItem key={product.sku}>
                      <ProductCard product={product} />
                    </StaggerItem>
                  ))}
                </StaggerChildren>
              </div>
            ))}
          </div>
        ) : !loading ? (
          <div className="text-center py-16 text-[#6B6B6B]">
            <p className="text-lg mb-2">{t("ไม่พบสินค้าที่ค้นหา", "No products found", "未找到相关产品")}</p>
            <p className="text-sm">{t("ลองค้นหาด้วยคำอื่น หรือเลือกหมวดหมู่", "Try a different search term or browse categories", "请尝试其他关键词或浏览分类")}</p>
          </div>
        ) : null}
      </div>
    </div>
  );
}
