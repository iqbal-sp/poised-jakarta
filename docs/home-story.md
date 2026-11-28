# Home — Scroll Story (draft v1)

Tujuan: Home dibaca seperti cerita yang terungkap pelan-pelan saat di-scroll. Harus memikat, tapi tetap **calm** dan cocok dengan segmen Poised: perempuan urban Jakarta, profesional sibuk, semua level, mencari olahraga yang lembut dan intentional, bukan "hukuman".

Bahasa: English. Semua fakta diambil dari dokumen studio. Copy yang bersifat nada/emosi saya tandai *(tone)* supaya mudah direview.

---

## 1. Alur cerita

Cerita mengikuti urutan yang dialami calon member:
**rasa → nilai → pilihan → orang → tempat → waktu → komitmen → keraguan → komunitas → undangan.**

| # | Chapter | Section sekarang | Pertanyaan pembaca yang dijawab |
|---|---|---|---|
| 1 | **Arrive** | Hero | "Tempat apa ini?" |
| 2 | **Pause** (manifesto) | About ⬆ dinaikkan | "Kenapa harus di sini?" |
| 3 | **Five ways to move** | Five Pillars | "Ada apa saja?" |
| 4 | **The practice** | Classes | "Kelas mana yang cocok untukku?" |
| 5 | **The teachers** | Teachers ⬆ dinaikkan | "Siapa yang akan membimbingku?" |
| 6 | **The space** | Studio ⬆ dinaikkan | "Seperti apa tempatnya?" |
| 7 | **Make time** | Schedule ⬇ diturunkan | "Kapan aku bisa datang?" |
| 8 | **Your rhythm** | Pricing | "Berapa, dan paket mana yang pas?" |
| 9 | **Before you come** | FAQ | "Apa yang perlu aku siapkan?" |
| 10 | **You** | Instagram | "Apakah aku bagian dari sini?" |
| 11 | **See you on the mat** | Visit us | "Oke, aku datang." (CTA penutup) |

**Perubahan dari urutan sekarang**
- **About naik ke posisi 2.** Ini hook emosionalnya ("bukan hukuman"). Sekarang ia tenggelam setelah pilar.
- **Teachers & Studio naik ke sebelum Schedule.** Bangun rasa percaya dulu (orang dan tempat), baru logistik.
- **Schedule → Pricing → FAQ dikelompokkan** jadi satu rangkaian "keputusan" yang praktis.
- **"You" jadi klimaks emosional sebelum penutup.** Pilar ke-5 "You" di chapter 3 memberi foreshadow, lalu kembali di chapter 10.
- **Visit us jadi penutup + CTA terakhir**, bukan hanya alamat.

---

## 2. Prinsip motion (agar memikat tapi tetap calm)

- **Satu ide motion per chapter.** Tidak ada efek yang bertumpuk.
- **Pelan & kecil:** fade dan naik 16–24px, durasi 600–1000ms, ease-out. Tidak ada bounce, spin, atau zoom agresif.
- **Pin hanya 2 chapter**: Manifesto (2) dan Five ways (3). Sisanya scroll biasa supaya tidak lelah.
- **Tanpa scroll-jacking.** Scroll tetap native; efek memakai sticky dan scroll-progress.
- **`prefers-reduced-motion`**: semua tampil statis, konten tetap utuh.
- **Mobile**: pin dimatikan, pilar jadi swipe horizontal, reveal cukup fade.
- **Persistent CTA**: pill kecil "Book a class" muncul setelah Hero lewat, dan hilang di chapter 11 (sudah ada CTA besar).
- **Header**: transparan di Hero, muncul solid saat scroll ke atas.

---

## 3. Copy per chapter

### 1 · Arrive — Hero
- **Eyebrow:** BARRE · PILATES · YOGA · MOVEMENTS
- **Headline:** Movement with intention.
- **Sub:** A studio in Jakarta for barre, Pilates, yoga and mindful movement — open to every level.
- **CTA:** Book a class · *secondary:* Explore classes
- **Scroll cue:** Scroll to begin
- **Motion:** foto/video studio perlahan zoom-out (1.06 → 1). Headline muncul per baris.

### 2 · Pause — Manifesto (pengganti About)
Pinned. Kalimat muncul satu per satu saat di-scroll, kalimat sebelumnya meredup.
> The city asks you to rush. *(tone)*
> Here, we ask you to slow down. *(tone)*
> To find strength, mobility and good posture.
> To know your body a little better each day.
> And to feel at peace within yourself.

Penutup (muncul setelah baris terakhir):
- **Label:** A STUDIO FOR INTENTIONAL MOVEMENT
- **Body:** Movement here is never a punishment. It's how we take care of ourselves — together, as a Poised community.

*Sumber: positioning di Website doc + "knowing their bodies a little bit better each day" dari profil studio.*

### 3 · Five ways to move — Pillars
- **Eyebrow:** FIVE WAYS TO MOVE
- **Motion:** pinned horizontal scroll, satu panel foto per pilar.

| Panel | Line |
|---|---|
| Barre | Ballet-inspired, low-impact, and quietly strong. |
| Pilates | Control, core and breath — on the mat or the reformer. |
| Yoga | From slow Hatha to an evening flow into yin. |
| Movements | Toning, belly dance and ballet — movement that feels like joy. |
| You | The greatest project you will ever work on. → Instagram |

### 4 · The practice — Classes
- **Eyebrow:** THE PRACTICE
- **Headline:** Find your way to move
- **Sub:** Barre, Pilates, Yoga and Movements — plus Express and Private classes. Choose a category to explore its classes.
- **Aturan copy kelas:** hanya kelas dari dokumen; kartu = kalimat pertama copy dokumen (grammar dirapikan seperlunya, makna tidak berubah); copy lengkap di drawer. "Poised Barre" = kelas tersendiri di jadwal (Barre 8 kelas).
- **Tab Express intro:** copy dokumen apa adanya ("Short on time? Our 45-minute express classes make it easy to fit movement into your day…").
- **Tab Private intro:** copy dokumen apa adanya (rehab, company wellness, bridal shower, birthday) + "Reformer Pilates available to book as a private class."
- **Card CTA:** View details
- **Motion:** kartu fade-in berurutan (stagger 60ms) saat tab berganti.

### 5 · The teachers — Teachers
- **Eyebrow:** THE TEACHERS
- **Headline:** Meet the inspiring teachers
- **Sub:** Dancers, yogis and Pilates teachers who have spent years learning their craft — and who still learn something new from every class.
- **Card hint:** Read their story
- **Motion:** foto berubah dari grayscale ke warna saat di-hover/masuk viewport (halus).

### 6 · The space — Studio
- **Eyebrow:** THE STUDIO
- **Headline:** A space to come home to
- **Sub:** A barre room, a yoga room and a reformer room — made for slowing down and finding your happy place on the mat.
- **CTA:** Step inside the studio
- **Motion:** galeri dengan parallax lambat (gambar bergerak sedikit lebih lambat dari scroll).

*"Find home and your happy place on the mat" diambil dari profil studio; tanpa atribusi ke pemilik.*

### 7 · Make time — Schedule
- **Eyebrow:** THIS WEEK AT POISED
- **Headline:** Make time for yourself
- **Sub:** Choose a class and book with us on WhatsApp. Short on time? Join a 45-minute Express class at lunchtime, Monday to Friday.
- **CTA:** View full schedule
- **Motion:** tidak ada (konten fungsional, harus cepat dibaca).

### 8 · Your rhythm — Pricing
- **Eyebrow:** PACKAGES & MEMBERSHIPS
- **Headline:** Find your rhythm
- **Sub:** Class packs for busy weeks, memberships for when movement becomes a habit, and private sessions made just for you. *(tone; isi paket menunggu data)*
- **Card CTA:** Buy via WhatsApp
- **Before you buy (ringkas):** Your spot is confirmed once payment is received. Class full? Join the waiting list and we'll let you know.

### 9 · Before you come — FAQ
- **Eyebrow:** GOOD TO KNOW
- **Headline:** Before your first class
- **Sub:** Everything you need to arrive calm and ready.
- **Bottom line:** Still curious? Chat with us on WhatsApp.

### 10 · You — Instagram
Line-by-line reveal, teks besar, banyak ruang kosong.
> At Poised, we value the collective energy of you —
> who are working on the greatest project you will ever work on:
> **yourself.**
> Start over as many times as you need to.

- **CTA:** Follow us on Instagram
- **Motion:** kata "yourself." muncul paling akhir dan sedikit lebih lama.

### 11 · See you on the mat — Visit (closing)
- **Eyebrow:** VISIT US
- **Headline:** See you on the mat.
- **Sub:** [Address — TBD], Jakarta · [Opening hours — TBD]
- **CTA:** Book a class · Get directions

---

## 4. Copy di wireframe sekarang yang perlu diganti (tidak ada di dokumen)
- "South Jakarta" → lokasi belum diberikan; pakai "Jakarta" sampai alamat ada.
- "A calm space in the city" / "light-filled" → karangan; diganti copy chapter 6.
- "Find us in South Jakarta" → diganti "See you on the mat."
- "This week at Poised" tetap sebagai eyebrow; headline jadi "Make time for yourself".

## 5. Yang masih perlu keputusan
- Apakah chapter 2 (Manifesto) boleh pakai kalimat *(tone)* yang tidak ada di dokumen, atau hanya kalimat dari dokumen?
- Foto/video hero: video loop pendek (lebih "story") atau foto diam (lebih ringan)?
