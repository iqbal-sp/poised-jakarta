-- The website follows the dashboard's Jadwal (2026-12-17): there are no drafts any more, every week shows on the site.
-- The weeks table stays (and publishWeek with it) but every row is published.
UPDATE weeks SET published = 1, published_at = COALESCE(published_at, strftime('%Y-%m-%dT%H:%M:%fZ', 'now')), updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
  WHERE published = 0;
