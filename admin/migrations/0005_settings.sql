-- Pengaturan: the footer prints the address over three lines, so the stored default keeps those line breaks
-- (src/site-settings.js; the site Worker only rewrites the footer when the address differs from this).
UPDATE settings SET value = '"Treasury Office Tower, 1B\nJl. Jend. Sudirman Kav. 52-53, Lot 28 District 8\nSenayan, Jakarta Selatan 12190"'
WHERE key = 'address' AND value = '"Treasury Office Tower 1B, Jl. Jend. Sudirman Kav. 52-53, Lot 28 District 8, Senayan, Jakarta Selatan 12190"';
