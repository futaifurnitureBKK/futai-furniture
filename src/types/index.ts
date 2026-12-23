export type StockStatus = "in_stock" | "out_of_stock" | "on_order";
export type OrderStatus =
  | "pending"
  | "confirmed"
  | "preparing"
  | "shipped"
  | "delivered"
  | "cancelled";
export type QuoteStatus = "pending" | "quoted" | "converted" | "archived";
export type DeliveryMethod = "pickup" | "delivery";

export type LeadChannel = "facebook" | "shopee" | "tiktok" | "line" | "referral" | "walkin" | "other";
export type LeadSegment = "b2b" | "b2c";
export type LeadStatus =
  | "new"
  | "followed_1"
  | "followed_2plus"
  | "engaged"
  | "quoted"
  | "converted"
  | "lost";
export type LeadContactMethod = "line" | "phone" | "email" | "messenger" | "wechat";
export type YesNoUnknown = "yes" | "no" | "unknown";

export interface Lead {
  id: number;
  lead_date: string;
  customer_id: string | null;
  customer_name: string;
  profile_image_url: string | null;
  address: string | null;
  channel: LeadChannel;
  segment: LeadSegment;
  sku: string | null;
  status: LeadStatus;
  contact_method: LeadContactMethod | null;
  contact_id: string | null;
  customer_details: string | null;
  notes: string;
  phone_contacted: YesNoUnknown;
  has_office_plan: YesNoUnknown;
  will_visit_showroom: YesNoUnknown;
  needed_by_date: string | null;
  next_followup_date: string | null;
  deal_value: number | null;
  paid_pct: number | null;
  lost_reason: string | null;
  owner: string | null;
  source_quote_id: number | null;
  converted_at: string | null;
  created_at: string;
  updated_at: string;
}

export type SavedQuoteDocType = "quotation" | "invoice" | "delivery_note";
export type SavedQuoteLangMode = "th-en-zh" | "th-en" | "th-zh";
export type SavedQuoteStatus = "in_progress" | "confirmed" | "awaiting_shipment" | "completed" | "shipped_unpaid" | "needs_followup";
export type SavedQuoteChannel = "facebook" | "shopee" | "tiktok" | "other";
export type PaymentMethod = "cash" | "transfer" | "credit_card" | "cheque" | "alipay" | "wechat" | "other";
export type PaymentType = "deposit" | "additional" | "full" | "remaining_balance" | "other";

export interface SavedQuotePayment {
  id: number;
  quote_id: number;
  paid_date: string;
  amount: number;
  percent: number | null;
  payment_type: PaymentType;
  method: PaymentMethod;
  slip_url: string | null;
  note: string | null;
  created_at: string;
}

export interface SavedQuoteItem {
  // Assigned once when the line is first created and kept for the life of
  // the quote (never regenerated on edit) — Daily Export's "pull from
  // quotation" uses it to track how much of this exact line has shipped.
  // Older quotes saved before this field existed won't have it yet; it
  // gets backfilled the first time such a quote is read or re-saved.
  item_id?: string;
  // Set when picked from the Main Stock picker in quote-builder — points at
  // the exact stock_variants row, so Daily Export's "pull from quotation"
  // can deduct it directly instead of guessing a match from sku/size text.
  // Absent for older quotes and for lines typed in by hand.
  stock_variant_id?: number | null;
  name: string;
  sku: string;
  size: string;
  qty: number;
  unitPrice: number;
  remark: string;
  remarkImage?: string | null;
  image: string | null;
  seats?: number;
  baseUnitPrice?: number;
  // Only used on delivery notes (e.g. "ชุด", "ตัว", "กล่อง") — shown instead
  // of unit price/seats, since a delivery note doesn't carry pricing.
  unit?: string;
}

export interface SavedQuote {
  id: number;
  doc_type: SavedQuoteDocType;
  // Set once at creation and never changed afterward — lets the quotation
  // (or delivery-note) list still show a document that got converted to a
  // different doc_type later, instead of it silently disappearing.
  original_doc_type: SavedQuoteDocType;
  doc_no: string;
  status: SavedQuoteStatus;
  archived: boolean;
  channel: SavedQuoteChannel;
  lang_mode: SavedQuoteLangMode;
  doc_date: string;
  customer_name: string;
  customer_address: string;
  customer_tax_id: string;
  shipping_address: string;
  shipping_date: string | null;
  contact_person: string;
  contact_phone: string;
  salesperson: string | null;
  notes: string;
  terms_text: string | null;
  discount_pct: number;
  vat_pct: number;
  deposit_pct: number;
  items: SavedQuoteItem[];
  created_at: string;
  updated_at: string;
}

export interface Category {
  id: string;
  slug: string;
  name_th: string;
  name_en: string;
  name_zh: string;
  banner_url: string;
  description_th: string;
  description_en: string;
  description_zh: string;
  sort_order: number;
  product_count?: number;
}

export interface ColorVariant {
  label_th: string;
  label_en: string;
  label_zh: string;
  hex: string;
  images: string[];
}

export interface SeatVariant {
  seats: number;
  size: string;
  images: string[];
}

export interface OrientationVariant {
  label_th: string;
  label_en: string;
  label_zh: string;
  images: string[];
}

export interface SizeVariant {
  size: string;
  images: string[];
}

export interface Product {
  id: string;
  sku: string;
  name_th: string;
  name_en: string;
  name_zh: string;
  category_id: string;
  category_slug: string;
  description_th: string;
  description_en: string;
  description_zh: string;
  dimensions: string;
  price: number | null;
  stock_status: StockStatus;
  images: string[];
  tags: string[];
  color_variants?: ColorVariant[];
  seat_variants?: SeatVariant[];
  orientation_variants?: OrientationVariant[];
  size_variants?: SizeVariant[];
  is_featured: boolean;
  is_active: boolean;
  view_count: number;
  created_at: string;
  updated_at: string;
}

export interface Customer {
  id: string;
  name: string;
  company: string;
  phone: string;
  email: string;
  line_id: string;
  address: string;
  created_at: string;
}

export interface OrderItem {
  id: string;
  order_id: string;
  product_id: string;
  sku: string;
  name_snapshot: string;
  quantity: number;
  price_snapshot: number | null;
}

export interface Order {
  id: string;
  order_number: string;
  customer_id: string;
  customer?: Customer;
  items?: OrderItem[];
  status: OrderStatus;
  total: number | null;
  delivery_method: DeliveryMethod;
  notes: string;
  created_at: string;
  updated_at: string;
}

export interface QuoteRequest {
  id: string;
  product_sku: string;
  product_name_snapshot: string;
  name: string;
  company: string;
  phone: string;
  email: string;
  line_id: string;
  quantity: number;
  message: string;
  status: QuoteStatus;
  created_at: string;
}

export interface CartItemColor {
  label_th: string;
  label_en: string;
  label_zh: string;
  hex: string;
}

export interface CartItem {
  product: Product;
  quantity: number;
  color?: CartItemColor;
  seats?: number;
}

export interface QuoteFormValues {
  name: string;
  company: string;
  phone: string;
  email: string;
  line_id: string;
  quantity: number;
  message: string;
}

export interface DailySalesRow {
  id: number;
  sale_date: string;
  sort_order: number;
  sku: string;
  image_url: string | null;
  size_text: string;
  unit_price: number;
  qty: number;
  remark: string;
  customer_name: string;
  customer_phone: string;
  salesperson: string | null;
  po_no: string;
  source_quote_id: number | null;
  from_reserved: boolean;
  stock_variant_id: number | null;
  stock_deducted_qty: number;
  stock_deducted_field: "available" | "reserved";
  created_at: string;
  updated_at: string;
}

export interface DailyShippingRow {
  id: number;
  ship_date: string;
  sort_order: number;
  sku: string;
  image_url: string | null;
  size_text: string;
  qty: number;
  remark: string;
  customer_name: string;
  salesperson: string | null;
  po_no: string;
  consignee: string;
  phone: string;
  source_quote_id: number | null;
  stock_variant_id: number | null;
  stock_deducted_qty: number;
  stock_deducted_field: "available" | "reserved";
  created_at: string;
  updated_at: string;
}

export type AdPlatform = "facebook" | "tiktok" | "ig" | "shopee" | "other";

export interface AdSpend {
  date: string;
  owner: string;
  platform: AdPlatform;
  amount: number;
  updated_at: string;
}

// A document built specifically to deduct StockDEMO — every row points at
// one exact stock_variants row (picked explicitly, never guessed from a
// typed SKU), so there's never ambiguity about which size was taken out.
export type DailyExportChannel = "shopee" | "tiktok" | "storefront" | "b2b";

export interface DailyExportRow {
  id: number;
  export_date: string;
  sort_order: number;
  stock_variant_id: number;
  sku: string;
  size_text: string;
  image_url: string | null;
  qty: number;
  unit_price: number;
  discount_pct: number;
  channel: DailyExportChannel | null;
  remark: string;
  customer_name: string;
  salesperson: string | null;
  po_no: string;
  stock_deducted_qty: number;
  stock_deducted_field: "available" | "reserved";
  quotation_id: number | null;
  quotation_item_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface CheckoutFormValues {
  name: string;
  company: string;
  phone: string;
  email: string;
  line_id: string;
  address: string;
  delivery_method: DeliveryMethod;
  notes: string;
}
