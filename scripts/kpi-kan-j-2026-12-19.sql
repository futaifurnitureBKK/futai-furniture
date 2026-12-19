-- Kan & J Messenger inbox — 2026-12-19 (Saturday / วันนี้). Three screenshots,
-- all rows showing bare clock times (no day label), confirming these are
-- today's messages.
--
-- This batch's inbox view also re-showed 10 names already logged in
-- kpi-kan-j-2026-12-18.sql (their first contact was yesterday, Friday) plus
-- "Sopita March" and "O-o Ooy" (already in the system from 2026-12-16/17) —
-- none of those 12 are repeated here. Only the names below are genuinely new
-- (first appearance in any script in this repo, checked by grepping every
-- scripts/*.sql file — see kpi-kan-j-2026-12-18.sql for the full cross-check
-- notes on the other 12).
--
-- Assumed owner = 'Kan & J', matching every prior script in this series.
--
-- Flag before running:
--   "ส่งไฟล์แนบ" rows (Yutthaphum Chamnan, Anuparp Sittiparp, Zitkanaste
--   Phongpimai) are logged as 'new', matching how this exact phrase was
--   handled in earlier scripts in this series (e.g. 2026-11-04 batch) —
--   it reads as staff sending a generic price list/catalog file, not a
--   bespoke answer.
--
-- No live-DB access was available on this machine to check against the
-- actual table — only against the SQL files already in this repo.
--
-- Run once in the Supabase SQL editor. Running it twice will insert
-- everything twice (there's no natural unique key on these rows), so don't
-- re-run it.

insert into leads (lead_date, customer_name, channel, segment, status, contact_method, notes, owner) values
('2026-12-19','Yutthaphum Chamnan','facebook','b2c','new','messenger','คุณ: ส่งไฟล์แนบ','Kan & J'),
('2026-12-19','Anuparp Sittiparp','facebook','b2c','new','messenger','คุณ: ส่งไฟล์แนบ','Kan & J'),
('2026-12-19','อิดารัตน์ วงษ์สุวรรณ','facebook','b2c','followed_1','messenger','คุณ: สอบถามได้เลยนะคะ','Kan & J'),
('2026-12-19','Zitkanaste Phongpimai','facebook','b2c','new','messenger','คุณ: ส่งไฟล์แนบ','Kan & J'),
('2026-12-19','Khun Ao','facebook','b2c','new','messenger','ช่วยเช็คราคาสินค้าหน่อยได้ไหม','Kan & J'),
('2026-12-19','Kai Teerasak Kantawangin','facebook','b2c','engaged','messenger','คุณ: ยินดีค่ะ แจ้งวันที่และช่วงเวลาที่สะดวก...','Kan & J');
