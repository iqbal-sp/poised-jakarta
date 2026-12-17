# Poised admin — Worker + D1

The admin dashboard's backend. It is a separate Cloudflare Worker (`poised-admin`) on the same domain as the site:

| Path | What |
|---|---|
| `poisedjakarta.com/api/schedule` | public — the website's schedule: spots left, full, public waitlist names (first name + initial) |
| `poisedjakarta.com/api/auth/*` | the admin login: a 6-digit code by email, then a session cookie (`src/auth.js`) |
| `poisedjakarta.com/api/admin/*` | the dashboard API, signed-in admins only |
| `poisedjakarta.com/admin/login` | the login page (Figma D0); every other `/admin` page redirects there without a session |
| `/admin/` · `/admin/sesi?id=` · `/admin/jadwal-mingguan` | D1 Jadwal · D2 Detail sesi · D3 Jadwal mingguan tetap (Figma v3; `public/admin/assets/app.css`, `app.js`, `jadwal.js`, `sesi.js`, `mingguan.js`) |
| `/admin/konten` | D4 Konten (`konten.js`): the site's text and photos, section by section. What each field changes on the site is listed in `src/site-content.js`; the site Worker (`../cloudflare/site/worker.js`) swaps saved values into the pages as they are served |
| `/admin/kelas` | D5 Kelas & Pengajar (`kelas.js`): classes and teachers in D1 (`src/catalog.js`). After the first save, the site Worker adds `window.PoisedCatalog` to the pages with the class guide and `details.js`, `teachers.js`, `m.js` apply it over their own lists |
| `/admin/pengaturan` | D6 Pengaturan (`pengaturan.js`): WhatsApp, Instagram, email, address, hours, Maps link, announcement bar, admin emails. `src/site-settings.js` says where each lands on the site; the site Worker rewrites links/footers only for values that differ from the site's own |
| `poisedjakarta.com/api/media/<id>.<ext>` | public — photos uploaded in Konten (resized in the browser, kept in D1, cached a year) |

The site Worker (`../wrangler.jsonc`, `sh ../deploy.sh`) is not touched by any of this.

Data lives in **Cloudflare D1** (`migrations/0001_init.sql`). The first data (`seed/seed.sql`) is generated from the site's own files — `details.js` (classes, teachers) and `schedule-data.js` (the weeks the studio already released → sessions; the 14–20 Dec week → the weekly template) — with `npm run seed:build`.

## Local development

```bash
cd admin
npm install
cp .dev.vars.example .dev.vars     # AUTH_SECRET + DEV_LOGIN_CODE=return (the code shows on the login page, no email)
npm run db:reset                   # schema + seed + made-up sample bookings (dev only)
npm run dev                        # http://localhost:8788
npm run sync:site:local            # copy schedule-data.js into the local D1 (from today on)
npm test                           # unit tests for the pure helpers
```

## API (all JSON)

| Method | Path | Body / query | Screen |
|---|---|---|---|
| GET | `/api/schedule` | `?from=YYYY-MM-DD&to=…` (default today + 13 days) | website |
| POST | `/api/auth/request` | `{ email }` | login step 1 (same answer whether or not the email is an admin) |
| POST | `/api/auth/verify` | `{ email, code }` | login step 2 → `poised_admin` cookie (7 days) |
| POST | `/api/auth/logout` | `{}` | Keluar |
| GET | `/api/auth/session` | | `{ email }`, null when signed out |
| GET | `/api/admin/me` | | — |
| GET | `/api/admin/options` | | dropdowns (teachers, classes, statuses) |
| GET | `/api/admin/calendar` | `?month=YYYY-MM` | calendar popover: dates with sessions |
| GET | `/api/admin/week` | `?start=YYYY-MM-DD` (any day; snapped to Monday) | D1 Jadwal: stats + days + sessions |
| GET | `/api/admin/sessions/:id` | | D2 Detail sesi: participants, waitlist, cancelled |
| PATCH | `/api/admin/sessions/:id` | `{ teacher_id?, capacity?, status?: 'scheduled' \| 'cancelled', class_id?, start?, end? }` | D2 "Ubah sesi ini" (this date only); also the bin on a Jadwal row (`status: 'cancelled'` when names are written down) |
| POST | `/api/admin/sessions/:id/bookings` | `{ name, phone?, source: 'CP' \| 'INV' \| 'Internal', status?, show_name?, package_id? }` | D2 "Tambah nama" (full session → `waitlist`, else `ditahan`; with a package → `lunas`) |
| PATCH | `/api/admin/bookings/:id` | `{ name?, phone?, status?, show_name?, package_id?, attended?: '' \| 'tidak', credit_back? }` | D2 status dropdown / checkbox / "Pakai paket"; Paket: kehadiran, kembalikan kredit |
| GET / POST | `/api/admin/packages` | POST `{ name, phone, type: 'regular:2', paid_on?, note? }` | Paket: the list (+ the types sold, from Konten › Pricing) / Tambah paket |
| GET | `/api/admin/packages/lookup` | `?phone=&session=` | the packages of a WhatsApp number, each with `why` it cannot pay for that session (null = it can), and the Asal remembered for that number (`source`) |
| GET / PATCH | `/api/admin/packages/:id` | PATCH `{ name?, phone?, credits?, valid_days?, paid_on?, expires_on? (null = counted), note?, status?: 'active' \| 'void' }` | Paket: one package and the sessions it paid for / Ubah paket |
| POST / GET / DELETE | `/api/admin/packages/:id/proof` | the image itself | Paket: bukti transfer (private) |
| GET | `/api/admin/templates` | | D3 Jadwal mingguan tetap |
| PUT | `/api/admin/templates` | `{ rows: [{ id?, weekday 1–7, start, end, class_id?, title?, category?, teacher_id?, capacity? }] }` (the whole list) | D3 "Simpan perubahan" |
| POST | `/api/admin/weeks/fill` | `{ start, from: 'copy' \| 'empty', source? }` | Jadwal: prepare a week by copying an earlier week (`source` = its Monday; same weekdays), or empty — days from today on. A new week is a draft. (`'template'` and `'last'` still work; the weekly pattern page is no longer linked) |
| POST | `/api/admin/weeks/publish` | `{ start, published }` | Jadwal: "Rilis ke website" / "Tarik dari website" (back to draft) |
| POST | `/api/admin/sessions` | `{ date, class_id, start, end, title?, category?, capacity?, teacher_id? }` | Jadwal: "Tambah sesi" on one date |
| DELETE | `/api/admin/sessions/:id` | | Hapus a session nobody is written down for (409 otherwise: cancel it instead) |
| GET | `/api/admin/content` | | D4 Konten: sections + fields (with the site's own text as defaults) and the saved values |
| PUT | `/api/admin/content` | `{ values: { key: value } }` (only what changed) | D4 "Simpan". A value equal to the site's own text deletes the row, so the page is back to its HTML |
| POST | `/api/admin/media` | the image itself (`content-type: image/webp \| image/jpeg \| image/png`, ≤ 1.4 MB) | D4 "Ganti" photo → `{ url }` |
| GET | `/api/media/:id.:ext` | | the uploaded photo (public) |
| POST / GET / DELETE | `/api/admin/bookings/:id/proof` | the image itself (POST, resized in the browser) | D2 bukti transfer: upload / view (admins only, `private, no-store`) / remove |
| GET | `/api/admin/data` | `?before=YYYY-MM-DD` | Pengaturan › Data peserta: what is stored, and what clearing before that date would remove |
| POST | `/api/admin/data/clear` | `{ before }` (not later than 4 weeks ago) | "Hapus data lama": sessions, names and proofs before that date, and packages that ended before it (running ones keep their count) |
| GET | `/api/admin/export.xlsx` | `?from=&to=` | "Unduh Excel": sheets Peserta (one row per name), Sesi (one row per session), Paket and Riwayat |
| GET | `/api/admin/settings` | | D6: fields, values (WhatsApp shown as +62 …, Instagram as @…), admin emails, who is signed in |
| PUT | `/api/admin/settings` | `{ values?: { key: value }, admins?: [emails] }` | D6 Simpan. You can't remove the email you are signed in with; max 3 admins |
| GET | `/api/admin/catalog` | | D5: categories, classes (with teacher ids), teachers (with class ids) |
| POST / PATCH | `/api/admin/classes` · `/api/admin/classes/:id` | `{ name, category (new only), description, notes, teachers: [ids], capacity, visible, photo }` (PATCH: only what changed) | D5 Kelas: Simpan / Tambah kelas / Tampil |
| POST / PATCH | `/api/admin/teachers` · `/api/admin/teachers/:id` | `{ name, bio, classes: [ids], visible, photo }` | D5 Pengajar |
| DELETE | `/api/admin/classes/:id` · `/api/admin/teachers/:id` | | D5 "Hapus": off the dashboard and the site (`removed_at`; the row stays for past sessions). 409 while the weekly template or a session from today on uses it |

Rules worth knowing:
- **Terisi** = `ditahan` + `lunas`. **Belum bayar** = `ditahan`. Waitlist order = when the name was added.
- **Pricing categories and the You photos are the admin's.** `pricing.packages` is `{ tabs: [{ id, label, note, items }] }` (1–6 categories, 1–4 tickets each; a value saved in the old keyed shape is read as the same tabs); pricing-data.js rebuilds the tab buttons from it. `you.photos` is 1 or more photos `{ src, link, cap, alt }` (500 is only a safety cap); the site Worker refills the 12-slice wheel with the first 12 (fewer repeat, repeats hidden from screen readers). With more than 12 it also writes the whole list into a JSON script after the wheel, and `you-more.js` swaps the next photo into each slice as it passes the hidden side of the wheel (3 o'clock on desktop, 6 o'clock on phones), never showing one photo twice.
- **Konten never edits the site's files.** The HTML in `prototypes/home-v1` stays the default; D1 table `content` holds only what an admin changed, and the site Worker applies it per page (a few seconds after Simpan). `npm test` checks that every default in `src/site-content.js` is still on its page, so update that file when the site's copy changes. Studio/You photos are not in Konten yet; the class/teacher lists are in Kelas & Pengajar.
- **Weeks are prepared, then released.** A week starts as a draft (table `weeks`, published = 0: only the dashboard sees it) when it is filled (`/weeks/fill`) or a session is added; "Rilis ke website" (`/weeks/publish`) shows it on the site. Weeks without a row (from before) are on the site. Older note: Nothing appears on the schedule until the admin releases that week (`/api/admin/weeks/release`): it makes the week's sessions from the weekly template, for days from today on. Pressing it again only adds what is missing. `GET /api/admin/week` says whether the week is released and how many template rows are still missing (`release`).
- Saving the weekly template changes **already released** sessions from today on: rows removed → their sessions go if nobody is booked; rows changed → their sessions follow (bookings kept), except dates the admin changed by hand (`overridden`). It never releases new weeks.
- Writes need a JSON body and are refused from another origin.
- Login: codes live 10 minutes with 5 guesses each, at most 3 codes per email per 15 minutes; only hashes of codes and
  session tokens are stored (peppered with `AUTH_SECRET`). An email removed from `settings.admin_emails` is signed out
  at once.

## Live status (2026-12-13)

Done, in Windy's Cloudflare account:
- D1 database `poised-admin` (APAC, id in `wrangler.jsonc`), schema applied, `seed/seed.sql` loaded (no sample bookings).
- Worker `poised-admin` deployed on `poisedjakarta.com/api/*` and `poisedjakarta.com/admin*` (routes win over the site's
  Custom Domain on those paths only; the site has no `/api` or `/admin` pages).
- `/api/schedule` is public. Own login live since 2026-12-13: `/admin` → `/admin/login`; `/api/admin/*` needs the session cookie.
- Email Sending enabled for poisedjakarta.com (cf-bounce MX/SPF/DKIM + `_dmarc` p=reject). Verified destination: the tester's address. `AUTH_SECRET` set as a Worker secret. Migration 0002 applied.
- `settings.admin_emails` holds two **dummy** addresses (`admin1@` / `admin2@poisedjakarta.com`) until the owner gives the
  real ones, plus one tester's address (kept out of this public repo).
- **Site schedule sync:** until the dashboard takes over, `prototypes/home-v1/schedule-data.js` stays the released
  schedule. `npm run sync:site` copies it into the live D1 from today on (adds/updates sessions, removes unbooked ones
  that left the file, never touches past days, keeps bookings and by-hand changes). `../deploy.sh` runs it after every
  site deploy. At the switch, turn it off: `UPDATE settings SET value='false' WHERE key='site_schedule_sync'`.

Adding an admin later: put the address in `settings.admin_emails` (Pengaturan › Admin), and on the Workers Free plan
verify it once as a destination: `npx wrangler email routing addresses create <email>` (the inbox owner clicks the link).

Redeploy after code changes: `cd admin && npx wrangler deploy`. Schema changes: add `migrations/0002_….sql`, then
`npx wrangler d1 migrations apply poised-admin --remote`.

## Admins (locked)

Only the emails in `settings.admin_emails` (the studio's two accounts) and the developer accounts in the Worker secret
`DEVELOPER_EMAILS` (comma-separated, kept out of this public repo: `npx wrangler secret put DEVELOPER_EMAILS`) can sign
in, and the dashboard can't change that list (a stolen session
must not be able to add its own email). To change it, the developer runs (live):

```bash
npx wrangler d1 execute poised-admin --remote --command "UPDATE settings SET value = '[\"a@example.com\",\"b@example.com\"]' WHERE key = 'admin_emails'; DELETE FROM admin_sessions WHERE email NOT IN ('a@example.com','b@example.com');"
```

New addresses must also be verified destinations of Cloudflare Email Routing, or the login code never arrives:
`npx wrangler email routing addresses create a@example.com` (the owner clicks the link Cloudflare emails them).

## The website's schedule

While `settings.site_schedule_sync` is `true`, the website shows its own `prototypes/home-v1/schedule-data.js` and every
site deploy copies that file into D1. Once it is `false`, the dashboard is the source: the site Worker gives the pages
with a schedule `window.PoisedReleases` (src/schedule.js → `siteReleases`): released sessions from today on, cancelled
ones left out, spots = Ditahan + Lunas, waitlist as a count (no names). Changes in menu Jadwal (Rilis minggu, Ubah sesi,
Batalkan sesi, names added) show on the site within a few seconds; new weeks appear only after "Rilis minggu".

## Member

Menu Member lists everyone ever written down, one row per WhatsApp number (src/members.js): how often they came,
no-shows, upcoming sessions, Asal, active packages, and whether they already had a **free trial** (marked by hand in
the member's dialog; "Tambah nama" warns when that number had one). Table `members` keeps only what belongs to the
person (Asal, trial_at, note); the rest is counted from bookings. Exported as the sheet "Member".

## Paket (class credits)

Packages are bought over WhatsApp and written down by an admin (menu Paket); nothing is paid through the dashboard.
The types sold are the Regular and Express tickets in Konten › Pricing with more than one session (`credits`, `days`);
First Timer, SCBD and single classes stay per class. A package is found again by its WhatsApp number (`wa`, digits from
62…). What is left and until when is never stored — `src/packages.js` counts it from the bookings that use it:

- **used** = names in a session (Ditahan/Lunas) with that package, unless the admin gave the credit back. A no-show
  ("Tidak datang") still uses the credit, as the FAQ says; cancelling in time is Batal and does not. A session the studio
  cancels (Batalkan sesi) uses no credit: its names keep their package, and the credit comes back on its own.
- **starts** at the first session booked with it; **expires** = starts + `valid_days` − 1, unless set by hand.
- It can pay for a session when it is not cancelled, has a credit left, the session is not after it expires, and —
  for Express credits — the session is an Express class. Checked on every add, attach, status change and credit change.

## Activity log

Every admin action is written to `activity` (src/activity.js) in the same batch as the change: names added and changed,
statuses, proofs, packages (bought, used, no-shows, credits given back, corrections), session edits, week releases, the weekly template, Konten, Kelas & Pengajar, Pengaturan, Excel
downloads, clearing old data, sign-in and sign-out. Shown in Pengaturan › Riwayat aktivitas and in the Riwayat tab of a
session; exported as the sheet "Riwayat"; cleared with the old data.
