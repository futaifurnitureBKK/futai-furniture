import { AllProductsPageClient } from "@/components/storefront/AllProductsPageClient";
import { getProducts } from "@/lib/products";

export const metadata = {
  title: "สินค้าทั้งหมด | Futai Furniture",
  description: "รวมสินค้าทั้งหมดของฟูไท่ เฟอร์นิเจอร์",
};

export const revalidate = 0;

export default async function AllProductsPage() {
  const products = await getProducts();
  return <AllProductsPageClient products={products} />;
}
