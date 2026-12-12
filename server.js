/* =========================================================
   server.js — backend Memora
   ---------------------------------------------------------
   Tugas server ini:
   1. Menyajikan file web (index.html, css, js) ke browser.
   2. Menyediakan API kecil (/api/...) untuk baca/tulis data
      ke PostgreSQL di Neon.

   Kenapa butuh server? Karena database tidak boleh diakses
   langsung dari browser (password-nya bisa dicuri). Jadi
   browser bicara ke server kita, server yang bicara ke Neon.

   Jalankan: node server.js  (atau double-click jalankan.bat)
   ========================================================= */

const express = require('express');
const { Pool } = require('pg');
const fs = require('fs');
const path = require('path');
const { exec } = require('child_process');

/* ---------- muat file .env tanpa library tambahan ---------- */
function muatEnv() {
  const berkas = path.join(__dirname, '.env');
  if (!fs.existsSync(berkas)) return;

  fs.readFileSync(berkas, 'utf8').split(/\r?\n/).forEach(function (baris) {
    const cocok = baris.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if (!cocok) return;

    let nilai = cocok[2].trim();
    if (
      (nilai.startsWith('"') && nilai.endsWith('"')) ||
      (nilai.startsWith("'") && nilai.endsWith("'"))
    ) {
      nilai = nilai.slice(1, -1);
    }
    if (!process.env[cocok[1]]) process.env[cocok[1]] = nilai;
  });
}

muatEnv();

const ROOT = __dirname;
const PORT = Number(process.env.PORT) || 8080;
const DATABASE_URL = process.env.DATABASE_URL;

if (!DATABASE_URL) {
  console.error('');
  console.error('  DATABASE_URL belum diisi.');
  console.error('  Salin .env.example menjadi .env, lalu tempel connection string Neon.');
  console.error('');
  process.exit(1);
}

/* ---------- koneksi PostgreSQL (Neon) ---------- */
const pakaiSsl = !/localhost|127\.0\.0\.1/.test(DATABASE_URL);

// Buang parameter sslmode dari URL karena SSL sudah diatur lewat opsi "ssl".
// Ini menghindari warning dan membuat perilaku SSL lebih jelas.
const koneksiBersih = DATABASE_URL
  .replace(/([?&])sslmode=[^&]+/i, '$1')
  .replace(/[?&]$/, '');

const pool = new Pool({
  connectionString: koneksiBersih,
  ssl: pakaiSsl ? { rejectUnauthorized: false } : undefined,
  max: 5,
  connectionTimeoutMillis: 15000,
  idleTimeoutMillis: 30000
});

/* ---------- skema tabel ---------- */
const SKEMA = `
  CREATE TABLE IF NOT EXISTS memora_decks (
    id UUID PRIMARY KEY,
    title TEXT NOT NULL,
    created_at BIGINT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS memora_cards (
    id UUID PRIMARY KEY,
    deck_id UUID NOT NULL REFERENCES memora_decks(id) ON DELETE CASCADE,
    type TEXT NOT NULL,
    front TEXT NOT NULL,
    answer TEXT NOT NULL,
    back TEXT NOT NULL,
    distractors JSONB NOT NULL DEFAULT '[]'::jsonb,
    ease DOUBLE PRECISION NOT NULL DEFAULT 2.5,
    interval_days INTEGER NOT NULL DEFAULT 0,
    reps INTEGER NOT NULL DEFAULT 0,
    lapses INTEGER NOT NULL DEFAULT 0,
    due TEXT NOT NULL,
    created_at BIGINT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS memora_reviews (
    id UUID PRIMARY KEY,
    card_id UUID NOT NULL REFERENCES memora_cards(id) ON DELETE CASCADE,
    deck_id UUID NOT NULL REFERENCES memora_decks(id) ON DELETE CASCADE,
    quality INTEGER NOT NULL,
    reviewed_at BIGINT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_memora_cards_deck ON memora_cards(deck_id);
  CREATE INDEX IF NOT EXISTS idx_memora_reviews_deck ON memora_reviews(deck_id);
`;

/* ---------- ubah baris database -> bentuk yang dipakai frontend ---------- */
function mapDeck(r) {
  return { id: r.id, title: r.title, createdAt: Number(r.created_at) };
}

function mapCard(r) {
  return {
    id: r.id,
    deckId: r.deck_id,
    type: r.type,
    front: r.front,
    answer: r.answer,
    back: r.back,
    distractors: r.distractors || [],
    ease: Number(r.ease),
    interval: r.interval_days,
    reps: r.reps,
    lapses: r.lapses,
    due: r.due,
    createdAt: Number(r.created_at)
  };
}

function mapReview(r) {
  return {
    id: r.id,
    cardId: r.card_id,
    deckId: r.deck_id,
    quality: r.quality,
    reviewedAt: Number(r.reviewed_at)
  };
}

/* ---------- app web ---------- */
const app = express();
app.use(express.json({ limit: '2mb' }));

// Jangan pernah menyajikan file sensitif / isi node_modules
app.use(function (req, res, next) {
  const terlarang = req.path.startsWith('/node_modules') ||
    req.path.startsWith('/.') ||
    ['/server.js', '/package.json', '/package-lock.json', '/jalankan.bat'].indexOf(req.path) !== -1;

  if (terlarang) {
    res.status(404).end();
    return;
  }
  next();
});

// Pembungkus supaya error di route async otomatis tertangkap
function bungkus(fn) {
  return function (req, res, next) {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

/* ------------------- API ------------------- */

app.get('/api/health', bungkus(async function (req, res) {
  const hasil = await pool.query('SELECT NOW() AS sekarang');
  res.json({ ok: true, database: 'terhubung', waktu: hasil.rows[0].sekarang });
}));

// Semua materi
app.get('/api/decks', bungkus(async function (req, res) {
  const hasil = await pool.query('SELECT * FROM memora_decks ORDER BY created_at DESC');
  res.json(hasil.rows.map(mapDeck));
}));

// Simpan satu materi
app.post('/api/decks', bungkus(async function (req, res) {
  const data = req.body || {};
  if (!data.id || !data.title) {
    res.status(400).json({ error: 'id dan title wajib diisi' });
    return;
  }

  await pool.query(
    `INSERT INTO memora_decks (id, title, created_at)
     VALUES ($1, $2, $3)
     ON CONFLICT (id) DO UPDATE SET title = EXCLUDED.title`,
    [data.id, String(data.title).slice(0, 200), data.createdAt || Date.now()]
  );

  res.status(201).json({ ok: true });
}));

// Hapus materi (kartu & riwayat otomatis ikut terhapus)
app.delete('/api/decks/:id', bungkus(async function (req, res) {
  await pool.query('DELETE FROM memora_decks WHERE id = $1', [req.params.id]);
  res.json({ ok: true });
}));

// Semua kartu
app.get('/api/cards', bungkus(async function (req, res) {
  const hasil = await pool.query('SELECT * FROM memora_cards ORDER BY created_at ASC');
  res.json(hasil.rows.map(mapCard));
}));

// Simpan banyak kartu sekaligus (dipakai setelah "Buat kartu otomatis")
app.post('/api/cards/bulk', bungkus(async function (req, res) {
  const daftar = req.body && Array.isArray(req.body.cards) ? req.body.cards : [];
  if (daftar.length === 0) {
    res.json({ ok: true, inserted: 0 });
    return;
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    for (const c of daftar) {
      await client.query(
        `INSERT INTO memora_cards
           (id, deck_id, type, front, answer, back, distractors, ease, interval_days, reps, lapses, due, created_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb,$8,$9,$10,$11,$12,$13)
         ON CONFLICT (id) DO UPDATE SET
           front = EXCLUDED.front,
           answer = EXCLUDED.answer,
           back = EXCLUDED.back,
           distractors = EXCLUDED.distractors`,
        [
          c.id, c.deckId, c.type, c.front, c.answer, c.back,
          JSON.stringify(c.distractors || []),
          c.ease || 2.5, c.interval || 0, c.reps || 0, c.lapses || 0,
          c.due, c.createdAt || Date.now()
        ]
      );
    }

    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }

  res.status(201).json({ ok: true, inserted: daftar.length });
}));

// Update jadwal satu kartu setelah dinilai
app.put('/api/cards/:id', bungkus(async function (req, res) {
  const c = req.body || {};

  const hasil = await pool.query(
    `UPDATE memora_cards
       SET ease = $2, interval_days = $3, reps = $4, lapses = $5, due = $6
     WHERE id = $1`,
    [req.params.id, c.ease, c.interval, c.reps, c.lapses, c.due]
  );

  if (hasil.rowCount === 0) {
    res.status(404).json({ error: 'Kartu tidak ditemukan' });
    return;
  }

  res.json({ ok: true });
}));

// Semua riwayat ulangan
app.get('/api/reviews', bungkus(async function (req, res) {
  const hasil = await pool.query('SELECT * FROM memora_reviews ORDER BY reviewed_at ASC');
  res.json(hasil.rows.map(mapReview));
}));

// Catat satu ulangan
app.post('/api/reviews', bungkus(async function (req, res) {
  const r = req.body || {};
  if (!r.id || !r.cardId || !r.deckId) {
    res.status(400).json({ error: 'data review tidak lengkap' });
    return;
  }

  await pool.query(
    `INSERT INTO memora_reviews (id, card_id, deck_id, quality, reviewed_at)
     VALUES ($1,$2,$3,$4,$5)
     ON CONFLICT (id) DO NOTHING`,
    [r.id, r.cardId, r.deckId, r.quality, r.reviewedAt || Date.now()]
  );

  res.status(201).json({ ok: true });
}));

/* ------------------- file web ------------------- */
app.use(express.static(ROOT, {
  dotfiles: 'ignore',
  index: 'index.html'
}));

/* ------------------- penanganan error ------------------- */
app.use(function (err, req, res, next) {
  console.error('[server]', err.message);
  res.status(500).json({ error: 'Terjadi kesalahan di server.' });
});

/* ------------------- start ------------------- */

// Siapkan koneksi + tabel sekali saat server / function pertama kali dimuat.
// Di Vercel, promise ini ditunggu oleh api/index.js sebelum request diproses.
const siap = (async function () {
  await pool.query('SELECT 1');
  await pool.query(SKEMA);
})().catch(function (err) {
  console.error('[server] gagal menyiapkan database: ' + err.message);
  throw err;
});

async function mulai() {
  await siap;

  app.listen(PORT, function () {
    const url = 'http://localhost:' + PORT + '/';

    let infoDb = '';
    try {
      const u = new URL(DATABASE_URL);
      infoDb = u.host + u.pathname;
    } catch (e) { /* abaikan */ }

    console.log('');
    console.log('  ==============================================');
    console.log('   Memora sudah jalan!');
    console.log('   Buka di browser : ' + url);
    console.log('   Database        : ' + infoDb);
    console.log('   Tekan Ctrl + C  : berhenti');
    console.log('  ==============================================');
    console.log('');

    if (process.platform === 'win32') {
      exec('start "" "' + url + '"');
    } else if (process.platform === 'darwin') {
      exec('open "' + url + '"');
    } else {
      exec('xdg-open "' + url + '"');
    }
  });
}

// Jalankan server lokal hanya saat file ini dieksekusi langsung.
// Saat di-import api/index.js (Vercel), bagian ini tidak dijalankan.
if (require.main === module) {
  mulai().catch(function (err) {
    console.error('');
    console.error('  Gagal terhubung ke database:');
    console.error('  ' + err.message);
    console.error('');
    console.error('  Cek: internet aktif? DATABASE_URL di .env sudah benar?');
    console.error('');
    process.exit(1);
  });

  process.on('SIGINT', function () {
    pool.end().then(function () { process.exit(0); });
  });
}

module.exports = { app: app, pool: pool, siap: siap };
