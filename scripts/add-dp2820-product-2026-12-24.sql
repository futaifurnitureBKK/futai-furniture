-- Adds DP2820 ("โต๊ะพาร์ทิชั่น 2 ที่นั่ง" / 2-seat partition desk) to the real
-- storefront catalog (products table). It already exists as a warehouse
-- inventory row (stock_products, from container-2026-11-23-import.sql) with
-- a real size — 2820*1420*1100MM — and a real photo already in this repo at
-- public/stock-demo/container-2026-11-23-DP2820.jpg, but it never had its
-- own catalog/product page.
--
-- Tags both DP1420 and DP2820 with a shared "ซีรีส์พาร์ทิชั่น DP" tag so the
-- storefront can show them as a switchable family (see
-- ProductPageClient.tsx) — a real, admin-editable link between two real
-- products, not a fabricated multi-SKU config picker. (There is no
-- DP2820-X2 / 4-seat SKU in the system — that was invented in a reference
-- file with no real counterpart here, so it's only mentioned as a one-line
-- suggestion text, never as a selectable product.)
--
-- No price given anywhere for DP2820 — left null, same as every product
-- here (storefront is quote-only, price is never shown regardless).
--
-- Guarded with "where not exists" / duplicate-tag check since this hasn't
-- been run before.

insert into products (sku, name_th, name_en, name_zh, category_slug, description_th, dimensions, price, images, tags, is_active)
select 'DP2820', 'โต๊ะพาร์ทิชั่น 2 ที่นั่ง', '2-Seat Partition Desk', '屏风办公桌 2人位',
  'workstation', '', '2820*1420*1100MM', null, '{"/stock-demo/container-2026-11-23-DP2820.jpg"}',
  '{"ซีรีส์พาร์ทิชั่น DP"}', true
where not exists (select 1 from products where sku = 'DP2820');

update products
set tags = array_append(tags, 'ซีรีส์พาร์ทิชั่น DP')
where sku = 'DP1420' and not ('ซีรีส์พาร์ทิชั่น DP' = any(tags));
