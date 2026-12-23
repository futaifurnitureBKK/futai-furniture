import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/server";

// Public, unauthenticated endpoint for the storefront's "/all-products" page.
//
// stock_products/stock_variants have RLS enabled with no public policies
// (they're an internal inventory system — cost, warehouse location, etc.
// live there too), so a public route can't use the anon-key `supabaseServer`
// client. We use the service-role `supabaseAdmin` client instead, but —
// unlike every other call site — NOT behind an admin-auth check, since this
// route is meant to be hit by anonymous site visitors. What keeps this safe
// is that the `.select()` below only ever names non-sensitive columns
// (code, photo, size label) and the query is always scoped to
// show_on_website = true, archived = false: nothing this route returns
// depends on who's asking.
export async function GET() {
  const db = supabaseAdmin();
  const { data, error } = await db
    .from("stock_products")
    .select("code, description, image_url, image_urls, stock_variants(size_text, archived)")
    .eq("show_on_website", true)
    .eq("archived", false)
    .order("sort_order", { ascending: true });
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  const products = (data ?? []).map((p) => ({
    code: p.code,
    description: p.description,
    image_url: p.image_url,
    image_urls: p.image_urls,
    sizes: (p.stock_variants ?? [])
      .filter((v) => !v.archived && v.size_text)
      .map((v) => v.size_text),
  }));

  return NextResponse.json({ products });
}
