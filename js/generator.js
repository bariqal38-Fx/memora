/* =========================================================
   generator.js — pembuat kartu otomatis (tanpa internet!)
   ---------------------------------------------------------
   Cara kerjanya sederhana tapi lumayan pintar:

   1. Pecah teks materi menjadi kalimat.
   2. Cari "istilah penting" = kata yang sering muncul dan
      bukan kata umum (seperti "yang", "dan", "adalah").
   3. Untuk istilah teratas, buat kartu DEFINISI:
      "Apa yang dimaksud dengan X?" -> kalimat yang memuat X.
   4. Untuk kalimat yang memuat istilah penting, buat kartu
      ISI TITIK: kata pentingnya diganti garis bawah "_____".
   5. Tambahkan 3 pilihan jawaban salah (distractor) untuk kuis.

   Karena cuma memakai teks yang kamu masukkan sendiri, hasilnya
   tetap nyambung dengan materi dan tidak butuh API key.
   ========================================================= */

const Generator = (function () {

  // Kata-kata umum yang tidak layak dijadikan soal
  const KATA_UMUM = new Set([
    // Bahasa Indonesia
    'yang', 'dan', 'di', 'ke', 'dari', 'untuk', 'dengan', 'ini', 'itu', 'pada',
    'adalah', 'akan', 'tidak', 'juga', 'dalam', 'sebagai', 'karena', 'oleh',
    'dapat', 'bisa', 'atau', 'tetapi', 'tapi', 'sudah', 'telah', 'masih',
    'harus', 'kita', 'kami', 'mereka', 'saya', 'kamu', 'anda', 'dia', 'ia',
    'ada', 'menjadi', 'agar', 'supaya', 'jika', 'kalau', 'maka', 'saat',
    'ketika', 'setelah', 'sebelum', 'antara', 'tentang', 'bagi', 'secara',
    'lebih', 'sangat', 'paling', 'hanya', 'saja', 'pun', 'lah', 'kah', 'nya',
    'para', 'semua', 'setiap', 'beberapa', 'banyak', 'sedikit', 'hal', 'cara',
    'suatu', 'sebuah', 'seorang', 'tersebut', 'merupakan', 'yaitu', 'yakni',
    'misalnya', 'contoh', 'berikut', 'pertama', 'kedua', 'ketiga', 'juga',
    'antara', 'seperti', 'kepada', 'terhadap', 'melalui', 'sehingga', 'karena',
    'namun', 'sedang', 'sedangkan', 'bahwa', 'ialah', 'merupakan', 'dimana',
    'kapan', 'bagaimana', 'mengapa', 'siapa', 'apa', 'apakah', 'tersebut',
    'demikian', 'begitu', 'sangat', 'amat', 'cukup', 'perlu', 'ingin', 'mau',
    'buat', 'dll', 'dsb', 'tsb', 'yg', 'dgn', 'utk', 'sbg', 'dlm', 'krn',
    'semakin', 'makin', 'antara', 'melalui', 'terhadap', 'kepada', 'lain',
    'lainnya', 'seluruh', 'berbagai', 'terakhir', 'contohnya', 'misalnya',
    'tersendiri', 'umumnya', 'biasanya', 'kemudian', 'selanjutnya', 'akhirnya',
    // Bahasa Inggris (siapa tahu materi campuran)
    'the', 'and', 'for', 'with', 'this', 'that', 'from', 'are', 'was', 'were',
    'have', 'has', 'had', 'will', 'would', 'can', 'could', 'should', 'into',
    'their', 'there', 'these', 'those', 'which', 'what', 'when', 'where',
    'how', 'why', 'who', 'not', 'but', 'you', 'your', 'they', 'them', 'its',
    'our', 'out', 'all', 'any', 'each', 'more', 'most', 'some', 'such'
  ]);

  function escapeRegex(teks) {
    return teks.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  // Rapikan spasi berlebih
  function rapikan(teks) {
    return String(teks || '').replace(/\r/g, '').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
  }

  /*
    Pecah teks jadi kalimat tanpa memakai "lookbehind" regex,
    supaya tetap jalan di browser lama.
  */
  function pecahKalimat(teks) {
    const bersih = teks.replace(/\s+/g, ' ').trim();
    const hasil = [];
    let sekarang = '';

    for (let i = 0; i < bersih.length; i++) {
      const ch = bersih[i];
      sekarang += ch;

      if (ch === '.' || ch === '!' || ch === '?') {
        let j = i + 1;
        while (bersih[j] === ' ') j++;
        const berikut = bersih[j];

        // Kalimat baru kalau setelah titik ada huruf besar / angka / tanda kutip
        if (berikut === undefined || /[A-ZÀ-Ý0-9"“(]/.test(berikut)) {
          const kalimat = sekarang.trim();
          if (kalimat) hasil.push(kalimat);
          sekarang = '';
          i = j - 1;
        }
      }
    }

    if (sekarang.trim()) hasil.push(sekarang.trim());
    return hasil;
  }

  // Ambil kata-kata (huruf saja), buang angka & tanda baca
  function ambilKata(teks) {
    const cocok = teks.match(/[A-Za-zÀ-ÿ][A-Za-zÀ-ÿ'’-]{2,}/g);
    return cocok || [];
  }

  /*
    Pilih bentuk tulisan terbaik untuk sebuah kata.
    Contoh: "Fotosintesis" muncul di awal kalimat (kapital) dan juga
    di tengah kalimat (kecil). Kita utamakan bentuk huruf kecil,
    supaya hasil soal tidak aneh. Tapi singkatan seperti "DNA" tetap.
  */
  function bentukTerbaik(bentuk) {
    let pilihan = '';
    let skorTerbaik = -1;

    Object.keys(bentuk).forEach(function (kata) {
      const skor = bentuk[kata] + (/^[a-z]/.test(kata) ? 1000 : 0);
      if (skor > skorTerbaik) {
        skorTerbaik = skor;
        pilihan = kata;
      }
    });

    return pilihan;
  }

  // Cari istilah penting dari kumpulan kalimat
  function cariIstilah(kalimatList, batas) {
    const frekuensi = new Map();

    kalimatList.forEach(function (kalimat) {
      ambilKata(kalimat).forEach(function (kata) {
        const kecil = kata.toLowerCase();
        if (kecil.length < 4) return;
        if (KATA_UMUM.has(kecil)) return;
        if (/^\d+$/.test(kecil)) return;

        const data = frekuensi.get(kecil);
        if (data) {
          data.jumlah += 1;
          data.bentuk[kata] = (data.bentuk[kata] || 0) + 1;
        } else {
          const bentuk = {};
          bentuk[kata] = 1;
          frekuensi.set(kecil, { jumlah: 1, bentuk: bentuk });
        }
      });
    });

    const semua = [];
    frekuensi.forEach(function (data, kecil) {
      semua.push({
        lower: kecil,
        istilah: bentukTerbaik(data.bentuk),
        jumlah: data.jumlah
      });
    });

    // Utamakan yang muncul lebih dari sekali
    const kuat = semua.filter(function (t) { return t.jumlah >= 2; });
    kuat.sort(function (a, b) {
      return b.jumlah - a.jumlah || a.istilah.length - b.istilah.length;
    });

    let hasil = kuat.slice(0, batas);

    // Kalau kurang, tambah istilah yang cuma muncul sekali (pilih yang panjang)
    if (hasil.length < batas) {
      const cadangan = semua
        .filter(function (t) { return t.jumlah < 2; })
        .sort(function (a, b) { return b.istilah.length - a.istilah.length; });
      hasil = hasil.concat(cadangan.slice(0, batas - hasil.length));
    }

    return hasil;
  }

  // Apakah kalimat memuat istilah ini? (batas kata, bukan potongan kata)
  function memuat(kalimat, lower) {
    const pola = new RegExp('(^|[^A-Za-zÀ-ÿ])' + escapeRegex(lower) + '([^A-Za-zÀ-ÿ]|$)', 'i');
    return pola.test(kalimat);
  }

  // Ganti istilah di kalimat dengan garis bawah
  function gantiJadiTitik(kalimat, lower) {
    const pola = new RegExp('(^|[^A-Za-zÀ-ÿ])(' + escapeRegex(lower) + ')([^A-Za-zÀ-ÿ]|$)', 'i');
    if (!pola.test(kalimat)) return null;
    return kalimat.replace(pola, function (m, sebelum, kata, sesudah) {
      return sebelum + '_____' + sesudah;
    });
  }

  // Ambil beberapa istilah lain sebagai pilihan jawaban salah
  function pilihPengecoh(istilahList, jawabanLower, jumlah) {
    const kolam = istilahList.filter(function (t) { return t.lower !== jawabanLower; });
    // acak (Fisher-Yates)
    for (let i = kolam.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = kolam[i];
      kolam[i] = kolam[j];
      kolam[j] = tmp;
    }
    return kolam.slice(0, jumlah).map(function (t) { return t.istilah; });
  }

  /*
    Fungsi utama. Mengembalikan array kartu siap simpan.
    opsi: { maxCards, withDefinitions }
  */
  function buildCards(teksMateri, opsi) {
    opsi = Object.assign({ maxCards: 30, withDefinitions: true }, opsi || {});
    const teks = rapikan(teksMateri);
    const semuaKalimat = pecahKalimat(teks);

    // Pilih kalimat yang layak dijadikan soal (tidak terlalu pendek/panjang)
    const kalimatLayak = semuaKalimat.filter(function (k) {
      const jumlahKata = k.split(/\s+/).length;
      return k.length >= 30 && k.length <= 280 && jumlahKata >= 5;
    });

    if (kalimatLayak.length === 0) return [];

    const istilahList = cariIstilah(kalimatLayak, Math.max(12, Math.ceil(opsi.maxCards * 0.8)));
    if (istilahList.length < 2) return [];

    const kartu = [];
    const kalimatTerpakai = new Set();
    const frontTerpakai = new Set();

    function tambahKartu(kartuBaru) {
      if (frontTerpakai.has(kartuBaru.front)) return;
      if (kartu.length >= opsi.maxCards) return;
      frontTerpakai.add(kartuBaru.front);
      kartu.push(kartuBaru);
    }

    // ---- 1) Kartu definisi untuk istilah teratas ----
    if (opsi.withDefinitions) {
      // Jangan sampai kartu definisi menghabiskan semua kalimat,
      // sisakan cukup banyak untuk kartu isi titik (bahan kuis).
      const batasDefinisi = Math.min(
        Math.max(1, Math.floor(opsi.maxCards * 0.3)),
        Math.max(1, Math.ceil(kalimatLayak.length * 0.35))
      );

      for (let i = 0; i < istilahList.length && kartu.length < batasDefinisi; i++) {
        const istilah = istilahList[i];
        let kalimat = null;

        for (let j = 0; j < kalimatLayak.length; j++) {
          if (kalimatTerpakai.has(kalimatLayak[j])) continue;
          if (memuat(kalimatLayak[j], istilah.lower)) {
            kalimat = kalimatLayak[j];
            break;
          }
        }

        if (!kalimat) continue;
        kalimatTerpakai.add(kalimat);

        tambahKartu({
          type: 'define',
          front: 'Apa yang dimaksud dengan "' + istilah.istilah + '"?',
          answer: istilah.istilah,
          back: kalimat,
          distractors: pilihPengecoh(istilahList, istilah.lower, 3)
        });
      }
    }

    // ---- 2) Kartu isi titik dari kalimat yang memuat istilah penting ----
    for (let i = 0; i < kalimatLayak.length; i++) {
      if (kartu.length >= opsi.maxCards) break;

      const kalimat = kalimatLayak[i];
      if (kalimatTerpakai.has(kalimat)) continue;

      // Cari istilah paling penting yang ada di kalimat ini
      let terpilih = null;
      for (let j = 0; j < istilahList.length; j++) {
        if (memuat(kalimat, istilahList[j].lower)) {
          terpilih = istilahList[j];
          break;
        }
      }
      if (!terpilih) continue;

      const bertitik = gantiJadiTitik(kalimat, terpilih.lower);
      if (!bertitik) continue;

      kalimatTerpakai.add(kalimat);

      tambahKartu({
        type: 'cloze',
        front: bertitik,
        answer: terpilih.istilah,
        back: kalimat,
        distractors: pilihPengecoh(istilahList, terpilih.lower, 3)
      });
    }

    return kartu;
  }

  return {
    buildCards: buildCards
  };
})();
