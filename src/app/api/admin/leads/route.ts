import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/server";
import { isAdminRequest } from "@/lib/admin-auth";
import { logActivity } from "@/lib/activity-log";

export async function GET(req: NextRequest) {
  if (!(await isAdminRequest(req))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const db = supabaseAdmin();
  // Supabase/PostgREST caps a single request at 1000 rows, so page through
  // everything instead of silently truncating to the most recent 1000 leads.
  const pageSize = 1000;
  const leads: Record<string, unknown>[] = [];
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await db
      .from("leads")
      .select("*")
      .order("lead_date", { ascending: false })
      .range(from, from + pageSize - 1);
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    leads.push(...data);
    if (data.length < pageSize) break;
  }
  return NextResponse.json({ leads });
}

export async function POST(req: NextRequest) {
  if (!(await isAdminRequest(req))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const body = await req.json();

  if (!body.customer_name || !body.channel) {
    return NextResponse.json({ error: "customer_name and channel are required" }, { status: 400 });
  }

  const db = supabaseAdmin();
  const { data, error } = await db
    .from("leads")
    .insert({
      lead_date: body.lead_date || new Date().toISOString().slice(0, 10),
      customer_id: body.customer_id || null,
      customer_name: body.customer_name,
      profile_image_url: body.profile_image_url || null,
      address: body.address || null,
      channel: body.channel,
      segment: body.segment || "b2c",
      sku: body.sku || null,
      status: body.status || "new",
      contact_method: body.contact_method || null,
      contact_id: body.contact_id || null,
      customer_details: body.customer_details || null,
      notes: body.notes || "",
      phone_contacted: body.phone_contacted || "unknown",
      has_office_plan: body.has_office_plan || "unknown",
      will_visit_showroom: body.will_visit_showroom || "unknown",
      needed_by_date: body.needed_by_date || null,
      next_followup_date: body.next_followup_date || null,
      deal_value: body.deal_value ?? null,
      paid_pct: body.paid_pct ?? null,
      owner: body.owner || null,
      source_quote_id: body.source_quote_id ?? null,
    })
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
  await logActivity(req, {
    action: "create",
    entityType: "lead",
    entityId: data.id,
    summary: `เพิ่มลีด ${data.customer_name} (${data.channel}) ผู้ดูแล ${data.owner || "-"}`,
  });
  return NextResponse.json({ lead: data });
}
