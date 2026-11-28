# Poised Jakarta — Site Outline (DRAFT v1)

Status: **draft untuk didiskusikan**. Bahasa: EN dulu (ID nanti → struktur URL disiapkan untuk `/id/...`).
Semua konten bertanda 🟡 = dummy sampai data asli diberikan.

---

## Global

**Header (sticky)**
Logo 🟡 · Classes · Schedule · Teachers · Studio · Pricing · **[Book a Class]** (CTA)
Mobile: hamburger + CTA tetap terlihat.

**Footer**
- Logo + tagline "Movement with intention."
- Alamat 🟡 + link Google Maps
- Jam operasional 🟡
- WhatsApp 🟡 · Instagram 🟡
- Link cepat ke semua halaman
- © Poised Jakarta

---

## 1. Home — `/`

| # | Section | Isi | Link ke |
|---|---|---|---|
| 1 | **Hero** | POISED JAKARTA · "Movement with intention." · [Book a Class] | `/schedule` |
| 2 | **Five Pillars** | 5 foto clickable 🟡: Barre · Pilates · Yoga · Movements · You | 4 kategori → `/classes/<kategori>`; You → Instagram |
| 3 | **About** | "A studio for intentional movement" + paragraf positioning | — |
| 4 | **Classes preview** | 6 kartu: Barre, Pilates, Yoga, Movements, Express, Private | `/classes/...` |
| 5 | **This week's schedule (teaser)** | Kelas hari ini / beberapa hari ke depan 🟡 | `/schedule` |
| 6 | **Express Class highlight** | "Short on time? 45-min lunchtime classes, Mon–Fri" | `/classes/express` |
| 7 | **The Studio (teaser)** | 3–4 foto 🟡 | `/studio` |
| 8 | **Meet the Teachers (teaser)** | Carousel/grid foto 🟡 + nama | `/teachers` |
| 9 | **Pricing teaser** | 1–3 paket unggulan 🟡 | `/pricing` |
| 10 | **Instagram / "You"** | Copy "greatest project… aka yourself" + [Follow us] | Instagram |
| 11 | **Visit us** | Alamat + peta kecil 🟡 | `/studio#location` |

---

## 2. Classes

### `/classes` — overview
Intro singkat + 6 kartu kategori (sama seperti di Home, tapi lebih lengkap).

### `/classes/barre` · `/classes/pilates` · `/classes/yoga` · `/classes/movements`
Template sama untuk keempat kategori:
1. **Hero kategori**: foto 🟡 + nama + deskripsi kategori
2. **Daftar kelas**: per kelas ada nama, deskripsi, teacher (link ke `/teachers#nama`), label level/intensitas (opsional), catatan (mis. *grip socks required*)
3. **Jadwal kategori ini**: potongan timetable yang difilter ke kategori ini 🟡
4. **What to bring / wear**: grip socks (Pilates), socks/ballet shoes (Ballet Fitness), dll.
5. **CTA**: [Book a Class] dan [Book Private Session]

Isi kelas per kategori:
- **Barre** (8 kelas): Poised Barre, Resistance, on the Ball, the Upper Edit, the Lower Edit, Unwind, Barreless, Barre-belles
- **Pilates** (2): Mat Pilates, Reformer Pilates (private & small group, maksimal 3 orang, Merrithew)
- **Yoga** (7): Hatha, Vinyasa Flow, Gentle Flow, Mindful Vinyasa, Sunday Vinyasa Flow, Yoga After Hours, Yin Yoga 🟡
- **Movements** (3): Toning by Poised (signature), Raks Sharki, Ballet Fitness

### `/classes/express`
Penjelasan + jadwal Senin–Jumat (jam 🟡) + CTA.

### `/classes/private`
Penjelasan, use case (rehabilitasi, company wellness, bridal shower, ulang tahun), Reformer private, tombol inquiry via WhatsApp.

---

## 3. Schedule — `/schedule`
- Timetable mingguan (tab per hari di mobile, grid di desktop) 🟡
- Filter: kategori · teacher
- Per slot: jam, nama kelas, teacher, durasi, [Book]
- ⏸ **Alur booking dibahas terpisah** (sedang di-hold)

## 4. Teachers — `/teachers`
- Grid 10 teacher: foto 🟡, nama, bio singkat, daftar kelas (link ke kelas)
- Bio Anne, Stephanie, Nadiah 🟡
- Satu halaman dengan anchor `#windy`, `#amanda`, dst. (lihat pertanyaan A)

## 5. Studio — `/studio`
- Galeri: Entrance, Front desk, Reformer room, Yoga room, Barre room, Changing room, Lockers 🟡
- Fasilitas (opsional): mis. loker, shower, mat tersedia 🟡
- `#location`: alamat, embed peta, **How to get there** (MRT/TransJakarta, parkir) 🟡

## 6. Pricing — `/pricing`
- Paket & membership 🟡 (kartu: nama, harga, isi, masa berlaku)
- Private class pricing 🟡
- [Buy Membership] → WhatsApp
- Ringkasan kebijakan (lihat pertanyaan B)

## 7. 404
Halaman not found yang ramah + link ke Home/Schedule.

---

## Admin dashboard (gambaran awal, dibahas detail nanti)

Modul yang perlu bisa diedit admin, mengikuti outline di atas:

| Modul | Yang diedit |
|---|---|
| Schedule | Slot mingguan (hari, jam, kelas, teacher, kuota) |
| Classes | Nama, deskripsi, kategori, catatan, foto |
| Teachers | Foto, bio, kelas yang diajar, urutan tampil |
| Pricing | Paket, harga, deskripsi |
| Studio | Foto galeri, alamat, how to get there |
| Settings | Nomor WhatsApp, Instagram, jam buka, teks hero/about |

---

## Keputusan outline (2026-11-24) — menggantikan bagian terkait di atas

- **A. Teachers:** tidak ada halaman `/teachers`. Teachers jadi **section di Home**; klik kartu teacher → **popup/modal** berisi foto, bio, daftar kelas. Link "teacher" dari halaman kelas membuka popup yang sama (atau ke `/#teachers`). Menu header "Teachers" → `/#teachers`.
- **B. FAQ:** **ya**, halaman `/faq` (cara booking, apa yang dibawa, kebijakan cancel/late, first timer).
- **C. Paket trial:** **tidak ada**.
- **D. Halaman per kelas:** **ya**, `/classes/<kategori>/<kelas>` (mis. `/classes/barre/barre-on-the-ball`). Halaman kategori jadi daftar kartu yang link ke halaman kelas.
- **E. Contact:** **ya**, halaman `/contact` terpisah (WA, Instagram, email, alamat, peta, jam buka, form/CTA WA).

- **F. Halaman kategori dihapus (revisi):** tidak ada `/classes/<kategori>`. Kategori jadi blok anchor di `/classes` (`/classes#barre`, dst.) lengkap dengan deskripsinya. Klik kartu kelas → **Class popup** (detail kelas, pengajar, sesi mendatang, Book). Halaman per kelas **juga dihapus** — keputusan D di atas dibatalkan; detail kelas hanya lewat popup.

- **G. FAQ jadi section Home (revisi):** tidak ada halaman `/faq` (keputusan B direvisi). FAQ menjadi section `#faq` di Home, setelah Pricing: intro + tombol WhatsApp di kiri, accordion 7 pertanyaan di kanan. Header "FAQ" → `/#faq`.

- **H. Pricing & Schedule di Home (revisi):** Pricing jadi section `#pricing` di Home (tab Class Packs / Memberships / Private, kartu paket, private sessions, "Before you buy") — **tidak ada halaman `/pricing`**. Schedule tetap section `#schedule` di Home (cuplikan minggu ini); "View full schedule" → halaman `/schedule` (jadwal mingguan penuh).

- **I. Classes & detail kelas (revisi):** tidak ada filter/judul "All classes". Kelas hanya yang ada di dokumen studio (Barre 8, Pilates 2, Yoga 7 termasuk Yin, Movements 3, Express 5 hari, Private). Navigasi kategori = anchor (scroll-spy). Klik kelas → **drawer dari kanan** berisi seluruh konten kelas: kategori, judul, chips, About (copy dokumen lengkap), Good to know (jika ada), pengajar + bio singkat + View profile, Upcoming sessions (atau "How to book" untuk kelas private-only), tombol Book sticky. Tidak ada durasi/level karangan.

- **J. Classes digabung ke Home (revisi):** tidak ada halaman `/classes`. Section `#classes` di Home berisi tab kategori (Barre 8 · Pilates 2 · Yoga 7 · Movements 3 · Express Class · Private Class), deskripsi kategori, dan kartu kelas; klik kartu → drawer kanan. Section "Express highlight" terpisah dihapus (jadi tab Express).

- **K. Home sebagai scroll story (diterapkan di Figma):** urutan & copy mengikuti `docs/home-story.md` — 11 chapter.

- **L. Schedule & booking (diputuskan):** booking tetap lewat WhatsApp (chat admin). Website hanya menampilkan **ketersediaan per sesi** dari dashboard: "x of 5 spots left" · "1 spot left" · "Full · n on waitlist" (kuota per kelas). Admin memasukkan peserta setelah bayar + nama waitlist. Nama waitlist tampil publik: **nama depan + inisial**, dengan izin; nomor WA tidak pernah tampil. Sesi penuh → drawer kelas di tanggal itu: daftar waitlist, "Next available" + tombol Book via WhatsApp (pesan prefilled), dan Join waitlist via WA. Disclaimer: "Availability is updated by our team. We'll confirm your spot on WhatsApp."

**Struktur halaman final saat ini:** Home (Ch1 Hero · Ch2 Manifesto · Ch3 Five ways · Ch4 Classes + drawer · Ch5 Teachers + popup · Ch6 Studio · Ch7 Schedule · Ch8 Pricing · Ch9 FAQ · Ch10 You · Ch11 Visit) · Schedule (halaman detail) · Studio · Contact · 404.

Wireframe: Figma file `Work-area-iqbal`, node 1127-599.
