"use client";
import { useEffect, useState } from "react";
import Image from "next/image";
import { Loader2, PackageSearch, ImageOff } from "lucide-react";
import { FadeIn } from "@/components/animations/FadeIn";
import { StaggerChildren, StaggerItem } from "@/components/animations/StaggerChildren";
import { useLanguage } from "@/store/language";

interface StockListProduct {
  code: string;
  description: string | null;
  image_url: string | null;
  image_urls: string[] | null;
  sizes: string[];
}

export function AllProductsPageClient() {
  const { t } = useLanguage();
  const [products, setProducts] = useState<StockListProduct[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/products/stock-list")
      .then((r) => r.json())
      .then((data) => {
        if (!cancelled) setProducts(data.products ?? []);
      })
      .catch(() => {
        if (!cancelled) setProducts([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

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

      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        {products === null && (
          <div className="flex items-center justify-center py-24 text-[#9CA3AF]">
            <Loader2 className="animate-spin" size={28} />
          </div>
        )}

        {products !== null && products.length === 0 && (
          <div className="flex flex-col items-center justify-center py-24 text-[#9CA3AF] gap-3">
            <PackageSearch size={32} />
            <p className="text-sm">{t("ยังไม่มีสินค้าแสดงในหน้านี้", "No products to show yet", "暂无产品展示")}</p>
          </div>
        )}

        {products !== null && products.length > 0 && (
          <StaggerChildren className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6" stagger={0.04}>
            {products.map((p) => (
              <StaggerItem key={p.code}>
                <div className="bg-white border border-[#E8E5E0] hover:border-[#C8102E] hover:shadow-md transition-all duration-200">
                  <div className="relative aspect-square overflow-hidden bg-[#F5F5F5]">
                    {p.image_url ?? p.image_urls?.[0] ? (
                      <Image
                        src={(p.image_url ?? p.image_urls?.[0])!}
                        alt={p.code}
                        fill
                        unoptimized
                        className="object-contain p-4"
                        sizes="(max-width: 640px) 50vw, 25vw"
                      />
                    ) : (
                      <div className="absolute inset-0 flex items-center justify-center text-[#C9C5BC]">
                        <ImageOff size={28} />
                      </div>
                    )}
                  </div>
                  <div className="p-3 border-t border-[#E8E5E0]">
                    <p className="text-[13px] font-mono font-semibold text-[#1A1A1A] mb-1">{p.code}</p>
                    {p.sizes.length > 0 && (
                      <p className="text-[11px] text-[#999] line-clamp-2">{p.sizes.join(" / ")}</p>
                    )}
                  </div>
                </div>
              </StaggerItem>
            ))}
          </StaggerChildren>
        )}
      </div>
    </div>
  );
}
