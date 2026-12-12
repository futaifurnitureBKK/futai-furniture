-- นำเข้าของจากตู้คอนเทนเนอร์ 2026.11.23 (柜号 OOCU7142184 / ซีล SYA5890613)
-- ที่มา: 装柜清单2026.11.23(1)(1).xlsx คอลัมน์ "state for claude" (ไม่ได้แก้ไฟล์ xlsx นี้)
--
-- สมมติฐาน/จุดที่ควรตรวจสอบ:
--  - "เติมแล้ว" = เติมสต็อกของเดิม → ใช้ available = available + qty (บวกเพิ่ม ไม่ทับค่าเดิม) จับคู่ด้วย code+size_text
--  - "ใหม่"/"เพิ่มสินค้าใหม่" = สร้างสินค้าใหม่ ยังไม่ใส่ราคา/หมวดหมู่ (ไปเติมเองทีหลังในหน้า Stock)
--    -> ตราบใดที่ยังไม่มีราคา ของกลุ่มนี้จะขึ้นในแท็บ "สั่งทำ/Custom/定制" ไปก่อนโดยอัตโนมัติ (ตาม logic เดิมของหน้า)
--  - "เพิ่มในสั่งทำ" = ของจองเฉพาะลูกค้า (ตามช่อง 备注) → ลง reserved ไม่ลง available + บันทึกลง stock_reservations
--  - "เพิ่มหัวข้ออะไหล่ขึ้นมา หน้า stock" = เพิ่มหมวด "spare-parts/อะไหล่" แล้ว (แก้ src/data/stock-demo.json ไปแล้วนอก SQL นี้)
--    ของ 4 รายการนี้ลงเป็นสินค้าใหม่ในหมวดนั้นเลย
--  - รายการที่ 11 (配件 侧屏风 6 ชิ้น) สร้างเป็นสินค้าของตัวเองไว้ก่อน ยังไม่ผูก component_variant_id กับ DZ2802
--    เพราะจำนวน 6 ชิ้น กับเก้าอี้ชุด 10 ชุด หารไม่ลงตัว — ต้องถามอัตราส่วนต่อชุดก่อนค่อยผูกอัตโนมัติ
--  - MEIDU-C04 ขนาด 2200*400*12000MM คัดลอกมาตรงตามชีต (12000mm ดูน่าจะเป็น 1200mm พิมพ์ผิด แต่ไม่ได้แก้เอง)
--  - NXLH66A-42 ไม่เจอใน local reference (src/data/stock-demo.json ที่อัปเดตล่าสุด 14 พ.ย.) แต่เชื่อ tag "เติมแล้ว"
--    ของจริงในระบบสด — ให้ตรวจผลตรวจสอบท้ายสคริปต์เพื่อยืนยัน
--
-- รันทั้งไฟล์นี้ใน Supabase SQL Editor ครั้งเดียว แล้วดูผลลัพธ์ตรวจสอบท้ายสุดก่อน commit จะยืนยันจริง

begin;

-- ========================================================================
-- 1) เติมสต็อกของเดิม (เติมแล้ว) — จับคู่ด้วย code + size_text แล้วบวกจำนวนเข้า available
-- ========================================================================
with src(code, size_text, qty) as (
  values
    ('QC-C2401',   '2400*1200*750MM', 5),   -- #1
    ('KY-CSG1201', '1200*400*800MM',  2),   -- #2
    ('QC-S2001',   '2000*400*2000MM', 6),   -- #4 + #21 (5+1)
    ('QC-A1503',   '1500*1400*1100MM', 30), -- #13
    ('FLZZ-103',   '2400*1800*750MM', 1),   -- #18
    ('FLZZ-103',   '2000*1800*750MM', 1),   -- #19
    ('NXLH66A-42', '4200*1500*750MM', 2),   -- #23
    ('QT2401',     '2400*616*1050MM', 2),   -- #24
    ('BJ-3148C',   '常规',            10),  -- #27
    ('HJ-348A',    '600*600*1140',    20),  -- #29
    ('B2193W',     '',                38),  -- #30
    ('B2641',      '',                2),   -- #31 (样板办公椅)
    ('HY-C1808',   '1.8M',            5),   -- #37
    ('FT-B1201',   '1.2*2.0M',        5),   -- #38
    ('WG-2278',    '2000*800*750MM',  4),   -- #39 (ชุดโต๊ะ+เก้าอี้ 1+5)
    ('JQ-H200',    '2000*600*2000',   48)   -- #40
), upd as (
  update stock_variants v
  set available = v.available + s.qty,
      tracked = true,
      updated_at = now()
  from src s
  join stock_products p on p.code = s.code
  where v.product_id = p.id and v.size_text = s.size_text
  returning v.id as variant_id, (v.available - s.qty) as old_value, v.available as new_value
)
insert into stock_movements (variant_id, field, old_value, new_value, note)
select variant_id, 'available', old_value, new_value, 'รับเข้าตู้คอนเทนเนอร์ 2026.11.23 (ซีล SYA5890613)'
from upd;

-- ========================================================================
-- 2) สินค้าใหม่ทั่วไป (ใหม่ / เพิ่มสินค้าใหม่) — ยังไม่ใส่ราคา/หมวดหมู่
-- ========================================================================

-- #3 衣柜 MC-LY1608 浩鸿楠木+白色
with new_prod as (
  insert into stock_products (code, description, boxes_per_item)
  select 'MC-LY1608', 'ตู้เสื้อผ้า 衣柜 - 浩鸿楠木+白色', 2
  where not exists (select 1 from stock_products where code = 'MC-LY1608')
  returning id
)
insert into stock_variants (product_id, code, size_text, available, tracked)
select id, 'MC-LY1608', '800*500*2000MM', 10, true from new_prod;

-- #10 屏风办公桌 2人位 DZ2802 (供应商: 迪兆) — ตัวหลัก
with new_prod as (
  insert into stock_products (code, description, boxes_per_item)
  select 'DZ2802', 'โต๊ะพาร์ทิชั่น 2 ที่นั่ง 屏风办公桌 2人位 (供应商: 迪兆)', 4
  where not exists (select 1 from stock_products where code = 'DZ2802')
  returning id
)
insert into stock_variants (product_id, code, size_text, available, tracked)
select id, 'DZ2802', '2820*1420*1100MM', 10, true from new_prod;

-- #14 屏风办公桌 4人位 DP2460
with new_prod as (
  insert into stock_products (code, description, boxes_per_item)
  select 'DP2460', 'โต๊ะพาร์ทิชั่น 4 ที่นั่ง 屏风办公桌 4人位', 9
  where not exists (select 1 from stock_products where code = 'DP2460')
  returning id
)
insert into stock_variants (product_id, code, size_text, available, tracked)
select id, 'DP2460', '2460*1220*1100MM', 5, true from new_prod;

-- #15 屏风办公桌 2人位 DP2820
with new_prod as (
  insert into stock_products (code, description, boxes_per_item)
  select 'DP2820', 'โต๊ะพาร์ทิชั่น 2 ที่นั่ง 屏风办公桌 2人位', 3
  where not exists (select 1 from stock_products where code = 'DP2820')
  returning id
)
insert into stock_variants (product_id, code, size_text, available, tracked)
select id, 'DP2820', '2820*1420*1100MM', 10, true from new_prod;

-- #16 屏风办公桌 单人位 DP1420
with new_prod as (
  insert into stock_products (code, description, boxes_per_item)
  select 'DP1420', 'โต๊ะพาร์ทิชั่น เดี่ยว 屏风办公桌 单人位', 4
  where not exists (select 1 from stock_products where code = 'DP1420')
  returning id
)
insert into stock_variants (product_id, code, size_text, available, tracked)
select id, 'DP1420', '1420*1420*1100MM', 10, true from new_prod;

-- #35 饭堂餐桌 ML02048
with new_prod as (
  insert into stock_products (code, description)
  select 'ML02048', 'โต๊ะอาหารโรงอาหาร 饭堂餐桌'
  where not exists (select 1 from stock_products where code = 'ML02048')
  returning id
)
insert into stock_variants (product_id, code, size_text, available, tracked)
select id, 'ML02048', '1200*600*750MM', 4, true from new_prod;

-- ========================================================================
-- 3) สินค้าใหม่ที่เป็นของสั่งทำเฉพาะลูกค้า (เพิ่มในสั่งทำ แต่ไม่เคยมี SKU นี้มาก่อน)
--    ลงเป็น reserved ทันที (ไม่ลง available) + made_to_order = true
-- ========================================================================

-- #7 办公桌 B-T05 — ลูกค้า HONGLIZHIHUI
with new_prod as (
  insert into stock_products (code, description, boxes_per_item, made_to_order)
  select 'B-T05', 'โต๊ะทำงาน 办公桌 (สั่งทำ: HONGLIZHIHUI)', 4, true
  where not exists (select 1 from stock_products where code = 'B-T05')
  returning id
)
insert into stock_variants (product_id, code, size_text, reserved, tracked)
select id, 'B-T05', '2000*1600*750MM', 1, true from new_prod;

-- #8 文件柜 MEIDU-C04 — ลูกค้า HONGLIZHIHUI (ขนาดคัดลอกตามชีต ดูเหมือนพิมพ์ผิด 12000mm)
with new_prod as (
  insert into stock_products (code, description, boxes_per_item, made_to_order)
  select 'MEIDU-C04', 'ตู้เอกสาร 文件柜 (สั่งทำ: HONGLIZHIHUI)', 3, true
  where not exists (select 1 from stock_products where code = 'MEIDU-C04')
  returning id
)
insert into stock_variants (product_id, code, size_text, reserved, tracked)
select id, 'MEIDU-C04', '2200*400*12000MM', 1, true from new_prod;

-- #20 办公桌 QC-D1601 — ลูกค้า "肥仔" (1.6米办公桌)
with new_prod as (
  insert into stock_products (code, description, boxes_per_item, made_to_order)
  select 'QC-D1601', 'โต๊ะทำงาน 办公桌 (สั่งทำ: ลูกค้า "肥仔")', 3, true
  where not exists (select 1 from stock_products where code = 'QC-D1601')
  returning id
)
insert into stock_variants (product_id, code, size_text, reserved, tracked)
select id, 'QC-D1601', '1600*1600*750MM', 1, true from new_prod;

-- #26 沙发 BJ-6318 (1+3) — ลูกค้า 小英
with new_prod as (
  insert into stock_products (code, description, made_to_order)
  select 'BJ-6318', 'โซฟา 沙发 1+3 (供应商: 豪强, สั่งทำ: ลูกค้า 小英)', true
  where not exists (select 1 from stock_products where code = 'BJ-6318')
  returning id
)
insert into stock_variants (product_id, code, size_text, reserved, tracked)
select id, 'BJ-6318', '1+3', 1, true from new_prod;

-- #34 饭堂餐桌椅 OM-001 — ลูกค้า 因拜
with new_prod as (
  insert into stock_products (code, description, made_to_order)
  select 'OM-001', 'ชุดโต๊ะเก้าอี้โรงอาหาร 饭堂餐桌椅 (供应商: 宝格玛, สั่งทำ: ลูกค้า 因拜)', true
  where not exists (select 1 from stock_products where code = 'OM-001')
  returning id
)
insert into stock_variants (product_id, code, size_text, reserved, tracked)
select id, 'OM-001', '', 8, true from new_prod;

-- #36 文件柜 DM-AG1090 — ลูกค้า HONGLIZHIHUI
with new_prod as (
  insert into stock_products (code, description, made_to_order)
  select 'DM-AG1090', 'ตู้เอกสาร 文件柜 (供应商: 德美, สั่งทำ: HONGLIZHIHUI)', true
  where not exists (select 1 from stock_products where code = 'DM-AG1090')
  returning id
)
insert into stock_variants (product_id, code, size_text, reserved, tracked)
select id, 'DM-AG1090', '1090*900*400MM', 8, true from new_prod;

-- #41 不锈钢水槽 SC1501 — ลูกค้า 鸿图
with new_prod as (
  insert into stock_products (code, description, made_to_order)
  select 'SC1501', 'อ่างสแตนเลส 不锈钢水槽 (สั่งทำ: ลูกค้า 鸿图)', true
  where not exists (select 1 from stock_products where code = 'SC1501')
  returning id
)
insert into stock_variants (product_id, code, size_text, reserved, tracked)
select id, 'SC1501', '', 2, true from new_prod;

-- #22 补台面 (ไม่มีรหัสในชีต ตั้งรหัสเองเพื่ออ้างอิง) — ลูกค้า 梁小姐
with new_prod as (
  insert into stock_products (code, description, made_to_order)
  select 'SP-TOPPATCH-LIANG', 'แผ่นปะหน้าโต๊ะ 补台面 (สั่งทำ: ลูกค้า 梁小姐)', true
  where not exists (select 1 from stock_products where code = 'SP-TOPPATCH-LIANG')
  returning id
)
insert into stock_variants (product_id, code, size_text, reserved, tracked)
select id, 'SP-TOPPATCH-LIANG', '', 1, true from new_prod;

-- ========================================================================
-- 4) #12 DZ2802 ขนาดสั่งทำพิเศษ — ลูกค้า HONGLIZHIHUI (ผูกกับสินค้า DZ2802 จากข้อ 2)
-- ========================================================================
insert into stock_variants (product_id, code, size_text, reserved, tracked)
select p.id, 'DZ2802', '1420*1220*1100MM', 21, true
from stock_products p
where p.code = 'DZ2802'
  and not exists (
    select 1 from stock_variants v where v.product_id = p.id and v.size_text = '1420*1220*1100MM'
  );

-- ========================================================================
-- 5) ของสั่งทำที่ใช้ SKU เดิมที่มีอยู่แล้ว — บวกเข้า reserved (ไม่ใช่ available)
-- ========================================================================
with src(code, size_text, qty) as (
  values
    ('QC-A2401',    '2400*1200*750MM', 3),  -- #5  HONGLIZHIHUI
    ('YN-QC-A1202', '1200*600*750MM',  8),  -- #6  HONGLIZHIHUI
    ('GT1-WTY-C',   '',                1),  -- #32 HONGLIZHIHUI
    ('SJ9077L',     '',                5)   -- #33 HONGLIZHIHUI
), upd as (
  update stock_variants v
  set reserved = v.reserved + s.qty,
      tracked = true,
      updated_at = now()
  from src s
  join stock_products p on p.code = s.code
  where v.product_id = p.id and v.size_text = s.size_text
  returning v.id as variant_id, (v.reserved - s.qty) as old_value, v.reserved as new_value
)
insert into stock_movements (variant_id, field, old_value, new_value, note)
select variant_id, 'reserved', old_value, new_value, 'จองลูกค้า HONGLIZHIHUI — ตู้คอนเทนเนอร์ 2026.11.23'
from upd;

-- ========================================================================
-- 6) บันทึกรายการจองทั้งหมดลง stock_reservations (ledger แสดงในหน้า Stock)
-- ========================================================================
with src(code, size_text, qty, note) as (
  values
    ('QC-A2401',          '2400*1200*750MM',  3,  'HONGLIZHIHUI — #5 装柜清单 2026.11.23'),
    ('YN-QC-A1202',       '1200*600*750MM',   8,  'HONGLIZHIHUI — #6 装柜清单 2026.11.23'),
    ('B-T05',             '2000*1600*750MM',  1,  'HONGLIZHIHUI — #7 装柜清单 2026.11.23'),
    ('MEIDU-C04',         '2200*400*12000MM', 1,  'HONGLIZHIHUI — #8 装柜清单 2026.11.23'),
    ('DZ2802',            '1420*1220*1100MM', 21, 'HONGLIZHIHUI (ขนาดสั่งทำพิเศษ) — #12 装柜清单 2026.11.23'),
    ('QC-D1601',          '1600*1600*750MM',  1,  'ลูกค้า "肥仔" 1.6米办公桌 — #20 装柜清单 2026.11.23'),
    ('SP-TOPPATCH-LIANG', '',                 1,  'ลูกค้า 梁小姐 补台面 — #22 装柜清单 2026.11.23'),
    ('BJ-6318',           '1+3',              1,  'ลูกค้า 小英 — #26 装柜清单 2026.11.23'),
    ('GT1-WTY-C',         '',                 1,  'HONGLIZHIHUI — #32 装柜清单 2026.11.23'),
    ('SJ9077L',           '',                 5,  'HONGLIZHIHUI — #33 装柜清单 2026.11.23'),
    ('OM-001',            '',                 8,  'ลูกค้า 因拜 — #34 装柜清单 2026.11.23'),
    ('DM-AG1090',         '1090*900*400MM',   8,  'HONGLIZHIHUI — #36 装柜清单 2026.11.23'),
    ('SC1501',            '',                 2,  'ลูกค้า 鸿图 — #41 装柜清单 2026.11.23')
)
insert into stock_reservations (product_id, variant_id, qty, note)
select p.id, v.id, s.qty, s.note
from src s
join stock_products p on p.code = s.code
join stock_variants v on v.product_id = p.id and v.size_text = s.size_text;

-- ========================================================================
-- 7) หมวด "อะไหล่" (spare-parts) — เพิ่ม category ในหน้า Stock แล้วนอก SQL นี้
--    (แก้ src/data/stock-demo.json → categories เพิ่ม key "spare-parts")
-- ========================================================================

-- #9 2.4米改2.8米台面板
insert into stock_products (code, category, description)
select 'SP-240-280-TOP', 'spare-parts', 'แผ่นหน้าโต๊ะดัดแปลง 2.4米改2.8米台面板'
where not exists (select 1 from stock_products where code = 'SP-240-280-TOP');
insert into stock_variants (product_id, code, available, tracked)
select p.id, 'SP-240-280-TOP', 1, true from stock_products p
where p.code = 'SP-240-280-TOP' and not exists (select 1 from stock_variants v where v.product_id = p.id);

-- #17 副柜面板和侧板 (供应商: 芬伦)
insert into stock_products (code, category, description)
select 'SP-SIDECAB-PANEL', 'spare-parts', 'แผ่นหน้า/ข้างตู้ข้าง 副柜面板和侧板 (供应商: 芬伦)'
where not exists (select 1 from stock_products where code = 'SP-SIDECAB-PANEL');
insert into stock_variants (product_id, code, available, tracked)
select p.id, 'SP-SIDECAB-PANEL', 2, true from stock_products p
where p.code = 'SP-SIDECAB-PANEL' and not exists (select 1 from stock_variants v where v.product_id = p.id);

-- #25 财务位玻璃，铝条 (供应商: 中山信达)
insert into stock_products (code, category, description)
select 'SP-GLASS-ALU-FINANCE', 'spare-parts', 'กระจก/คิ้วอลูมิเนียมตำแหน่งการเงิน 财务位玻璃，铝条 (供应商: 中山信达)'
where not exists (select 1 from stock_products where code = 'SP-GLASS-ALU-FINANCE');
insert into stock_variants (product_id, code, available, tracked)
select p.id, 'SP-GLASS-ALU-FINANCE', 2, true from stock_products p
where p.code = 'SP-GLASS-ALU-FINANCE' and not exists (select 1 from stock_variants v where v.product_id = p.id);

-- #28 补扶手皮面板
insert into stock_products (code, category, description)
select 'SP-ARMREST-LEATHER', 'spare-parts', 'แผ่นหนังหุ้มที่วางแขน 补扶手皮面板'
where not exists (select 1 from stock_products where code = 'SP-ARMREST-LEATHER');
insert into stock_variants (product_id, code, available, tracked)
select p.id, 'SP-ARMREST-LEATHER', 1, true from stock_products p
where p.code = 'SP-ARMREST-LEATHER' and not exists (select 1 from stock_variants v where v.product_id = p.id);

-- ========================================================================
-- 8) #11 配件 侧屏风 6 ชิ้น — ยังไม่ผูก component กับ DZ2802 (รอยืนยันอัตราส่วนต่อชุด)
-- ========================================================================
insert into stock_products (code, description)
select 'DZ2802-侧屏风', 'อุปกรณ์เสริมบังข้าง 侧屏风 ของ DZ2802 (ยังไม่ผูก component — รอยืนยันอัตราส่วนต่อชุด)'
where not exists (select 1 from stock_products where code = 'DZ2802-侧屏风');
insert into stock_variants (product_id, code, available, tracked)
select p.id, 'DZ2802-侧屏风', 6, true from stock_products p
where p.code = 'DZ2802-侧屏风' and not exists (select 1 from stock_variants v where v.product_id = p.id);

-- ========================================================================
-- 9) ตรวจสอบ: รายการ "เติมแล้ว"/"เพิ่มในสั่งทำ" (SKU เดิม) ที่หา variant ไม่เจอ (ควรว่างเปล่า)
-- ========================================================================
with expect(code, size_text) as (
  values
    ('QC-C2401','2400*1200*750MM'), ('KY-CSG1201','1200*400*800MM'), ('QC-S2001','2000*400*2000MM'),
    ('QC-A1503','1500*1400*1100MM'), ('FLZZ-103','2400*1800*750MM'), ('FLZZ-103','2000*1800*750MM'),
    ('NXLH66A-42','4200*1500*750MM'), ('QT2401','2400*616*1050MM'), ('BJ-3148C','常规'),
    ('HJ-348A','600*600*1140'), ('B2193W',''), ('B2641',''), ('HY-C1808','1.8M'),
    ('FT-B1201','1.2*2.0M'), ('WG-2278','2000*800*750MM'), ('JQ-H200','2000*600*2000'),
    ('QC-A2401','2400*1200*750MM'), ('YN-QC-A1202','1200*600*750MM'), ('GT1-WTY-C',''), ('SJ9077L','')
)
select e.code, e.size_text, 'ไม่พบ variant ที่ตรงกัน — เช็คการสะกด/size_text ในระบบจริง' as problem
from expect e
where not exists (
  select 1 from stock_products p join stock_variants v on v.product_id = p.id
  where p.code = e.code and v.size_text = e.size_text
);

-- ========================================================================
-- 10) สรุปผลลัพธ์สุดท้ายของทุกสินค้าที่แตะต้องในสคริปต์นี้
-- ========================================================================
select p.code, p.category, p.made_to_order, v.size_text, v.available, v.reserved, v.tracked, v.price
from stock_products p
join stock_variants v on v.product_id = p.id
where p.code in (
  'QC-C2401','KY-CSG1201','QC-S2001','QC-A1503','FLZZ-103','NXLH66A-42','QT2401','BJ-3148C',
  'HJ-348A','B2193W','B2641','HY-C1808','FT-B1201','WG-2278','JQ-H200',
  'MC-LY1608','DZ2802','DP2460','DP2820','DP1420','ML02048',
  'B-T05','MEIDU-C04','QC-D1601','BJ-6318','OM-001','DM-AG1090','SC1501','SP-TOPPATCH-LIANG',
  'QC-A2401','YN-QC-A1202','GT1-WTY-C','SJ9077L',
  'SP-240-280-TOP','SP-SIDECAB-PANEL','SP-GLASS-ALU-FINANCE','SP-ARMREST-LEATHER','DZ2802-侧屏风'
)
order by p.code, v.size_text;

commit;
