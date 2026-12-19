-- SUPERSEDED (2026-12-19): the user confirmed these 25 rows should actually
-- be dated 2026-12-19, not 2026-12-18 — see
-- fix-kan-j-2026-12-18-dates-to-2026-12-19.sql, already run against the
-- live DB. This file is kept as-is for history (it matches what was
-- actually run first); don't run it again regardless.
--
-- Kan & J Messenger inbox — originally dated 2026-12-18 (Friday / วันศุกร์).
-- Five screenshots, all rows showing "ศ." (day abbreviation, not a clock
-- time) as their timestamp, which was read as meaning Friday.
--
-- A second, later batch of screenshots from 2026-12-19 (Saturday / "today")
-- re-showed 10 of these same 27 names still at the top of the inbox, each
-- with a newer reply attached — that is normal Messenger behaviour (threads
-- stay pinned near the top until there's no more unread activity), not a
-- fresh lead each time it resurfaces. Those 10 are logged ONCE here, dated
-- to this Friday (their actual first-contact date), with notes combining
-- both messages ("<Friday ask> → <Saturday reply>") and a status reflecting
-- the more advanced, Saturday-side state. They are NOT repeated in the
-- 2026-12-19 script — see that file for the names that are genuinely new
-- to Saturday's screenshots.
--
-- Skipped as already in the system (found by grepping every scripts/*.sql
-- in this repo — no live DB access was available on this machine, so this
-- is a file-history check only, not a check against the live table):
--   O-o Ooy                (2026-12-17 batch, kpi-kan-j-2026-12-17.sql)
--   Thanakit Supakitjaroen (2026-12-16 batch, kpi-kan-j-2026-12-16.sql)
--   Sopita March           (2026-12-17 batch — also resurfaced 2026-12-19,
--                           not logged again for the same reason as above)
--
-- Assumed owner = 'Kan & J', matching every prior script in this series.
--
-- Flag before running — please double-check these:
--   1. "แม่ณชนก เผฒน้อย" vs the 2026-12-17 batch's "แม่ณชนก เมฆน้อย" — similar
--      names, different people (different spelling, different last message).
--      Treated as two separate leads; please confirm that's correct.
--   2. "Maximum Kub" — Friday: sent a photo with no caption. Saturday: the
--      preview text shows "9,975 บาทค่ะ" with NO "คุณ:" prefix, which per
--      this inbox's convention means the customer wrote it, not staff — an
--      unusual thing for a customer to say unprompted. Logged as 'new' since
--      that's the safer reading; please check the actual thread.
--   3. "Win Winner" was starred (⭐) in the inbox — may be a lead staff
--      flagged as important; starring isn't a field in the leads table so
--      it isn't captured below beyond this note.
--   4. Several rows share the exact same Saturday reply text verbatim
--      ("คุณ: สนใจสินค้าประเภทไหนคะ" / "คุณ: หากมีข้อสงสัยเพิ่มเติม ติดต่อ
--      ด่วนทาง...") at the same timestamp (08:27 / 08:37) — this reads as
--      one bulk follow-up message sent to several threads at once, not a
--      bespoke reply to each, so these are logged as 'followed_1' rather
--      than 'engaged'.
--   5. All "notes" below are the truncated preview text Messenger shows in
--      the inbox list, not the full message — some cut off mid-sentence.
--
-- Run once in the Supabase SQL editor. Running it twice will insert
-- everything twice (there's no natural unique key on these rows), so don't
-- re-run it.

insert into leads (lead_date, customer_name, channel, segment, status, contact_method, notes, owner) values
('2026-12-18','Lee Chemae','facebook','b2c','followed_1','messenger','คุณ: ได้เลยค่ะ รบกวนแจ้งรายการสินค้า...','Kan & J'),
('2026-12-18','ภาณุวัฒน์ สว่างเพชร','facebook','b2c','new','messenger','(ส่งอิโมจิ)','Kan & J'),
('2026-12-18','กรวรรณ ศรีวงษา','facebook','b2c','followed_1','messenger','อยากรู้ราคา → คุณ: สนใจสินค้าประเภทไหนคะ','Kan & J'),
('2026-12-18','รอสนิง สะละนะ','facebook','b2c','followed_1','messenger','ช่วยเช็คราคาสินค้าหน่อยได้ไหม → คุณ: สนใจสินค้าประเภทไหนคะ','Kan & J'),
('2026-12-18','Sutjit Kosakul','facebook','b2c','followed_1','messenger','ช่วยเช็คราคาสินค้าหน่อยได้ไหม → คุณ: สนใจสินค้าประเภทไหนคะ','Kan & J'),
('2026-12-18','Supawat Duangprasroet','facebook','b2c','followed_1','messenger','ช่วยเช็คราคาสินค้าหน่อยได้ไหม → คุณ: สนใจสินค้าประเภทไหนคะ','Kan & J'),
('2026-12-18','เลน ไทน์','facebook','b2c','new','messenger','ช่วยเช็คราคาสินค้าหน่อยได้ไหม','Kan & J'),
('2026-12-18','พัชรี พุ่มพวง','facebook','b2c','followed_1','messenger','ช่วยเช็คราคาสินค้าหน่อยได้ไหม → คุณ: สนใจสินค้าประเภทไหนคะ','Kan & J'),
('2026-12-18','สมพร ขาวหนู','facebook','b2c','new','messenger','ขอซื้อได้ไหม','Kan & J'),
('2026-12-18','ทรีม พรมพิลา','facebook','b2c','new','messenger','ใบเจียรไม้3ใบหนึ่งชุดคับ','Kan & J'),
('2026-12-18','พนิดา ท่าหิน','facebook','b2c','engaged','messenger','อยู่ที่ไหนคะ → คุณ: เปิดตั้งแต่วันจันทร์-เสาร์ค่ะ','Kan & J'),
('2026-12-18','เกษร ชูรัตน์','facebook','b2c','followed_1','messenger','ช่วยเช็คราคาสินค้าหน่อยได้ไหม → คุณ: สนใจสินค้าประเภทไหนคะ','Kan & J'),
('2026-12-18','ตุ๊กตา ศรีบุญ','facebook','b2c','new','messenger','มีค่าส่งไหมคะ','Kan & J'),
('2026-12-18','อดีเทพ สุบิน','facebook','b2c','new','messenger','ช่วยเช็คราคาสินค้าหน่อยได้ไหม','Kan & J'),
('2026-12-18','วรารัตน์ ผิวแตง','facebook','b2c','new','messenger','ขอซื้อได้ไหม','Kan & J'),
('2026-12-18','สุนี เจ สกุล','facebook','b2c','new','messenger','ขอซื้อได้ไหม','Kan & J'),
('2026-12-18','วินัย สืบถิ่น','facebook','b2c','engaged','messenger','คุณ: ได้เลยค่ะ รบกวนแจ้งจำนวนพนักงาน... (น่าจะเป็นคำสั่งซื้อเก้าอี้สำนักงานจำนวนมาก)','Kan & J'),
('2026-12-18','Chon Wong','facebook','b2c','followed_1','messenger','คุณ: ได้เลยค่ะ 😊 สามารถดูแคตตาล็อ...','Kan & J'),
('2026-12-18','Maximum Kub','facebook','b2c','new','messenger','Maximum ได้ส่งรูปภาพ → 9,975 บาทค่ะ (ไม่มี "คุณ:" นำหน้า — ไม่แน่ใจว่าใครพิมพ์)','Kan & J'),
('2026-12-18','Oil Htongseetong','facebook','b2c','engaged','messenger','คุณ: ยินดีค่ะ แจ้งวันที่และช่วงเวลาที่สะดวก...','Kan & J'),
('2026-12-18','กิติลัคน์ มีนา','facebook','b2c','new','messenger','ช่วยเช็คราคาสินค้าหน่อยได้ไหม','Kan & J'),
('2026-12-18','Mrtem Tem','facebook','b2c','followed_1','messenger','คุณ: ได้เลยค่ะ 😊 สามารถดูแคตตาล็อ...','Kan & J'),
('2026-12-18','Win Winner','facebook','b2c','followed_1','messenger','คุณส่งวิดีโอแล้ว → คุณ: หากมีข้อสงสัยเพิ่มเติม ติดต่อด่วนทาง... (ติดดาวไว้ในกล่องข้อความ)','Kan & J'),
('2026-12-18','แม่ณชนก เผฒน้อย','facebook','b2c','engaged','messenger','คุณ: มีแปลนการจัดวางมาให้ไหมครับ ตาม... → คุณ: หากมีข้อสงสัยเพิ่มเติม ติดต่อด่วนทาง... (ทักมาจาก 2 โฆษณา)','Kan & J'),
('2026-12-18','Chanon Chanthamas','facebook','b2c','followed_1','messenger','คุณส่งรูปภาพ','Kan & J');
