import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/server";
import { isAdminRequest } from "@/lib/admin-auth";
import { fetchAllRows } from "@/lib/supabase/paginate";

export async function GET(req: NextRequest) {
  if (!(await isAdminRequest(req))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const db = supabaseAdmin();
  const { data, error } = await fetchAllRows((from, to) =>
    db
      .from("orders")
      .select("*, customer:customers(*), items:order_items(*)")
      .order("created_at", { ascending: false })
      .range(from, to)
  );
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
  return NextResponse.json({ orders: data });
}
