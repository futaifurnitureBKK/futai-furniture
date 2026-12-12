-- แก้ไขรอบ 3: DZ2802 ไซส์ 2820*1420*1100 (price 14500) ยังไม่ได้ +10
-- ลองจับคู่ด้วย size_text แล้วไม่ติดทั้ง fix1/fix2 ทั้งที่ string เหมือนกันทุกตัวอักษรที่มองเห็น
-- (น่าจะมีอักขระแอบแฝง เช่น ช่องว่าง ปนอยู่) รอบนี้จับคู่ด้วย code + price แทน เพราะราคา 14500
-- มีแถวเดียวในกลุ่ม DZ2802 (แถวอื่นเป็น null/7250/29000)

begin;

with upd as (
  update stock_variants v
  set available = v.available + 10,
      updated_at = now()
  from stock_products p
  where v.product_id = p.id and p.code = 'DZ2802' and v.price = 14500
  returning v.id as variant_id, (v.available - 10) as old_value, v.available as new_value
)
insert into stock_movements (variant_id, field, old_value, new_value, note)
select variant_id, 'available', old_value, new_value, 'รับเข้าตู้คอนเทนเนอร์ 2026.11.23-fix3 (#10)'
from upd;

select p.code, v.size_text, v.available, v.price
from stock_products p join stock_variants v on v.product_id = p.id
where p.code = 'DZ2802'
order by v.price;

commit;
