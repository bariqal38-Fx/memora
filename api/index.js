/* =========================================================
   api/index.js — entry point untuk Vercel
   ---------------------------------------------------------
   Vercel memanggil function ini untuk semua request /api/*.
   Express app dari server.js dipakai ulang, jadi route yang
   sama persis dengan versi lokal.
   ========================================================= */

const { app, siap } = require('../server');

module.exports = async function handler(req, res) {
  try {
    // Tabel dan koneksi Neon disiapkan sekali per instance function.
    await siap;
  } catch (err) {
    console.error('[api] database belum siap: ' + err.message);
    res.statusCode = 500;
    res.setHeader('content-type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ error: 'Database belum siap.' }));
    return;
  }

  return app(req, res);
};
