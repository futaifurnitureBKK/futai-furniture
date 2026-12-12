-- ใส่รูปสินค้าใหม่จากตู้คอนเทนเนอร์ 2026.11.23 ที่ดึงออกมาจาก 装柜清单2026.11.23(1)(1).xlsx
-- (ไฟล์รูปอยู่ที่ public/stock-demo/container-2026-11-23-<code>.jpg ใน repo แล้ว ต้อง deploy ก่อนถึงจะขึ้นจริง)

begin;

update stock_products set image_url = '/stock-demo/container-2026-11-23-MC-LY1608.jpg' where code = 'MC-LY1608';
update stock_products set image_url = '/stock-demo/container-2026-11-23-DZ2802.jpg' where code = 'DZ2802';
update stock_products set image_url = '/stock-demo/container-2026-11-23-DZ2802-侧屏风.jpg' where code = 'DZ2802-侧屏风';
update stock_products set image_url = '/stock-demo/container-2026-11-23-DP2460.jpg' where code = 'DP2460';
update stock_products set image_url = '/stock-demo/container-2026-11-23-DP2820.jpg' where code = 'DP2820';
update stock_products set image_url = '/stock-demo/container-2026-11-23-DP1420.jpg' where code = 'DP1420';
update stock_products set image_url = '/stock-demo/container-2026-11-23-B-T05.jpg' where code = 'B-T05';
update stock_products set image_url = '/stock-demo/container-2026-11-23-MEIDU-C04.jpg' where code = 'MEIDU-C04';
update stock_products set image_url = '/stock-demo/container-2026-11-23-SP-240-280-TOP.jpg' where code = 'SP-240-280-TOP';
update stock_products set image_url = '/stock-demo/container-2026-11-23-SP-SIDECAB-PANEL.jpg' where code = 'SP-SIDECAB-PANEL';
update stock_products set image_url = '/stock-demo/container-2026-11-23-QC-D1601.jpg' where code = 'QC-D1601';
update stock_products set image_url = '/stock-demo/container-2026-11-23-SP-TOPPATCH-LIANG.jpg' where code = 'SP-TOPPATCH-LIANG';
update stock_products set image_url = '/stock-demo/container-2026-11-23-SP-GLASS-ALU-FINANCE.jpg' where code = 'SP-GLASS-ALU-FINANCE';
update stock_products set image_url = '/stock-demo/container-2026-11-23-BJ-6318.jpg' where code = 'BJ-6318';
update stock_products set image_url = '/stock-demo/container-2026-11-23-SP-ARMREST-LEATHER.jpg' where code = 'SP-ARMREST-LEATHER';
update stock_products set image_url = '/stock-demo/container-2026-11-23-OM-001.jpg' where code = 'OM-001';
update stock_products set image_url = '/stock-demo/container-2026-11-23-ML02048.jpg' where code = 'ML02048';
update stock_products set image_url = '/stock-demo/container-2026-11-23-DM-AG1090.jpg' where code = 'DM-AG1090';
update stock_products set image_url = '/stock-demo/container-2026-11-23-SC1501.jpg' where code = 'SC1501';

select code, image_url from stock_products
where code in (
  'MC-LY1608','DZ2802','DZ2802-侧屏风','DP2460','DP2820','DP1420','B-T05','MEIDU-C04',
  'SP-240-280-TOP','SP-SIDECAB-PANEL','QC-D1601','SP-TOPPATCH-LIANG','SP-GLASS-ALU-FINANCE',
  'BJ-6318','SP-ARMREST-LEATHER','OM-001','ML02048','DM-AG1090','SC1501'
)
order by code;

commit;
