import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/server";
import { isAdminRequest } from "@/lib/admin-auth";
import { logActivity } from "@/lib/activity-log";

const PLATFORMS = ["fb", "ig", "tk", "xiaohongshu", "douyin"];

export async function GET(req: NextRequest) {
  if (!(await isAdminRequest(req))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const date = req.nextUrl.searchParams.get("date");
  const from = req.nextUrl.searchParams.get("from");
  const to = req.nextUrl.searchParams.get("to");
  if (!date && !(from && to)) {
    return NextResponse.json({ error: "date or from/to is required" }, { status: 400 });
  }
  const db = supabaseAdmin();
  let query = db.from("content_tracking_posts").select("*");
  query = from && to ? query.gte("post_date", from).lte("post_date", to) : query.eq("post_date", date as string);
  const { data, error } = await query;
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
  return NextResponse.json({ posts: data });
}

// Adds one photo to this employee/platform/day's cell — creates the row
// (starting with just this photo) if today's cell doesn't exist yet,
// otherwise appends to whatever photos are already there. Alternatively,
// pass post_url instead of image_url to mark the cell done by pasting the
// post's own link rather than uploading a screenshot — this replaces
// whatever link was there before (a cell has at most one link).
export async function POST(req: NextRequest) {
  if (!(await isAdminRequest(req))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const body = await req.json();
  const employeeId = Number(body.employee_id);
  const platform = String(body.platform || "");
  const postDate = String(body.post_date || "");
  const imageUrl = body.image_url ? String(body.image_url) : "";
  const postUrl = body.post_url ? String(body.post_url) : "";
  if (!employeeId || !PLATFORMS.includes(platform) || !postDate || (!imageUrl && !postUrl)) {
    return NextResponse.json(
      { error: "employee_id, platform, post_date, and either image_url or post_url are required" },
      { status: 400 }
    );
  }

  const db = supabaseAdmin();
  const { data: existing } = await db
    .from("content_tracking_posts")
    .select("id, image_urls")
    .eq("employee_id", employeeId)
    .eq("platform", platform)
    .eq("post_date", postDate)
    .maybeSingle();

  if (existing) {
    const update: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (imageUrl) update.image_urls = [...(existing.image_urls || []), imageUrl];
    if (postUrl) {
      update.post_url = postUrl;
      update.status = "posted";
    }
    const { data, error } = await db
      .from("content_tracking_posts")
      .update(update)
      .eq("id", existing.id)
      .select()
      .single();
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    await logActivity(req, {
      action: "update",
      entityType: "content_tracking_post",
      entityId: data.id,
      summary: postUrl
        ? `แปะลิงก์โพสต์ ${platform} วันที่ ${postDate} (employee #${employeeId})`
        : `เพิ่มรูปโพสต์ ${platform} วันที่ ${postDate} (employee #${employeeId})`,
    });
    return NextResponse.json({ post: data });
  }

  const insert: Record<string, unknown> = {
    employee_id: employeeId,
    platform,
    post_date: postDate,
    image_urls: imageUrl ? [imageUrl] : [],
  };
  if (postUrl) {
    insert.post_url = postUrl;
    insert.status = "posted";
  }
  const { data, error } = await db.from("content_tracking_posts").insert(insert).select().single();
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
  await logActivity(req, {
    action: "create",
    entityType: "content_tracking_post",
    entityId: data.id,
    summary: postUrl
      ? `แปะลิงก์โพสต์ใหม่ ${platform} วันที่ ${postDate} (employee #${employeeId})`
      : `เพิ่มโพสต์ใหม่ ${platform} วันที่ ${postDate} (employee #${employeeId})`,
  });
  return NextResponse.json({ post: data });
}
