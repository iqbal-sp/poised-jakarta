// Builds Poised-Jakarta-Wireframe-v1.pdf: one Figma frame per page, short title only.
// Run from docs/progress:  swift build-wireframe-pdf.swift
import AppKit

let imgDir = "img/"
let out = "Poised-Jakarta-Wireframe-v1.pdf"
let pageW: CGFloat = 1560, margin: CGFloat = 60, headH: CGFloat = 150
let ink = NSColor(calibratedRed: 0.11, green: 0.106, blue: 0.098, alpha: 1)
let mute = NSColor(calibratedRed: 0.42, green: 0.41, blue: 0.38, alpha: 1)
let accent = NSColor(calibratedRed: 0.54, green: 0.48, blue: 0.39, alpha: 1)
let line = NSColor(calibratedWhite: 0.88, alpha: 1)

struct Pg { let section: String; let title: String; let note: String; let images: [String]; var width: CGFloat = 1440 }

let pages: [Pg] = [
  Pg(section: "Website · Home", title: "Home — gambaran utuh", note: "Satu halaman Home berisi 11 chapter yang dibaca seperti cerita saat di-scroll.", images: ["home-full.png"], width: 620),
  Pg(section: "Website · Home", title: "Ch1 · Arrive — Hero", note: "", images: ["header.png", "ch01-hero.png"]),
  Pg(section: "Website · Home", title: "Ch2 · Pause — Manifesto", note: "", images: ["ch02-manifesto.png"]),
  Pg(section: "Website · Home", title: "Ch3 · Five ways to move", note: "", images: ["ch03-pillars.png"]),
  Pg(section: "Website · Home", title: "Ch4 · The practice — Classes", note: "", images: ["ch04-classes.png"]),
  Pg(section: "Website · Home", title: "Ch5 · The teachers", note: "", images: ["ch05-teachers.png"]),
  Pg(section: "Website · Home", title: "Ch6 · The space — Studio", note: "", images: ["ch06-studio.png"]),
  Pg(section: "Website · Home", title: "Ch7 · Make time — Schedule", note: "", images: ["ch07-schedule.png"]),
  Pg(section: "Website · Home", title: "Ch8 · Your rhythm — Pricing", note: "", images: ["ch08-pricing.png"]),
  Pg(section: "Website · Home", title: "Ch9 · Before you come — FAQ", note: "", images: ["ch09-faq.png"]),
  Pg(section: "Website · Home", title: "Ch10 · You — Instagram", note: "", images: ["ch10-you.png"]),
  Pg(section: "Website · Home", title: "Ch11 · See you on the mat — Visit + Footer", note: "", images: ["ch11-visit.png", "footer.png"]),
  Pg(section: "Website · Popup & panel", title: "Popup pengajar", note: "Terbuka saat kartu pengajar diklik.", images: ["popup-teacher.png"]),
  Pg(section: "Website · Popup & panel", title: "Panel detail kelas — Mindful Vinyasa", note: "Panel dari sisi kanan saat kartu kelas diklik.", images: ["drawer-vinyasa.png"]),
  Pg(section: "Website · Popup & panel", title: "Panel detail kelas — Reformer Pilates (private)", note: "", images: ["drawer-reformer.png"]),
  Pg(section: "Website · Halaman", title: "Schedule", note: "", images: ["page-schedule.png"]),
  Pg(section: "Website · Halaman", title: "Studio", note: "", images: ["page-studio.png"]),
  Pg(section: "Website · Halaman", title: "Contact", note: "", images: ["page-contact.png"]),
  Pg(section: "Website · Halaman", title: "404", note: "", images: ["page-404.png"]),
  Pg(section: "Dashboard Admin", title: "D0 · Login", note: "", images: ["d0-login.png"]),
  Pg(section: "Dashboard Admin", title: "D1 · Jadwal", note: "", images: ["d1-jadwal.png"]),
  Pg(section: "Dashboard Admin", title: "D2 · Detail sesi", note: "", images: ["d2-sesi.png"]),
  Pg(section: "Dashboard Admin", title: "D3 · Jadwal mingguan tetap", note: "", images: ["d3-mingguan.png"]),
  Pg(section: "Dashboard Admin", title: "D4 · Konten", note: "", images: ["d4-konten.png"]),
  Pg(section: "Dashboard Admin", title: "D5 · Kelas & Pengajar", note: "", images: ["d5-kelas.png"]),
  Pg(section: "Dashboard Admin", title: "D6 · Pengaturan", note: "", images: ["d6-pengaturan.png"]),
]

func load(_ f: String) -> NSImage { NSImage(contentsOfFile: imgDir + f)! }
func px(_ i: NSImage) -> NSSize { let r = i.representations.first!; return NSSize(width: r.pixelsWide, height: r.pixelsHigh) }
func draw(_ s: String, _ x: CGFloat, _ yTop: CGFloat, _ pageH: CGFloat, _ font: NSFont, _ color: NSColor, kern: CGFloat = 0) {
  let a = NSAttributedString(string: s, attributes: [.font: font, .foregroundColor: color, .kern: kern])
  a.draw(at: NSPoint(x: x, y: pageH - yTop - a.size().height))
}

var box = CGRect(x: 0, y: 0, width: pageW, height: 1000)
let ctx = CGContext(URL(fileURLWithPath: out) as CFURL, mediaBox: &box, [kCGPDFContextTitle as String: "Poised Jakarta — Wireframe v1", kCGPDFContextCreator as String: "Poised Jakarta"] as CFDictionary)!
func begin(_ h: CGFloat) { var b = CGRect(x: 0, y: 0, width: pageW, height: h); ctx.beginPage(mediaBox: &b); NSGraphicsContext.current = NSGraphicsContext(cgContext: ctx, flipped: false); NSColor.white.setFill(); b.fill() }
func end() { NSGraphicsContext.current = nil; ctx.endPage() }
let total = pages.count + 3

// ---------- divider helpers ----------
func para(_ s: String, _ x: CGFloat, _ yTop: CGFloat, _ w: CGFloat, _ h: CGFloat, _ pageH: CGFloat, _ font: NSFont, _ color: NSColor, lineH: CGFloat = 1.45) {
  let ps = NSMutableParagraphStyle(); ps.lineHeightMultiple = lineH
  NSAttributedString(string: s, attributes: [.font: font, .foregroundColor: color, .paragraphStyle: ps])
    .draw(in: NSRect(x: x, y: pageH - yTop - h, width: w, height: h))
}
let soft = NSColor(calibratedRed: 0.965, green: 0.953, blue: 0.933, alpha: 1)
func boxAt(_ x: CGFloat, _ yTop: CGFloat, _ w: CGFloat, _ h: CGFloat, _ pageH: CGFloat, title: String, body: String, filled: Bool = false, dashed: Bool = false, bodySize: CGFloat = 16) {
  let r = NSRect(x: x, y: pageH - yTop - h, width: w, height: h)
  let bp = NSBezierPath(roundedRect: r, xRadius: 10, yRadius: 10)
  if filled { soft.setFill(); bp.fill() }
  (filled ? line : ink).setStroke(); bp.lineWidth = 1.2
  if dashed { bp.setLineDash([6, 4], count: 2, phase: 0) }
  bp.stroke()
  draw(title, x + 22, yTop + 18, pageH, .systemFont(ofSize: 22, weight: .semibold), ink)
  para(body, x + 22, yTop + 54, w - 44, h - 64, pageH, .systemFont(ofSize: bodySize), mute, lineH: 1.35)
}
func label(_ s: String, _ yTop: CGFloat, _ pageH: CGFloat) { draw(s, margin, yTop, pageH, .systemFont(ofSize: 13, weight: .semibold), accent, kern: 2.5) }
func dividerHead(_ part: String, _ title: String, _ desc: String, _ h: CGFloat, _ n: Int) {
  begin(h)
  ink.setFill(); NSRect(x: 0, y: h - 14, width: pageW, height: 14).fill()
  let meta = NSAttributedString(string: "Poised Jakarta · Wireframe v1 · \(n)/\(total)", attributes: [.font: NSFont.systemFont(ofSize: 13), .foregroundColor: mute])
  meta.draw(at: NSPoint(x: pageW - margin - meta.size().width, y: h - 56 - meta.size().height))
  label(part, 60, h)
  draw(title, margin, 84, h, .systemFont(ofSize: 64, weight: .semibold), ink)
  para(desc, margin, 176, pageW - 2*margin, 90, h, .systemFont(ofSize: 21), ink, lineH: 1.4)
}

func websiteDivider(_ n: Int) {
  let h: CGFloat = 1150
  dividerHead("BAGIAN 1", "Website", "Website publik Poised Jakarta untuk calon member dan member: mengenal studio, memilih kelas, melihat jadwal beserta sisa slot, lalu booking lewat WhatsApp. Dibuat ringkas dan tenang: satu halaman Home yang bercerita, ditambah empat halaman pendukung. Bahasa Inggris (versi Indonesia menyusul).", h, n)
  label("STRUKTUR", 300, h)
  let W = pageW - 2*margin
  boxAt(margin, 330, W, 250, h, title: "Home  ·  11 chapter, dibaca seperti cerita saat di-scroll",
        body: "1  Arrive — Hero\n2  Pause — Manifesto\n3  Five ways to move — Barre · Pilates · Yoga · Movements · You\n4  The practice — Classes (tab kategori + kartu kelas)\n5  The teachers\n6  The space — Studio", filled: true, bodySize: 17)
  para("7  Make time — Schedule (cuplikan minggu ini)\n8  Your rhythm — Pricing (Class Packs · Memberships · Private)\n9  Before you come — FAQ\n10  You — Instagram\n11  See you on the mat — Visit", margin + W/2 + 10, 384, W/2 - 40, 190, h, .systemFont(ofSize: 17), mute, lineH: 1.35)
  let half = (W - 20) / 2
  boxAt(margin, 600, half, 120, h, title: "Popup pengajar", body: "Muncul saat kartu pengajar diklik: foto, bio, kelas yang diajar.", dashed: true)
  boxAt(margin + half + 20, 600, half, 120, h, title: "Panel detail kelas (dari kanan)", body: "Muncul saat kartu kelas diklik: deskripsi lengkap, pengajar, tanggal & sisa slot, Book via WhatsApp.", dashed: true)
  let q = (W - 60) / 4
  let pg: [(String, String)] = [("Schedule", "Jadwal mingguan lengkap, filter kategori & pengajar."), ("Studio", "Galeri ruang, fasilitas, lokasi & cara ke studio."), ("Contact", "Kontak, form yang membuka WhatsApp, peta."), ("404", "Halaman tidak ditemukan.")]
  for (i, p) in pg.enumerated() { boxAt(margin + CGFloat(i)*(q + 20), 740, q, 130, h, title: p.0, body: p.1) }
  label("BOOKING", 905, h)
  para("Booking tetap lewat WhatsApp dengan admin. Website hanya menampilkan ketersediaan per sesi: “x of 5 spots left”, “1 spot left”, atau “Full · n on waitlist”. Jika penuh, website menampilkan daftar waitlist (nama depan + inisial, dengan izin) dan menyarankan tanggal berikutnya yang masih ada slot.", margin, 932, W, 90, h, .systemFont(ofSize: 18), ink)
  let lg = load("legend.png"); let s = px(lg)
  lg.draw(in: NSRect(x: margin, y: h - 1050 - s.height, width: s.width, height: s.height))
  end()
}

func dashboardDivider(_ n: Int) {
  let h: CGFloat = 1150
  dividerHead("BAGIAN 2", "Dashboard Admin", "Area khusus admin (2 orang, bekerja di laptop) untuk mengelola jadwal, booking, dan konten website. Dibuat sesederhana mungkin: hanya 4 menu, tanpa otomatisasi, dan semua status diubah manual oleh admin. Login cukup dengan kode yang dikirim ke email. Tampilan dalam Bahasa Indonesia.", h, n)
  label("STRUKTUR · 4 MENU", 300, h)
  let W = pageW - 2*margin, q = (W - 60) / 4
  let menus: [(String, String)] = [
    ("Jadwal", "Halaman pertama. Sesi minggu ini → klik sesi untuk peserta, waitlist, dan status. Jadwal mingguan tetap (berulang) membuat sesi 2 minggu ke depan."),
    ("Konten", "Ubah teks & foto website. Urutan sama dengan website. Klik Simpan, langsung tayang."),
    ("Kelas & Pengajar", "Nama, deskripsi, catatan, foto, pengajar, kuota per kelas, tampil/sembunyi. Profil pengajar: foto, nama, bio."),
    ("Pengaturan", "WhatsApp, Instagram, email, alamat, jam buka, peta, logo, pengumuman, email admin.")]
  for (i, m) in menus.enumerated() { boxAt(margin + CGFloat(i)*(q + 20), 330, q, 230, h, title: m.0, body: m.1, filled: true) }
  label("STATUS BOOKING · DIUBAH MANUAL", 600, h)
  let cols: [CGFloat] = [margin, margin + 260, margin + 760]
  draw("STATUS", cols[0], 635, h, .systemFont(ofSize: 12, weight: .semibold), mute, kern: 2)
  draw("ARTI", cols[1], 635, h, .systemFont(ofSize: 12, weight: .semibold), mute, kern: 2)
  draw("MENGISI SLOT?", cols[2], 635, h, .systemFont(ofSize: 12, weight: .semibold), mute, kern: 2)
  ink.setFill(); NSRect(x: margin, y: h - 662, width: W, height: 1).fill()
  let rows = [("Ditahan", "Sudah chat, belum bayar", "Ya"), ("Lunas", "Pembayaran sudah dicek admin", "Ya"), ("Waitlist", "Sesi penuh, mengantre", "Tidak"), ("Batal", "Tidak jadi", "Tidak")]
  for (i, r) in rows.enumerated() {
    let y = 676 + CGFloat(i) * 46
    draw(r.0, cols[0], y, h, .systemFont(ofSize: 18, weight: .semibold), ink)
    draw(r.1, cols[1], y, h, .systemFont(ofSize: 18), ink)
    draw(r.2, cols[2], y, h, .systemFont(ofSize: 18), ink)
    line.setFill(); NSRect(x: margin, y: h - y - 36, width: W, height: 1).fill()
  }
  para("Kuota = kapasitas per sesi (default dari kelas, bisa diubah per tanggal). Jika ada yang batal, admin mengubah orang pertama di waitlist menjadi “Ditahan” lalu menghubunginya lewat WhatsApp.", margin, 870, W, 60, h, .systemFont(ofSize: 17), mute)
  label("LAYAR DI BAGIAN INI", 960, h)
  para("D0 Login  ·  D1 Jadwal  ·  D2 Detail sesi  ·  D3 Jadwal mingguan tetap  ·  D4 Konten  ·  D5 Kelas & Pengajar  ·  D6 Pengaturan", margin, 988, W, 40, h, .systemFont(ofSize: 19), ink)
  end()
}

// Cover
do {
  let h: CGFloat = 1000; begin(h)
  draw("POISED", margin, 70, h, .boldSystemFont(ofSize: 22), ink, kern: 8)
  draw("WIREFRAME · LOW-FIDELITY", margin, 330, h, .systemFont(ofSize: 15, weight: .semibold), accent, kern: 3)
  draw("Website & Dashboard Admin", margin, 365, h, .systemFont(ofSize: 64, weight: .semibold), ink)
  draw("Poised Jakarta", margin, 440, h, .systemFont(ofSize: 64, weight: .semibold), ink)
  draw("Movement with intention.", margin, 530, h, NSFont(name: "Georgia-Italic", size: 28) ?? .systemFont(ofSize: 28), accent)
  draw("Wireframe sengaja abu-abu, tanpa warna, logo, dan font final; identitas visual menyusul. Teks/data yang belum ada ditandai dummy / TBD.", margin, 600, h, .systemFont(ofSize: 17), mute)
  let lg = load("legend.png"); let s = px(lg)
  lg.draw(in: NSRect(x: margin, y: h - 690 - s.height, width: s.width, height: s.height))
  line.setFill(); NSRect(x: margin, y: 150, width: pageW - 2*margin, height: 1).fill()
  draw("ISI", margin, h - 140, h, .systemFont(ofSize: 12, weight: .semibold), mute, kern: 2)
  draw("Bagian 1 · Website — penjelasan & struktur, Home (11 chapter), popup & panel, Schedule, Studio, Contact, 404        Bagian 2 · Dashboard Admin — penjelasan & struktur, 7 layar", margin, h - 115, h, .systemFont(ofSize: 14), ink)
  draw("25 November 2026 · v1 — untuk ditinjau", margin, h - 80, h, .systemFont(ofSize: 14), mute)
  end()
}

var pageNo = 1
for p in pages {
  if p.section.hasPrefix("Website") && p.title.hasPrefix("Home — gambaran") { pageNo += 1; websiteDivider(pageNo) }
  if p.section == "Dashboard Admin" && p.title.hasPrefix("D0") { pageNo += 1; dashboardDivider(pageNo) }
  pageNo += 1
  let n = pageNo - 2
  let imgs = p.images.map(load)
  let hs = imgs.map { i -> CGFloat in let s = px(i); return p.width * s.height / s.width }
  let noteH: CGFloat = p.note.isEmpty ? 0 : 34
  let h = headH + noteH + hs.reduce(0, +) + margin
  begin(h)
  draw(p.section.uppercased(), margin, 48, h, .systemFont(ofSize: 13, weight: .semibold), accent, kern: 2.5)
  draw(p.title, margin, 72, h, .systemFont(ofSize: 34, weight: .semibold), ink)
  let meta = "Poised Jakarta · Wireframe v1 · \(n + 2)/\(total)"
  let ma = NSAttributedString(string: meta, attributes: [.font: NSFont.systemFont(ofSize: 13), .foregroundColor: mute])
  ma.draw(at: NSPoint(x: pageW - margin - ma.size().width, y: h - 50 - ma.size().height))
  if !p.note.isEmpty { draw(p.note, margin, 122, h, .systemFont(ofSize: 17), mute) }
  var y = h - headH - noteH
  let x = (pageW - p.width) / 2
  for (i, img) in imgs.enumerated() {
    y -= hs[i]
    img.draw(in: NSRect(x: x, y: y, width: p.width, height: hs[i]))
  }
  line.setStroke(); let r = NSRect(x: x, y: y, width: p.width, height: hs.reduce(0, +)); let bp = NSBezierPath(rect: r); bp.lineWidth = 1; bp.stroke()
  end()
}
ctx.closePDF()
print("wrote \(out) with \(total) pages")
