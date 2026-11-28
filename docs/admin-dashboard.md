# Poised Jakarta — Admin Dashboard (draft v2 · versi simpel)

## Prinsip utama: sesimpel mungkin
- **2 admin**, kerja dari **laptop**. Login pakai kode yang dikirim ke email (tanpa password).
- Bahasa dashboard: **Bahasa Indonesia**. Konten website: English.
- **Hanya 4 menu.** Satu layar = satu tugas. Form biasa + dropdown. Tombol **Simpan** langsung tayang di website.
- **Tidak ada**: drag-and-drop, otomatisasi, notifikasi, log aktivitas, role/hak akses berbeda, mode preview, wizard bertahap, laporan/statistik.
- Semua status diubah & dicek **manual** oleh admin.

## 4 menu

### 1. Jadwal (halaman pertama setelah login)
- Daftar sesi **minggu ini**, dikelompokkan per hari. Tombol ‹ › untuk minggu sebelum/berikutnya.
- Tiap sesi: jam · kelas · pengajar · **terisi 3/5** · waitlist 2.
- **Klik sesi** → daftar nama di sesi itu:
  - Kolom: Nama · No. WhatsApp · Status (dropdown) · Tampilkan nama? (centang)
  - Status dropdown: **Ditahan · Lunas · Waitlist · Batal**
  - Tombol **+ Tambah nama**
  - Ubah pengajar / kuota / **batalkan sesi** untuk tanggal itu saja.
- **Jadwal mingguan tetap** (berulang): satu tabel sederhana *hari · jam · kelas · pengajar*. Tambah/hapus baris. Sesi untuk 2 minggu ke depan otomatis mengikuti tabel ini.

### 2. Konten
- Disusun **sama persis seperti urutan website** (Home Ch1 → Ch11, lalu Schedule, Studio, Contact).
- Tiap bagian = form berisi kolom teks & tombol ganti foto. Tanpa format teks rumit.
- Daftar yang berulang (FAQ, paket harga, foto galeri, foto Instagram): tambah · ubah · hapus. Urutan diatur dengan angka.

### 3. Kelas & Pengajar
- **Kelas**: nama, kategori, deskripsi, catatan (mis. grip socks), foto, pengajar (pilih dari daftar), **kuota default**, tampil/sembunyi.
- **Pengajar**: foto, nama, bio, tampil/sembunyi.

### 4. Pengaturan
- WhatsApp, Instagram, email, alamat, jam buka, link Google Maps, logo, teks pengumuman (on/off).
- Daftar email 2 admin yang boleh login.

## Status booking

| Status | Arti | Mengisi slot? | Di website |
|---|---|---|---|
| **Ditahan** | Sudah chat, belum bayar | Ya | Dihitung terisi |
| **Lunas** | Sudah bayar (dicek admin) | Ya | Dihitung terisi |
| **Waitlist** | Sesi penuh, antre | Tidak | Nama tampil di waitlist (jika dicentang) |
| **Batal** | Tidak jadi | Tidak | Tidak tampil |

- Urutan waitlist = urutan waktu nama ditambahkan.
- Ada yang batal → admin ubah status orang berikutnya dari *Waitlist* ke *Ditahan*, lalu chat dia di WhatsApp seperti biasa.
- **Kuota** = kapasitas per sesi saja (default dari kelas, bisa diubah per tanggal). Kredit paket member **ditunda**.

## Peta konten — apa yang bisa diganti admin

Di Figma: tag **biru "EDITABLE · Modul: field"** di setiap area. Tanpa tag = tetap di kode (layout, urutan section, menu, warna, font, perilaku tombol).

| Area | Bisa diganti | Menu |
|---|---|---|
| Header & footer | Logo, kontak, alamat, jam, tagline, pengumuman | Pengaturan |
| Ch1 Hero | Eyebrow, headline, subline, label tombol, foto/video | Konten |
| Ch2 Manifesto | Sampai 5 baris, label, teks penutup | Konten |
| Ch3 Five ways | Foto + satu kalimat per pilar | Konten |
| Ch4 Classes | Judul section, intro kategori, intro Express & Private · daftar kelas | Konten · Kelas |
| Ch5 Teachers | Judul section · daftar pengajar | Konten · Pengajar |
| Ch6 Studio | Judul section, 4 foto | Konten |
| Ch7 Schedule | Judul section, disclaimer · sesi/slot/waitlist | Konten · Jadwal |
| Ch8 Pricing | Judul section, paket per tab, private sessions, "Before you buy" | Konten |
| Ch9 FAQ | Judul section, tanya-jawab | Konten |
| Ch10 You | Kutipan, subline, 6 foto Instagram, label tombol | Konten |
| Ch11 Visit | Headline · alamat, jam, peta | Konten · Pengaturan |
| Teacher popup | Foto, nama, bio | Pengajar |
| Class drawer | Teks, catatan, foto, pengajar, kuota · tanggal & slot | Kelas · Jadwal |
| Halaman Schedule | Judul & intro · isi grid | Konten · Jadwal |
| Halaman Studio | Judul & intro, foto + caption, fasilitas, "How to get there" | Konten |
| Halaman Contact | Judul & intro, topik form · kontak & peta | Konten · Pengaturan |
| 404 | Tetap di kode | — |

## Wireframe (Figma, page "poised", baris bawah y=12400)
D0 Login · D1 Jadwal (minggu ini) · D2 Detail sesi · D3 Jadwal mingguan tetap · D4 Konten · D5 Kelas & Pengajar · D6 Pengaturan.

## Yang sengaja TIDAK dibuat (sekarang)
Kredit paket member · pembayaran online · notifikasi otomatis · log aktivitas · role berbeda · statistik · versi HP dashboard · konten bahasa Indonesia.
