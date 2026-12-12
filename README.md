# Memora — Belajar Lebih Cerdas

Ubah materi pelajaran (teks atau PDF) menjadi **kartu latihan** dan **kuis pilihan ganda** secara otomatis, lalu ulangi dengan jadwal yang pintar.

Dibangun dengan **HTML + CSS + JavaScript** di sisi tampilan, **Node.js + Express** di sisi server, dan **PostgreSQL (Neon)** untuk database.

**🌐 Live demo:** https://memora-xi-blue.vercel.app  
**📦 Source:** https://github.com/bariqal38-Fx/memora

---

## ✨ Fitur

- **Upload PDF / TXT atau tempel teks** materi pelajaran.
- **Generator kartu otomatis** (jalan di browser, tanpa API AI):
  - kartu **Definisi** — "Apa yang dimaksud dengan X?"
  - kartu **Isi titik** — kalimat dengan kata penting dihilangkan (`_____`).
- **Mode Review** dengan *spaced repetition* (algoritma SM-2):
  - nilai kartu: Lagi / Susah / Oke / Gampang
  - kartu yang sering salah muncul lebih cepat, yang sudah lancar muncul lebih lama.
- **Mode Kuis** pilihan ganda + skor + pembahasan.
- **Statistik**: streak belajar, akurasi 7 hari, grafik aktivitas, rekap per materi.
- **Data tersimpan di PostgreSQL (Neon)** → bisa dibuka dari perangkat lain.
- **Tampilan bersih bernuansa belajar** (biru akademik + hijau) dengan animasi [anime.js](https://animejs.com) (dimuat lokal).
- **PWA**: bisa di-install ke HP.

---

## 🏗️ Arsitektur

```
Browser (HTML/CSS/JS)
        │  fetch /api/...
        ▼
Node.js + Express (server.js)
        │  query SQL
        ▼
PostgreSQL di Neon (cloud)
```

Browser **tidak** menyimpan password database. Semua akses database lewat server.

---

## 🚀 Cara Menjalankan

### Yang dibutuhkan
- **Node.js** versi 18 atau lebih baru — https://nodejs.org (pilih LTS)
- **Akun Neon** dengan satu database — https://neon.tech (gratis)
- Internet (untuk konek ke Neon)

### Langkah

1. **Install dependency** (sekali saja):
   ```bash
   npm install
   ```

2. **Siapkan file `.env`**:
   - Salin `.env.example` menjadi `.env`
   - Isi `DATABASE_URL` dengan connection string dari Neon
     (dashboard Neon → **Connection Details** → **Connection string**)

   Contoh isi `.env`:
   ```
   DATABASE_URL=postgresql://user:password@host/dbname?sslmode=require
   PORT=8080
   ```

3. **Jalankan**:
   - Cara gampang: **double-click `jalankan.bat`**
   - Atau lewat terminal:
     ```bash
     npm start
     ```

4. Buka **http://localhost:8080/**

> Tabel database (`memora_decks`, `memora_cards`, `memora_reviews`) **dibuat otomatis** saat server pertama kali jalan.

> ⚠️ Jangan double-click `index.html`. App butuh server untuk mengakses database.

---

## 📖 Cara Pakai

1. Klik **+ Tambah Materi**.
2. Isi judul, lalu tempel teks materi **atau** pilih file PDF/TXT.
   - Tidak punya file? Klik **Muat contoh materi**.
3. Klik **✨ Buat kartu otomatis**, cek pratinjaunya, lalu **Simpan kartu**.
4. Di beranda, klik **Review** atau **Kuis**.
5. Buka **Statistik** untuk melihat perkembangan.

**Shortcut saat review:** `Spasi` = lihat jawaban, `1–4` = beri nilai.

---

## 📁 Struktur Folder

```
memora/
├── index.html            # kerangka halaman
├── css/style.css         # tampilan
├── js/
│   ├── db.js             # penghubung ke API (fetch)
│   ├── srs.js            # algoritma jadwal ulangan (SM-2)
│   ├── generator.js      # pembuat kartu otomatis dari teks
│   ├── app.js            # logika tombol & halaman
│   ├── anim.js           # animasi tampilan (anime.js)
│   └── pwa.js            # daftar service worker
├── server.js             # backend Express + koneksi Neon
├── api/index.js          # entry point serverless untuk Vercel
├── vercel.json           # aturan routing /api/* di Vercel
├── .vercelignore         # file yang tidak ikut deploy (termasuk .env)
├── package.json
├── .env                  # PASSWORD DATABASE (jangan di-commit!)
├── .env.example          # contoh isi .env
├── .gitignore
├── jalankan.bat          # launcher Windows
├── sw.js                 # service worker (cache tampilan)
├── manifest.json
├── vendor/               # pdf.js + anime.js + font Oswald (lokal)
├── icon.svg / icon-192.png / icon-512.png
└── README.md
```

---

## 🗄️ Struktur Database

| Tabel | Isi |
|---|---|
| `memora_decks` | materi (judul, tanggal dibuat) |
| `memora_cards` | kartu (soal, jawaban, pilihan salah, jadwal SRS) |
| `memora_reviews` | riwayat setiap kali kartu diulang |

Relasi memakai `ON DELETE CASCADE`: hapus materi → kartu & riwayatnya ikut terhapus.

---

## 🔌 API

| Method | Endpoint | Fungsi |
|---|---|---|
| GET | `/api/health` | cek koneksi database |
| GET | `/api/decks` | ambil semua materi |
| POST | `/api/decks` | simpan materi |
| DELETE | `/api/decks/:id` | hapus materi (+ kartu & riwayat) |
| GET | `/api/cards` | ambil semua kartu |
| POST | `/api/cards/bulk` | simpan banyak kartu sekaligus |
| PUT | `/api/cards/:id` | update jadwal SRS satu kartu |
| GET | `/api/reviews` | ambil riwayat ulangan |
| POST | `/api/reviews` | catat satu ulangan |

---

## 🧠 Cara Kerja

### Generator kartu (`js/generator.js`)
1. Teks dipecah menjadi kalimat.
2. Kata dihitung frekuensinya, kata umum (*yang, dan, adalah, …*) dibuang → **istilah penting**.
3. Istilah teratas → kartu **definisi**.
4. Kalimat yang memuat istilah penting → kartu **isi titik**, plus 3 pilihan jawaban salah.

Semua berjalan di browser, jadi tidak butuh API AI.

### Jadwal ulangan (`js/srs.js`)
Setiap kartu punya `ease`, `interval` (hari), `reps`, dan `due`.
- **Lagi** → diulang besok, tingkat kesulitan naik.
- **Oke** → interval bertambah (1 → 6 → makin lama).
- **Gampang** → interval diperpanjang lebih cepat.

Versi sederhana dari algoritma yang dipakai Anki.

---

## 🎤 Script Demo di Depan Kelas (±3 menit)

1. **Masalah (15 detik):** "Belajar butuh latihan, tapi bikin soal sendiri itu buang waktu."
2. **Aksi (45 detik):** Tambah Materi → upload/paste materi → Buat kartu → tunjukkan pratinjau.
3. **Review (45 detik):** jawab satu kartu → tunjukkan penilaian & *spaced repetition*.
4. **Kuis (30 detik):** jawab 2 soal → tunjukkan skor.
5. **Penutup (30 detik):** buka Statistik → tunjukkan streak & grafik. Sebutkan data tersimpan di **PostgreSQL Neon**, jadi bisa dibuka dari perangkat lain.

---

## ☁️ Deploy Online (Vercel)

Aplikasi sudah online di **https://memora-xi-blue.vercel.app**.

Vercel dipakai karena gratis dan tidak perlu kartu kredit. Bagian tampilan
dilayani sebagai file statis, sedangkan backend Express berjalan sebagai
serverless function lewat `api/index.js`.

**Kalau mau deploy ulang dari komputer sendiri:**

1. Install Vercel CLI (sekali saja):
   ```bash
   npm i -g vercel
   ```
2. Login, lalu hubungkan folder project:
   ```bash
   vercel login
   vercel link
   ```
3. Masukkan connection string Neon sebagai environment variable
   (jangan taruh di kode):
   ```bash
   vercel env add DATABASE_URL
   ```
   Pilih environment **Production** dan **Preview**, lalu tempel connection string.
4. Deploy:
   ```bash
   vercel deploy --prod
   ```

`.env` **tidak ikut terupload** karena sudah masuk `.gitignore` dan
`.vercelignore`. Di hosting, nilainya diambil dari environment variable.

> Alternatif lain: **Render** atau **Railway** juga bisa, karena mendukung
> server Node biasa (`npm start`). Kalau pakai Render/Railway, cukup tambahkan
> environment variable `DATABASE_URL` di dashboard mereka.

---

## 🧩 Ide Pengembangan Lanjutan

- Login & multi-user (tambah kolom `user_id` di tabel).
- Edit/hapus kartu satu per satu.
- Dukungan istilah 2 kata (*karbon dioksida*, *reaksi terang*).
- Ekspor–impor data (JSON).
- Pengingat harian lewat notifikasi.
- Mode AI opsional untuk variasi soal.

---

## 📝 Kerangka Laporan

- **Latar Belakang:** siswa butuh latihan berulang, tetapi membuat soal manual memakan waktu.
- **Tujuan:** membuat aplikasi web yang mengubah materi menjadi kartu & kuis otomatis, dengan data tersimpan di database.
- **Manfaat:** belajar lebih efisien dan bisa dilanjutkan dari perangkat lain.
- **Metode:** perancangan UI → implementasi frontend → API Express → database PostgreSQL Neon → pengujian.
- **Hasil:** kartu dibuat otomatis, jadwal ulangan berjalan, statistik tampil, data tersimpan permanen di PostgreSQL.
- **Kesimpulan:** aplikasi membantu belajar mandiri; pengembangan berikutnya bisa menambah login dan AI.

---

## 🛠️ Teknologi

- HTML5, CSS3, JavaScript (ES6+)
- Node.js + Express (backend & API)
- PostgreSQL via **Neon** (database cloud)
- `pg` (driver PostgreSQL)
- `pdf.js` (baca PDF, disimpan lokal di `vendor/`)
- `anime.js` v4 (animasi tampilan, disimpan lokal di `vendor/`)
- Font **Oswald** (disimpan lokal di `vendor/fonts/`)
- Service Worker + Web App Manifest (PWA)
- Algoritma SM-2 untuk *spaced repetition*

---

## 🔐 Keamanan & Catatan

- **Jangan pernah commit / membagikan `.env`.** File ini sudah masuk `.gitignore`.
- Connection string berisi password database. Kalau pernah bocor, **ganti (rotate) password** di dashboard Neon: *Settings → Reset password*.
- **API belum punya login/autentikasi.** Siapa pun yang tahu URL live bisa menambah atau menghapus data. Untuk demo tugas ini oke, tapi jangan simpan data pribadi. Kalau mau dipakai serius, tambahkan login / API key dulu.
- Data sekarang **di server**, bukan di browser lagi. Menghapus data browser tidak menghapus data database.
- Aplikasi butuh **internet** untuk mengakses Neon (Neon free tier bisa "tidur" sebentar; permintaan pertama kadang agak lambat).
- PDF hasil **scan gambar** tidak bisa dibaca (butuh OCR). Gunakan PDF berbasis teks atau tempel materinya langsung.

---

## 🧰 Troubleshooting

| Masalah | Solusi |
|---|---|
| `Gagal terhubung ke database` | Cek internet, cek `DATABASE_URL` di `.env` |
| `EADDRINUSE: port 8080` | Tutup server lain, atau ubah `PORT` di `.env` |
| Halaman kosong / data tidak muncul | Pastikan server jalan, buka lewat `http://localhost:8080` |
| `node_modules` hilang | Jalankan `npm install` lagi |
| Perubahan kode tidak muncul | Tekan `Ctrl + F5` (cache browser) |
