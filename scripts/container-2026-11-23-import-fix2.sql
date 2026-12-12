-- แก้ไขรอบ 2 ของ container-2026-11-23-import.sql
-- สาเหตุ: size_text ที่เดาจากคอลัมน์ 规格 ในชีต ไม่ตรงกับที่เก็บจริงในระบบ (ไม่มี "MM" ต่อท้ายบ้าง,
-- ลำดับตัวเลขสลับกันบ้าง, บางรหัสมี row ซ้ำ 2 แถวในขนาดเดียวกัน) ยืนยันด้วย stock_movements log
-- ว่ามีแค่ HY-C1808 กับ JQ-H200 เท่านั้นที่สำเร็จจริงจากรอบแรก
--
-- NXLH66A-42, B2641, WG-2278: ตามคำสั่งผู้ใช้ "เติมแล้วอย่าไปยุ่งกับมัน" — ไม่แตะเลยในไฟล์นี้
-- YN-QC-A1202: ของเดิมมีแค่ไซส์สูง 1050mm, ลูกค้าสั่งไซส์ 750mm ตามชีต — สร้าง variant ใหม่แยก

begin;

-- ========================================================================
-- 1) เติมสต็อกของเดิม (ใช้ size_text จริงที่ยืนยันแล้วจากผลลัพธ์ก่อนหน้า)
-- ========================================================================
with src(code, size_text, qty) as (
  values
    ('QC-C2401',   '2400*1200*750',   5),   -- #1
    ('KY-CSG1201', '1200*400*800',    2),   -- #2
    ('QC-S2001',   '2000*400*2000',   6),   -- #4 + #21
    ('QC-A1503',   '1520*1400*1100MM', 30), -- #13 (ของเดิมมีแค่ไซส์นี้ไซส์เดียว)
    ('QT2401',     '2400*616*1050',   2),   -- #24
    ('HJ-348A',    '',                20),  -- #29
    ('FT-B1201',   '1200*2000',       5)    -- #38 (1.2*2.0M)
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
select variant_id, 'available', old_value, new_value, 'รับเข้าตู้คอนเทนเนอร์ 2026.11.23-fix2'
from upd;

-- แยกต่างหาก: BJ-3148C / B2193W มี 2 แถวขนาดเดียวกัน ใช้ tracked=true แยกแถวที่ใช้งานจริง
with src(code, size_text, qty) as (
  values
    ('BJ-3148C', '575*595*1020', 10), -- #27
    ('B2193W',   '570*510*1080', 38)  -- #30
), upd as (
  update stock_variants v
  set available = v.available + s.qty,
      updated_at = now()
  from src s
  join stock_products p on p.code = s.code
  where v.product_id = p.id and v.size_text = s.size_text and v.tracked = true
  returning v.id as variant_id, (v.available - s.qty) as old_value, v.available as new_value
)
insert into stock_movements (variant_id, field, old_value, new_value, note)
select variant_id, 'available', old_value, new_value, 'รับเข้าตู้คอนเทนเนอร์ 2026.11.23-fix2'
from upd;

-- DZ2802 ของทั่วไป 10 ชิ้น — แยกต่างหากเพราะมีหลาย row ต้องระบุ price ด้วยกันสับสน
with upd as (
  update stock_variants v
  set available = v.available + 10,
      tracked = true,
      updated_at = now()
  from stock_products p
  where v.product_id = p.id and p.code = 'DZ2802' and v.size_text = '2820*1420*1100' and v.price = 14500
  returning v.id as variant_id, (v.available - 10) as old_value, v.available as new_value
)
insert into stock_movements (variant_id, field, old_value, new_value, note)
select variant_id, 'available', old_value, new_value, 'รับเข้าตู้คอนเทนเนอร์ 2026.11.23-fix2 (#10)'
from upd;

-- FLZZ-103: ไซส์ 2400 กว้าง ของเดิมมีอยู่แล้ว (W2400*D1800*H750) — เติม 1
with upd as (
  update stock_variants v
  set available = v.available + 1,
      tracked = true,
      updated_at = now()
  from stock_products p
  where v.product_id = p.id and p.code = 'FLZZ-103' and v.size_text = 'W2400*D1800*H750'
  returning v.id as variant_id, (v.available - 1) as old_value, v.available as new_value
)
insert into stock_movements (variant_id, field, old_value, new_value, note)
select variant_id, 'available', old_value, new_value, 'รับเข้าตู้คอนเทนเนอร์ 2026.11.23-fix2 (#18)'
from upd;

-- FLZZ-103: ไซส์ 2000 กว้าง ไม่เคยมีมาก่อน — สร้าง variant ใหม่ (ตามรูปแบบ W/D/H ของไซส์ที่มีอยู่)
insert into stock_variants (product_id, code, size_text, available, tracked)
select p.id, 'FLZZ-103', 'W2000*D1800*H750', 1, true
from stock_products p
where p.code = 'FLZZ-103'
  and not exists (select 1 from stock_variants v where v.product_id = p.id and v.size_text = 'W2000*D1800*H750');

-- ========================================================================
-- 2) จองของสั่งทำเฉพาะลูกค้า เข้า reserved ของ SKU ที่มีอยู่แล้ว (ไซส์จริงที่ยืนยันแล้ว)
-- ========================================================================
with src(code, size_text, qty) as (
  values
    ('QC-A2401',  '2400*1200*750', 3), -- #5  HONGLIZHIHUI
    ('B-T05',     '2000*1600*750', 1), -- #7  HONGLIZHIHUI
    ('MEIDU-C04', '2200*400*1200', 1), -- #8  HONGLIZHIHUI (ยืนยันแล้วว่า 12000 ในชีตพิมพ์ผิด)
    ('DM-AG1090', '900*400*1090',  8), -- #36 HONGLIZHIHUI
    ('SC1501',    '1500*600*800',  2)  -- #41 เม客户 鸿图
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
select variant_id, 'reserved', old_value, new_value, 'จองลูกค้า ตู้คอนเทนเนอร์ 2026.11.23-fix2'
from upd;

-- GT1-WTY-C / SJ9077L: โค้ดเดียวกันมี 2 product คนละ category (ตัวหนึ่งเป็น "sample" โชว์รูม) — เลี่ยง sample
with src(code, size_text, qty) as (
  values
    ('GT1-WTY-C', '725*650*1190',  1), -- #32 HONGLIZHIHUI
    ('SJ9077L',   '1780*600*820',  5)  -- #33 HONGLIZHIHUI
), upd as (
  update stock_variants v
  set reserved = v.reserved + s.qty,
      tracked = true,
      updated_at = now()
  from src s
  join stock_products p on p.code = s.code and p.category <> 'sample'
  where v.product_id = p.id and v.size_text = s.size_text
  returning v.id as variant_id, (v.reserved - s.qty) as old_value, v.reserved as new_value
)
insert into stock_movements (variant_id, field, old_value, new_value, note)
select variant_id, 'reserved', old_value, new_value, 'จองลูกค้า HONGLIZHIHUI ตู้คอนเทนเนอร์ 2026.11.23-fix2'
from upd;

-- ========================================================================
-- 3) YN-QC-A1202 — สร้างไซส์ 750mm แยกใหม่ตามชีต แล้วจองให้ HONGLIZHIHUI เลย
-- ========================================================================
insert into stock_variants (product_id, code, size_text, reserved, tracked)
select p.id, 'YN-QC-A1202', '1200*600*750', 8, true
from stock_products p
where p.code = 'YN-QC-A1202'
  and not exists (select 1 from stock_variants v where v.product_id = p.id and v.size_text = '1200*600*750');

-- ========================================================================
-- 4) เติม stock_reservations ledger ของรายการที่เพิ่งแก้ (รอบแรก insert ไม่ติดเพราะ join ไม่เจอ)
-- ========================================================================
with src(code, size_text, qty, note) as (
  values
    ('QC-A2401',    '2400*1200*750', 3, 'HONGLIZHIHUI — #5 装柜清单 2026.11.23'),
    ('B-T05',       '2000*1600*750', 1, 'HONGLIZHIHUI — #7 装柜清单 2026.11.23'),
    ('MEIDU-C04',   '2200*400*1200', 1, 'HONGLIZHIHUI — #8 装柜清单 2026.11.23'),
    ('DM-AG1090',   '900*400*1090',  8, 'HONGLIZHIHUI — #36 装柜清单 2026.11.23'),
    ('SC1501',      '1500*600*800',  2, 'ลูกค้า 鸿图 — #41 装柜清单 2026.11.23'),
    ('GT1-WTY-C',   '725*650*1190',  1, 'HONGLIZHIHUI — #32 装柜清单 2026.11.23'),
    ('SJ9077L',     '1780*600*820',  5, 'HONGLIZHIHUI — #33 装柜清单 2026.11.23'),
    ('YN-QC-A1202', '1200*600*750',  8, 'HONGLIZHIHUI — #6 装柜清单 2026.11.23')
)
insert into stock_reservations (product_id, variant_id, qty, note)
select p.id, v.id, s.qty, s.note
from src s
join stock_products p on p.code = s.code and (p.category <> 'sample' or p.category is null)
join stock_variants v on v.product_id = p.id and v.size_text = s.size_text
where not exists (
  select 1 from stock_reservations r where r.variant_id = v.id and r.note = s.note
);

-- ========================================================================
-- 5) ตรวจสอบผลลัพธ์ทั้งหมดของรอบแก้ไขนี้
-- ========================================================================
select p.code, p.category, v.size_text, v.available, v.reserved, v.tracked, v.price
from stock_products p
join stock_variants v on v.product_id = p.id
where p.code in (
  'QC-C2401','KY-CSG1201','QC-S2001','QC-A1503','QT2401','HJ-348A','FT-B1201',
  'BJ-3148C','B2193W','DZ2802','FLZZ-103',
  'QC-A2401','B-T05','MEIDU-C04','DM-AG1090','SC1501','GT1-WTY-C','SJ9077L','YN-QC-A1202'
)
order by p.code, v.size_text;

commit;
