"use client";
import { PackageSearch } from "lucide-react";
import { FadeIn } from "@/components/animations/FadeIn";
import { StaggerChildren, StaggerItem } from "@/components/animations/StaggerChildren";
import { ProductCard } from "@/components/storefront/ProductCard";
import { useLanguage } from "@/store/language";
import type { Product } from "@/types";

export function AllProductsPageClient({ products }: { products: Product[] }) {
  const { t } = useLanguage();

  return (
    <div className="bg-[#FAF7F2] min-h-screen pt-16">
      <div className="bg-[#1A1A1A] py-16 text-center">
        <FadeIn>
          <h1 className="text-white text-3xl font-bold mb-3">
            {t("สินค้าทั้งหมด", "All Products", "全部产品")}
          </h1>
          <p className="text-white/60 text-sm">
            {t("รวมสินค้าพร้อมส่งและสินค้าแนะนำของฟูไท่", "Ready-to-ship and featured Futai products", "富泰现货及推荐产品")}
          </p>
        </FadeIn>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <p className="text-sm text-[#6B6B6B] mb-6">
          {products.length} {t("รายการ", "items", "件")}
        </p>

        {products.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-24 text-[#9CA3AF] gap-3">
            <PackageSearch size={32} />
            <p className="text-sm">{t("ยังไม่มีสินค้าแสดงในหน้านี้", "No products to show yet", "暂无产品展示")}</p>
          </div>
        ) : (
          <StaggerChildren className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6" stagger={0.04}>
            {products.map((product) => (
              <StaggerItem key={product.sku}>
                <ProductCard product={product} />
              </StaggerItem>
            ))}
          </StaggerChildren>
        )}
      </div>
    </div>
  );
}
