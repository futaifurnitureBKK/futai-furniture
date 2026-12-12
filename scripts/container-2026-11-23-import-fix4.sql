-- แก้ไขรอบ 4: #11 配件 侧屏风6件 — เช็คไฟล์ต้นฉบับใหม่แล้ว ช่อง "state for claude" จริงๆ คือ
-- "เพิ่มหัวข้ออะไหล่ขึ้นมา หน้า stock" (เหมือน #9/#17/#25/#28) ไม่ใช่ของผูกกับ DZ2802 ตามที่เข้าใจไว้ก่อนหน้า
-- ย้ายไปอยู่หมวด spare-parts ให้ตรงกับรายการอื่น (ไม่ต้องผูก component_variant_id กับ DZ2802 แล้ว)

begin;

update stock_products
set category = 'spare-parts'
where code = 'DZ2802-侧屏风';

select code, category, description
from stock_products
where code = 'DZ2802-侧屏风';

commit;
