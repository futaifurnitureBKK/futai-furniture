-- User correction (2026-12-19): the 25 rows inserted by kpi-kan-j-2026-12-18.sql
-- were dated 2026-12-18 based on the "ศ." (Friday) day-abbreviation shown next
-- to each thread in the Messenger inbox screenshots. The user confirmed this
-- whole batch should actually be dated 2026-12-19 ("today") instead.
--
-- Already run once against the live DB. Do not run again.

update leads
set lead_date = '2026-12-19'
where lead_date = '2026-12-18'
  and owner = 'Kan & J'
  and customer_name in (
    'Lee Chemae','ภาณุวัฒน์ สว่างเพชร','กรวรรณ ศรีวงษา','รอสนิง สะละนะ','Sutjit Kosakul',
    'Supawat Duangprasroet','เลน ไทน์','พัชรี พุ่มพวง','สมพร ขาวหนู','ทรีม พรมพิลา',
    'พนิดา ท่าหิน','เกษร ชูรัตน์','ตุ๊กตา ศรีบุญ','อดีเทพ สุบิน','วรารัตน์ ผิวแตง',
    'สุนี เจ สกุล','วินัย สืบถิ่น','Chon Wong','Maximum Kub','Oil Htongseetong',
    'กิติลัคน์ มีนา','Mrtem Tem','Win Winner','แม่ณชนก เผฒน้อย','Chanon Chanthamas'
  );
