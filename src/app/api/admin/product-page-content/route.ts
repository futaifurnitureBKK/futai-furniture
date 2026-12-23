import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/server";
import { isAdminRequest } from "@/lib/admin-auth";
import { translateToEnZh } from "@/lib/translate";
import { logActivity } from "@/lib/activity-log";
import { getProductPageContent } from "@/lib/products";

export async function GET(req: NextRequest) {
  if (!(await isAdminRequest(req))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const content = await getProductPageContent();
  return NextResponse.json({ content });
}

export async function PATCH(req: NextRequest) {
  if (!(await isAdminRequest(req))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const body = await req.json();
  const db = supabaseAdmin();

  const shipping_th: string = body.shipping_th ?? "";
  const warranty_th: string = body.warranty_th ?? "";
  const returns_th: string = body.returns_th ?? "";

  // Admin only types the Thai text — same auto-translate-on-save pattern as
  // product name/description, so EN/ZH always stay in sync with it.
  let translationFailed = false;
  async function translateOrFallback(text: string): Promise<{ en: string; zh: string }> {
    try {
      return await translateToEnZh(text, false);
    } catch (err) {
      translationFailed = true;
      console.warn("Translation failed, falling back to Thai text:", err);
      return { en: text, zh: text };
    }
  }

  const [shipping, warranty, returns] = await Promise.all([
    translateOrFallback(shipping_th),
    translateOrFallback(warranty_th),
    translateOrFallback(returns_th),
  ]);

  const { data, error } = await db
    .from("product_page_content")
    .upsert({
      id: 1,
      shipping_th,
      shipping_en: shipping.en,
      shipping_zh: shipping.zh,
      warranty_th,
      warranty_en: warranty.en,
      warranty_zh: warranty.zh,
      returns_th,
      returns_en: returns.en,
      returns_zh: returns.zh,
      updated_at: new Date().toISOString(),
    })
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
  await logActivity(req, {
    action: "update",
    entityType: "product_page_content",
    entityId: 1,
    summary: "แก้ไขข้อความการจัดส่ง/รับประกัน/คืนสินค้า บนหน้าสินค้า",
  });
  return NextResponse.json({ content: data, translationFailed });
}
