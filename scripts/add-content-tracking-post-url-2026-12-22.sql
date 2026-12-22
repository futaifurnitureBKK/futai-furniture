-- Adds a "paste a link" mode to content tracking, alongside the existing
-- photo-upload mode: a cell can now be marked done either by uploading a
-- photo (image_urls) or by pasting the post's own URL (post_url).
alter table content_tracking_posts add column if not exists post_url text;
