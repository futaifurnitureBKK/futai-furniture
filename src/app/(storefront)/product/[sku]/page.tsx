import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ProductPageClient } from "@/components/storefront/ProductPageClient";
import { getProductBySku, getProductsByCategory, getCategoryBySlug, getProductPageContent } from "@/lib/products";
import { productPhotos } from "@/lib/partition-desk";
import { SITE_URL } from "@/lib/site";

interface PageProps {
  params: Promise<{ sku: string }>;
}

// The route param arrives URL-encoded, so SKUs containing "+" or spaces
// (e.g. "B252+05+06") must be decoded before the lookup, or they 404.
export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const sku = decodeURIComponent((await params).sku);
  const product = await getProductBySku(sku);
  if (!product) return {};

  const title = `${product.name_th} | Futai Furniture`;
  const description = product.description_th || `${product.name_th} — เฟอร์นิเจอร์สำนักงานคุณภาพสูง จากฟูไท่ เฟอร์นิเจอร์ คลังสินค้าในไทย ติดตั้งฟรี`;
  const image = productPhotos(product)[0];

  return {
    title,
    description,
    alternates: {
      canonical: `${SITE_URL}/product/${product.sku}`,
    },
    openGraph: {
      title,
      description,
      images: image ? [image] : undefined,
      type: "website",
    },
  };
}

export default async function ProductPage({ params }: PageProps) {
  const sku = decodeURIComponent((await params).sku);
  const product = await getProductBySku(sku);
  if (!product || !product.is_active) notFound();

  const [categoryProducts, category, pageContent] = await Promise.all([
    getProductsByCategory(product.category_slug),
    getCategoryBySlug(product.category_slug),
    getProductPageContent(),
  ]);
  const related = categoryProducts.filter((p) => p.sku !== sku).slice(0, 4);
  // Other real products sharing a tag with this one — an admin-editable way
  // to link genuine SKU "families" (e.g. DP1420/DP2820, same desk in
  // different sizes) as a switcher, instead of fabricating config options
  // on a single product page for SKUs that are actually separate listings.
  const family = categoryProducts.filter(
    (p) => p.sku !== sku && p.tags.some((tag) => product.tags.includes(tag))
  );

  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "หน้าแรก", item: SITE_URL },
      ...(category
        ? [
            {
              "@type": "ListItem",
              position: 2,
              name: category.name_th,
              item: `${SITE_URL}/category/${category.slug}`,
            },
          ]
        : []),
      {
        "@type": "ListItem",
        position: category ? 3 : 2,
        name: product.name_th,
        item: `${SITE_URL}/product/${product.sku}`,
      },
    ],
  };

  const productJsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name_th,
    description: product.description_th,
    sku: product.sku,
    image: productPhotos(product),
    brand: { "@type": "Brand", name: "Futai Furniture" },
    offers: {
      "@type": "Offer",
      url: `${SITE_URL}/product/${product.sku}`,
      // Pricing is hidden storefront-wide (quote-only model) — no price field.
      availability:
        product.stock_status === "in_stock"
          ? "https://schema.org/InStock"
          : product.stock_status === "on_order"
            ? "https://schema.org/PreOrder"
            : "https://schema.org/OutOfStock",
    },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(productJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />
      <ProductPageClient product={product} related={related} family={family} category={category} pageContent={pageContent} />
    </>
  );
}
