// Column allow-lists shared by the /api/admin/stock routes.

export const PRODUCT_FIELDS = [
  "code",
  "category",
  "image_url",
  "description",
  "color",
  "material",
  "boxes_per_item",
  "archived",
  "in_showroom",
  "show_on_website",
  "made_to_order",
  "shared_stock",
  "image_urls",
  "sort_order",
] as const;
// shared_available_modules / shared_reserved_modules / shared_defective_modules
// are deliberately NOT here — they must only ever change through the
// adjust_shared_stock_modules() SQL function, never a raw PATCH, so the
// synced per-variant available/reserved/defective cache can't drift out of
// sync with the real pool.

export const VARIANT_FIELDS = [
  "code",
  "label",
  "size_text",
  "width_mm",
  "depth_mm",
  "height_mm",
  "is_round",
  "price",
  "note",
  "available",
  "reserved",
  "defective",
  "unit_factor",
  "reorder_point",
  "location",
  "eta",
  "batch_no",
  "landed_cost",
  "stock_note",
  "tracked",
  "archived",
  "image_urls",
] as const;

// Numeric stock columns whose every change is written to stock_movements.
export const TRACKED_MOVEMENT_FIELDS = ["available", "reserved", "defective"] as const;

export function pick<T extends readonly string[]>(body: Record<string, unknown>, fields: T) {
  const out: Record<string, unknown> = {};
  for (const f of fields) if (f in body) out[f] = body[f];
  return out;
}
