/* =========================================================
   db.js — penghubung frontend ke database (lewat server)
   ---------------------------------------------------------
   Dulu data disimpan di IndexedDB browser. Sekarang data
   disimpan di PostgreSQL (Neon) melalui API di server.js.

   Nama fungsinya sengaja dibuat sama seperti versi lama
   (getAll, put, putMany, del) supaya app.js tidak perlu
   diubah banyak.
   ========================================================= */

const DB = (function () {

  // Fungsi bantu untuk memanggil API
  async function minta(url, opsi) {
    const pengaturan = Object.assign({
      headers: { 'Content-Type': 'application/json' }
    }, opsi || {});

    const jawab = await fetch(url, pengaturan);

    if (!jawab.ok) {
      let pesan = 'HTTP ' + jawab.status;
      try {
        const data = await jawab.json();
        if (data && data.error) pesan = data.error;
      } catch (e) { /* respons bukan JSON */ }
      throw new Error(pesan);
    }

    if (jawab.status === 204) return null;

    const teks = await jawab.text();
    return teks ? JSON.parse(teks) : null;
  }

  // Ambil semua data dari satu "tabel"
  function getAll(namaTabel) {
    if (namaTabel === 'decks') return minta('/api/decks');
    if (namaTabel === 'cards') return minta('/api/cards');
    if (namaTabel === 'reviews') return minta('/api/reviews');
    return Promise.reject(new Error('Tabel tidak dikenal: ' + namaTabel));
  }

  // Simpan / perbarui satu data
  function put(namaTabel, data) {
    if (namaTabel === 'decks') {
      return minta('/api/decks', { method: 'POST', body: JSON.stringify(data) });
    }
    if (namaTabel === 'cards') {
      return minta('/api/cards/' + encodeURIComponent(data.id), {
        method: 'PUT',
        body: JSON.stringify(data)
      });
    }
    if (namaTabel === 'reviews') {
      return minta('/api/reviews', { method: 'POST', body: JSON.stringify(data) });
    }
    return Promise.reject(new Error('Tabel tidak dikenal: ' + namaTabel));
  }

  // Simpan banyak data sekaligus
  function putMany(namaTabel, daftar) {
    if (namaTabel === 'cards') {
      return minta('/api/cards/bulk', {
        method: 'POST',
        body: JSON.stringify({ cards: daftar })
      });
    }
    return Promise.all(daftar.map(function (d) { return put(namaTabel, d); }));
  }

  // Hapus satu data
  function del(namaTabel, id) {
    if (namaTabel === 'decks') {
      return minta('/api/decks/' + encodeURIComponent(id), { method: 'DELETE' });
    }
    return Promise.reject(new Error('Hapus ' + namaTabel + ' belum didukung.'));
  }

  // Pengganti index IndexedDB: ambil semua lalu saring di browser
  function getAllByIndex(namaTabel, namaIndex, nilai) {
    return getAll(namaTabel).then(function (daftar) {
      return daftar.filter(function (d) { return d[namaIndex] === nilai; });
    });
  }

  return {
    getAll: getAll,
    put: put,
    putMany: putMany,
    del: del,
    getAllByIndex: getAllByIndex
  };
})();
