/* =========================================================
   app.js — logika tampilan Memora
   ---------------------------------------------------------
   Semua tombol, perpindahan halaman, sesi review, kuis, dan
   statistik diatur di sini. Tidak pakai framework supaya
   gampang dibaca pemula.
   ========================================================= */

(function () {
  'use strict';

  const $ = function (sel) { return document.querySelector(sel); };
  const $$ = function (sel) { return Array.prototype.slice.call(document.querySelectorAll(sel)); };

  // Materi contoh, biar bisa langsung demo tanpa nyari file
  const CONTOH_MATERI = [
    'Fotosintesis adalah proses tumbuhan hijau mengubah energi cahaya matahari menjadi energi kimia.',
    'Proses fotosintesis terjadi di dalam kloroplas yang mengandung klorofil.',
    'Klorofil berfungsi menangkap cahaya matahari yang dibutuhkan tumbuhan.',
    'Fotosintesis membutuhkan air dan karbon dioksida sebagai bahan baku utama.',
    'Air diserap oleh akar tumbuhan dari dalam tanah.',
    'Karbon dioksida diperoleh tumbuhan dari udara melalui stomata pada daun.',
    'Hasil fotosintesis adalah glukosa dan oksigen.',
    'Glukosa digunakan tumbuhan sebagai sumber energi untuk tumbuh.',
    'Oksigen dilepaskan ke udara dan dimanfaatkan makhluk hidup lain untuk bernapas.',
    'Fotosintesis dibagi menjadi dua tahap yaitu reaksi terang dan reaksi gelap.',
    'Reaksi terang terjadi ketika ada cahaya matahari.',
    'Reaksi gelap tidak memerlukan cahaya matahari secara langsung.',
    'Reaksi gelap disebut juga siklus Calvin.',
    'Pada siklus Calvin terjadi pengikatan karbon dioksida menjadi glukosa.',
    'Faktor yang mempengaruhi fotosintesis antara lain intensitas cahaya, suhu, dan kadar air.',
    'Semakin tinggi intensitas cahaya maka fotosintesis semakin cepat sampai batas tertentu.'
  ].join(' ');

  const state = {
    view: 'home',
    decks: [],
    cards: [],
    pending: null,
    session: null
  };

  let templateReview = '';
  let templateQuiz = '';
  let timerToast = null;

  /* ---------------------------------------------------------
     UTILITAS
     --------------------------------------------------------- */

  function uid() {
    if (window.crypto && typeof window.crypto.randomUUID === 'function') {
      return window.crypto.randomUUID();
    }
    return 'id-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 9);
  }

  function escapeHtml(teks) {
    return String(teks).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function acak(array) {
    const hasil = array.slice();
    for (let i = hasil.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = hasil[i];
      hasil[i] = hasil[j];
      hasil[j] = tmp;
    }
    return hasil;
  }

  function toast(pesan) {
    const el = $('#toast');
    el.textContent = pesan;
    el.classList.remove('hidden');
    // paksa browser menghitung ulang style sebelum animasi
    void el.offsetWidth;
    el.classList.add('show');
    clearTimeout(timerToast);
    timerToast = setTimeout(function () {
      el.classList.remove('show');
      setTimeout(function () { el.classList.add('hidden'); }, 220);
    }, 2800);
  }

  function labelTanggal(ts) {
    return new Date(ts).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
  }

  /* ---------------------------------------------------------
     NAVIGASI ANTAR HALAMAN
     --------------------------------------------------------- */

  function tampilkanView(nama) {
    state.view = nama;

    $$('.view').forEach(function (v) { v.classList.add('hidden'); });
    const target = document.getElementById('view-' + nama);
    if (target) target.classList.remove('hidden');

    $$('.nav-btn').forEach(function (b) {
      b.classList.toggle('active', b.dataset.view === nama);
    });

    window.scrollTo({ top: 0, behavior: 'smooth' });

    if (nama === 'home') refreshHome();
    if (nama === 'stats') refreshStats();
  }

  function bindNavigasi() {
    // Tombol menu atas
    $$('.nav-btn').forEach(function (btn) {
      btn.addEventListener('click', function () { tampilkanView(btn.dataset.view); });
    });

    // Semua elemen dengan data-go
    document.addEventListener('click', function (e) {
      const target = e.target.closest('[data-go]');
      if (!target) return;
      e.preventDefault();
      tampilkanView(target.dataset.go);
    });
  }

  /* ---------------------------------------------------------
     DATA
     --------------------------------------------------------- */

  function muatData() {
    return Promise.all([DB.getAll('decks'), DB.getAll('cards')]).then(function (hasil) {
      state.decks = hasil[0];
      state.cards = hasil[1];
    });
  }

  function statistikDeck(deckId) {
    const kartu = state.cards.filter(function (c) { return c.deckId === deckId; });
    const due = kartu.filter(function (c) { return SRS.isDue(c); }).length;
    return { total: kartu.length, due: due };
  }

  function hitungStreak(daftarReview) {
    if (daftarReview.length === 0) return 0;

    const hariAda = new Set();
    daftarReview.forEach(function (r) {
      hariAda.add(SRS.dateStr(new Date(r.reviewedAt)));
    });

    const kursor = new Date();
    if (!hariAda.has(SRS.dateStr(kursor))) {
      // boleh dihitung mulai dari kemarin
      kursor.setDate(kursor.getDate() - 1);
      if (!hariAda.has(SRS.dateStr(kursor))) return 0;
    }

    let streak = 0;
    while (hariAda.has(SRS.dateStr(kursor))) {
      streak += 1;
      kursor.setDate(kursor.getDate() - 1);
    }
    return streak;
  }

  /* ---------------------------------------------------------
     HALAMAN BERANDA
     --------------------------------------------------------- */

  function refreshHome() {
    return muatData()
      .then(function () { return DB.getAll('reviews'); })
      .then(function (reviews) {
        const due = state.cards.filter(function (c) { return SRS.isDue(c); }).length;

        $('#stat-due').textContent = due;
        $('#stat-cards').textContent = state.cards.length;
        $('#stat-decks').textContent = state.decks.length;
        $('#stat-streak').textContent = hitungStreak(reviews) + ' hari';

        const list = $('#deck-list');
        const kosong = $('#home-empty');

        if (state.decks.length === 0) {
          list.innerHTML = '';
          kosong.classList.remove('hidden');
          return;
        }

        kosong.classList.add('hidden');

        // Materi dengan kartu jatuh tempo tampil paling atas
        const urut = state.decks.slice().sort(function (a, b) {
          const sa = statistikDeck(a.id);
          const sb = statistikDeck(b.id);
          if (sb.due !== sa.due) return sb.due - sa.due;
          return (b.createdAt || 0) - (a.createdAt || 0);
        });

        list.innerHTML = urut.map(function (deck) {
          const s = statistikDeck(deck.id);
          const infoDue = s.due > 0
            ? '<span class="due">' + s.due + ' jatuh tempo</span>'
            : 'semua sudah diulang';
          return '' +
            '<article class="deck-card" data-id="' + deck.id + '">' +
              '<div class="deck-main">' +
                '<h3>' + escapeHtml(deck.title) + '</h3>' +
                '<p class="muted">' + s.total + ' kartu · ' + infoDue + '</p>' +
              '</div>' +
              '<div class="deck-actions">' +
                '<button class="btn ghost" data-action="review" data-id="' + deck.id + '"' + (s.total === 0 ? ' disabled' : '') + '>' +
                  'Review' + (s.due > 0 ? ' (' + s.due + ')' : '') +
                '</button>' +
                '<button class="btn primary" data-action="quiz" data-id="' + deck.id + '"' + (s.total === 0 ? ' disabled' : '') + '>Kuis</button>' +
                '<button class="btn ghost" data-action="delete" data-id="' + deck.id + '" title="Hapus materi">Hapus</button>' +
              '</div>' +
            '</article>';
        }).join('');
      })
      .catch(function (err) {
        console.error(err);
        toast('Gagal memuat data dari database. Pastikan server dan internet aktif.');
      });
  }

  function bindBeranda() {
    $('#deck-list').addEventListener('click', function (e) {
      const btn = e.target.closest('button[data-action]');
      if (!btn) return;

      const id = btn.dataset.id;
      if (btn.dataset.action === 'review') mulaiReview(id);
      if (btn.dataset.action === 'quiz') mulaiKuis(id);
      if (btn.dataset.action === 'delete') hapusDeck(id);
    });
  }

  function hapusDeck(id) {
    const deck = state.decks.find(function (d) { return d.id === id; });
    if (!deck) return;

    if (!confirm('Hapus materi "' + deck.title + '" beserta semua kartunya?')) return;

    // Di database, kartu & riwayat ikut terhapus otomatis (ON DELETE CASCADE)
    DB.del('decks', id).then(function () {
      toast('Materi dihapus.');
      refreshHome();
    }).catch(function (err) {
      console.error(err);
      toast('Gagal menghapus materi.');
    });
  }

  /* ---------------------------------------------------------
     HALAMAN TAMBAH MATERI
     --------------------------------------------------------- */

  function bindTambah() {
    $('#btn-sample').addEventListener('click', function () {
      const judul = $('#add-title');
      if (!judul.value.trim()) judul.value = 'Fotosintesis — Biologi';
      $('#add-text').value = CONTOH_MATERI;
      toast('Contoh materi dimuat. Klik "Buat kartu otomatis".');
    });

    $('#file-input').addEventListener('change', function (e) {
      const file = e.target.files[0];
      if (!file) return;

      toast('Membaca file...');

      const baca = /\.pdf$/i.test(file.name) ? bacaPdf(file) : file.text();

      baca.then(function (teks) {
        teks = (teks || '').trim();
        if (teks.length < 40) {
          toast('Isi file sedikit/kosong. Kalau PDF hasil scan, coba copy-paste teksnya.');
          return;
        }
        $('#add-text').value = teks;
        const judul = $('#add-title');
        if (!judul.value.trim()) judul.value = file.name.replace(/\.[^.]+$/, '');
        toast('Materi berhasil dibaca.');
      }).catch(function (err) {
        console.error(err);
        toast('Gagal membaca file. Coba copy-paste teksnya.');
      });
    });

    $('#btn-generate').addEventListener('click', buatPratinjau);
    $('#btn-save-cards').addEventListener('click', simpanKartu);
    $('#btn-discard').addEventListener('click', function () {
      state.pending = null;
      $('#preview-wrap').classList.add('hidden');
      toast('Dibatalkan.');
    });
  }

  function bacaPdf(file) {
    if (typeof window.pdfjsLib === 'undefined') {
      return Promise.reject(new Error('pdf.js belum termuat (butuh internet sekali saja).'));
    }

    window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'vendor/pdf.worker.min.js';

    return file.arrayBuffer().then(function (buffer) {
      return window.pdfjsLib.getDocument({ data: buffer }).promise;
    }).then(function (pdf) {
      const halaman = [];
      for (let i = 1; i <= pdf.numPages; i++) halaman.push(i);

      // Baca halaman satu per satu (berurutan) supaya urutan teks benar
      return halaman.reduce(function (janji, nomor) {
        return janji.then(function (kumpulanTeks) {
          return pdf.getPage(nomor).then(function (page) {
            return page.getTextContent().then(function (content) {
              const teks = content.items.map(function (item) { return item.str; }).join(' ');
              kumpulanTeks.push(teks);
              return kumpulanTeks;
            });
          });
        });
      }, Promise.resolve([]));
    }).then(function (daftarTeks) {
      return daftarTeks.join('\n');
    });
  }

  function buatPratinjau() {
    const judul = $('#add-title').value.trim();
    const teks = $('#add-text').value.trim();

    if (!judul) {
      toast('Isi judul materi dulu ya.');
      $('#add-title').focus();
      return;
    }
    if (teks.length < 120) {
      toast('Materi terlalu pendek. Minimal sekitar 3–4 kalimat.');
      $('#add-text').focus();
      return;
    }

    const kartu = Generator.buildCards(teks, { maxCards: 30 });

    if (kartu.length === 0) {
      toast('Belum bisa membuat kartu dari teks ini. Coba materi yang lebih lengkap.');
      return;
    }

    state.pending = { judul: judul, teks: teks, kartu: kartu };
    renderPratinjau(kartu);
  }

  function renderPratinjau(kartu) {
    $('#preview-count').textContent = kartu.length;

    $('#preview-list').innerHTML = kartu.map(function (c) {
      const label = c.type === 'cloze' ? 'Isi titik' : 'Definisi';
      return '' +
        '<div class="preview-card">' +
          '<span class="badge ' + c.type + '">' + label + '</span>' +
          '<p class="preview-front">' + escapeHtml(c.front) + '</p>' +
          '<p class="preview-back"><strong>Jawaban:</strong> ' + escapeHtml(c.answer) + '</p>' +
          '<p class="preview-back muted">' + escapeHtml(c.back) + '</p>' +
        '</div>';
    }).join('');

    $('#preview-wrap').classList.remove('hidden');
    $('#preview-wrap').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function simpanKartu() {
    const pending = state.pending;
    if (!pending) return;

    const deckId = uid();
    const sekarang = Date.now();
    const hariIni = SRS.todayStr();

    const deck = {
      id: deckId,
      title: pending.judul,
      createdAt: sekarang
    };

    const kartu = pending.kartu.map(function (c) {
      return {
        id: uid(),
        deckId: deckId,
        type: c.type,
        front: c.front,
        answer: c.answer,
        back: c.back,
        distractors: c.distractors || [],
        ease: 2.5,
        interval: 0,
        reps: 0,
        lapses: 0,
        due: hariIni,
        createdAt: sekarang
      };
    });

    DB.put('decks', deck)
      .then(function () { return DB.putMany('cards', kartu); })
      .then(function () {
        state.pending = null;
        $('#preview-wrap').classList.add('hidden');
        $('#add-title').value = '';
        $('#add-text').value = '';
        $('#file-input').value = '';
        toast('Mantap! ' + kartu.length + ' kartu tersimpan.');
        tampilkanView('home');
      })
      .catch(function (err) {
        console.error(err);
        toast('Gagal menyimpan kartu.');
      });
  }

  /* ---------------------------------------------------------
     REVIEW (belajar dengan kartu)
     --------------------------------------------------------- */

  function resetReview() {
    if (templateReview) $('#review-stage').innerHTML = templateReview;
  }

  function mulaiReview(deckId) {
    muatData().then(function () {
      const deck = state.decks.find(function (d) { return d.id === deckId; });
      const kartu = state.cards.filter(function (c) { return c.deckId === deckId; });

      if (kartu.length === 0) {
        toast('Belum ada kartu di materi ini.');
        return;
      }

      let antrean = kartu.filter(function (c) { return SRS.isDue(c); });
      let mode = 'due';

      if (antrean.length === 0) {
        // Tidak ada yang jatuh tempo: ulang lebih awal, ambil 10 acak
        antrean = acak(kartu).slice(0, Math.min(10, kartu.length));
        mode = 'ahead';
      } else {
        antrean = acak(antrean);
      }

      state.session = {
        kind: 'review',
        deckId: deckId,
        judulDeck: deck ? deck.title : 'Materi',
        kartu: antrean,
        index: 0,
        revealed: false,
        processing: false,
        mode: mode,
        hitung: { 2: 0, 3: 0, 4: 0, 5: 0 }
      };

      resetReview();
      renderKartuReview();
      tampilkanView('review');
    });
  }

  function formatFront(kartu) {
    if (kartu.type === 'cloze') {
      return escapeHtml(kartu.front).replace(/_____/g, '<span class="blank">_____</span>');
    }
    return escapeHtml(kartu.front);
  }

  function renderKartuReview() {
    const sesi = state.session;
    if (!sesi || sesi.kind !== 'review') return;

    if (sesi.index >= sesi.kartu.length) {
      renderReviewSelesai();
      return;
    }

    const kartu = sesi.kartu[sesi.index];
    sesi.revealed = false;

    $('#review-deck').textContent = sesi.judulDeck + (sesi.mode === 'ahead' ? ' · ulang lebih awal' : '');
    $('#review-counter').textContent = (sesi.index + 1) + ' / ' + sesi.kartu.length;
    $('#review-progress-bar').style.width = ((sesi.index / sesi.kartu.length) * 100) + '%';

    const badge = $('#review-type');
    badge.textContent = kartu.type === 'cloze' ? 'Isi titik' : 'Definisi';
    badge.className = 'badge ' + kartu.type;

    $('#review-front').innerHTML = formatFront(kartu);

    const kotakJawaban = $('#review-answer');
    kotakJawaban.classList.add('hidden');
    kotakJawaban.innerHTML =
      '<p class="answer-term">' + escapeHtml(kartu.answer) + '</p>' +
      '<p class="muted answer-full">' + escapeHtml(kartu.back) + '</p>';

    $('#review-show').classList.remove('hidden');
    $('#review-rating').classList.add('hidden');
  }

  function bukaJawaban() {
    const sesi = state.session;
    if (!sesi || sesi.kind !== 'review') return;
    if (sesi.index >= sesi.kartu.length) return;
    if (sesi.revealed) return;

    sesi.revealed = true;
    $('#review-show').classList.add('hidden');
    $('#review-answer').classList.remove('hidden');
    $('#review-rating').classList.remove('hidden');
  }

  function nilaiKartu(quality) {
    const sesi = state.session;
    if (!sesi || sesi.kind !== 'review') return;
    if (!sesi.revealed) return;
    if (sesi.index >= sesi.kartu.length) return;
    if (sesi.processing) return; // cegah klik ganda

    sesi.processing = true;
    const kartu = sesi.kartu[sesi.index];
    const kartuBaru = SRS.schedule(kartu, quality);

    DB.put('cards', kartuBaru)
      .then(function () {
        return DB.put('reviews', {
          id: uid(),
          cardId: kartu.id,
          deckId: sesi.deckId,
          quality: quality,
          reviewedAt: Date.now()
        });
      })
      .then(function () {
        sesi.processing = false;
        sesi.hitung[quality] = (sesi.hitung[quality] || 0) + 1;
        sesi.index += 1;
        renderKartuReview();
      })
      .catch(function (err) {
        sesi.processing = false;
        console.error(err);
        toast('Gagal menyimpan hasil review.');
      });
  }

  function renderReviewSelesai() {
    const sesi = state.session;

    $('#review-progress-bar').style.width = '100%';

    $('#review-stage').innerHTML = '' +
      '<div class="done-box">' +
        '<div class="done-emoji">🎉</div>' +
        '<h2>Sesi selesai!</h2>' +
        '<p class="muted">' + sesi.kartu.length + ' kartu sudah kamu ulang. Jadwal ulangan berikutnya sudah diatur otomatis.</p>' +
        '<div class="tally">' +
          '<div><span>' + (sesi.hitung[2] || 0) + '</span><small>Lagi</small></div>' +
          '<div><span>' + (sesi.hitung[3] || 0) + '</span><small>Susah</small></div>' +
          '<div><span>' + (sesi.hitung[4] || 0) + '</span><small>Oke</small></div>' +
          '<div><span>' + (sesi.hitung[5] || 0) + '</span><small>Gampang</small></div>' +
        '</div>' +
        '<button class="btn primary" data-go="home" type="button">Kembali ke beranda</button>' +
      '</div>';
  }

  function bindReview() {
    $('#review-stage').addEventListener('click', function (e) {
      if (e.target.closest('#review-show')) {
        bukaJawaban();
        return;
      }
      const rate = e.target.closest('[data-q]');
      if (rate) {
        nilaiKartu(Number(rate.dataset.q));
      }
    });
  }

  /* ---------------------------------------------------------
     KUIS (pilihan ganda)
     --------------------------------------------------------- */

  function resetKuis() {
    if (templateQuiz) $('#quiz-stage').innerHTML = templateQuiz;
  }

  function mulaiKuis(deckId) {
    muatData().then(function () {
      const deck = state.decks.find(function (d) { return d.id === deckId; });

      let kartu = state.cards.filter(function (c) {
        return c.deckId === deckId &&
          c.type === 'cloze' &&
          (c.distractors || []).length >= 2;
      });

      if (kartu.length === 0) {
        toast('Kuis butuh kartu isi-titik. Materi ini belum punya.');
        return;
      }

      kartu = acak(kartu).slice(0, Math.min(10, kartu.length));

      state.session = {
        kind: 'quiz',
        deckId: deckId,
        judulDeck: deck ? deck.title : 'Materi',
        soal: kartu.map(function (c) {
          const pilihan = acak([c.answer].concat(c.distractors.slice(0, 3)));
          return { kartu: c, pilihan: pilihan, dipilih: null };
        }),
        index: 0,
        skor: 0
      };

      resetKuis();
      renderSoalKuis();
      tampilkanView('quiz');
    });
  }

  function renderSoalKuis() {
    const sesi = state.session;
    if (!sesi || sesi.kind !== 'quiz') return;

    if (sesi.index >= sesi.soal.length) {
      renderKuisSelesai();
      return;
    }

    const soal = sesi.soal[sesi.index];

    $('#quiz-deck').textContent = sesi.judulDeck;
    $('#quiz-counter').textContent = (sesi.index + 1) + ' / ' + sesi.soal.length;
    $('#quiz-score').textContent = sesi.skor;
    $('#quiz-progress-bar').style.width = ((sesi.index / sesi.soal.length) * 100) + '%';
    $('#quiz-front').innerHTML = formatFront(soal.kartu);

    $('#quiz-feedback').classList.add('hidden');
    $('#quiz-next').classList.add('hidden');

    $('#quiz-options').innerHTML = soal.pilihan.map(function (opt, i) {
      return '<button class="option" data-opt="' + i + '" type="button">' + escapeHtml(opt) + '</button>';
    }).join('');
  }

  function jawabKuis(indeksPilihan) {
    const sesi = state.session;
    if (!sesi || sesi.kind !== 'quiz') return;

    const soal = sesi.soal[sesi.index];
    if (soal.dipilih !== null) return;

    const dipilih = soal.pilihan[indeksPilihan];
    soal.dipilih = dipilih;
    const benar = dipilih === soal.kartu.answer;

    if (benar) sesi.skor += 1;

    $$('#quiz-options .option').forEach(function (btn, i) {
      btn.disabled = true;
      if (soal.pilihan[i] === soal.kartu.answer) {
        btn.classList.add('correct');
      } else if (i === indeksPilihan) {
        btn.classList.add('wrong');
      }
    });

    const feedback = $('#quiz-feedback');
    feedback.classList.remove('hidden', 'good', 'bad');
    feedback.classList.add(benar ? 'good' : 'bad');

    if (benar) {
      feedback.innerHTML = '<strong>Benar!</strong>' + escapeHtml(soal.kartu.back);
    } else {
      feedback.innerHTML =
        '<strong>Kurang tepat.</strong>' +
        'Jawaban yang benar: <b>' + escapeHtml(soal.kartu.answer) + '</b>.<br>' +
        escapeHtml(soal.kartu.back);
    }

    $('#quiz-score').textContent = sesi.skor;
    $('#quiz-next').classList.remove('hidden');
  }

  function lanjutKuis() {
    state.session.index += 1;
    renderSoalKuis();
  }

  function renderKuisSelesai() {
    const sesi = state.session;
    const total = sesi.soal.length;
    const persen = Math.round((sesi.skor / total) * 100);

    $('#quiz-progress-bar').style.width = '100%';

    let pesan = 'Terus latihan, kamu pasti bisa!';
    let emoji = '💪';
    if (persen >= 80) { pesan = 'Luar biasa, kamu sudah paham materinya!'; emoji = '🏆'; }
    else if (persen >= 60) { pesan = 'Bagus! Sedikit lagi jadi sempurna.'; emoji = '👏'; }

    $('#quiz-stage').innerHTML = '' +
      '<div class="done-box">' +
        '<div class="done-emoji">' + emoji + '</div>' +
        '<h2>Kuis selesai!</h2>' +
        '<p class="muted">' + pesan + '</p>' +
        '<div class="tally">' +
          '<div><span>' + sesi.skor + '</span><small>Benar</small></div>' +
          '<div><span>' + (total - sesi.skor) + '</span><small>Salah</small></div>' +
          '<div><span>' + persen + '%</span><small>Nilai</small></div>' +
          '<div><span>' + total + '</span><small>Soal</small></div>' +
        '</div>' +
        '<div class="row" style="justify-content:center;margin-top:1.2rem">' +
          '<button class="btn ghost" data-go="home" type="button">Ke beranda</button>' +
          '<button class="btn primary" id="quiz-ulang" type="button">Ulangi kuis</button>' +
        '</div>' +
      '</div>';
  }

  function bindKuis() {
    // Satu listener di #quiz-stage saja, karena isinya diganti-ganti
    // setiap sesi (kalau dipasang di tombol, listener-nya hilang).
    $('#quiz-stage').addEventListener('click', function (e) {
      const pilihan = e.target.closest('[data-opt]');
      if (pilihan) {
        jawabKuis(Number(pilihan.dataset.opt));
        return;
      }
      if (e.target.closest('#quiz-next')) {
        lanjutKuis();
        return;
      }
      if (e.target.closest('#quiz-ulang')) {
        if (state.session) mulaiKuis(state.session.deckId);
      }
    });
  }

  /* ---------------------------------------------------------
     HALAMAN STATISTIK
     --------------------------------------------------------- */

  function refreshStats() {
    return Promise.all([muatData(), DB.getAll('reviews')]).then(function (hasil) {
      const reviews = hasil[1];
      const due = state.cards.filter(function (c) { return SRS.isDue(c); }).length;

      const semingguLalu = Date.now() - 7 * 24 * 60 * 60 * 1000;
      const reviewSeminggu = reviews.filter(function (r) { return r.reviewedAt >= semingguLalu; });
      const benar = reviewSeminggu.filter(function (r) { return r.quality >= 3; }).length;
      const akurasi = reviewSeminggu.length
        ? Math.round((benar / reviewSeminggu.length) * 100)
        : 0;

      $('#s-streak').textContent = hitungStreak(reviews) + ' hari';
      $('#s-reviews').textContent = reviews.length;
      $('#s-acc').textContent = akurasi + '%';
      $('#s-due').textContent = due;

      renderGrafik(reviews);
      renderPerDeck(reviews);
    });
  }

  function renderGrafik(reviews) {
    const hari = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      hari.push({
        key: SRS.dateStr(d),
        label: d.toLocaleDateString('id-ID', { weekday: 'short' }),
        jumlah: 0
      });
    }

    const peta = new Map();
    hari.forEach(function (h) { peta.set(h.key, h); });

    reviews.forEach(function (r) {
      const key = SRS.dateStr(new Date(r.reviewedAt));
      if (peta.has(key)) peta.get(key).jumlah += 1;
    });

    const maks = Math.max(1, Math.max.apply(null, hari.map(function (h) { return h.jumlah; })));

    $('#chart').innerHTML = hari.map(function (h) {
      const tinggi = Math.round((h.jumlah / maks) * 100);
      return '' +
        '<div class="bar-col">' +
          '<div class="bar-value">' + (h.jumlah || '') + '</div>' +
          '<div class="bar" style="height:' + Math.max(tinggi, 3) + '%"></div>' +
          '<div class="bar-label">' + escapeHtml(h.label) + '</div>' +
        '</div>';
    }).join('');
  }

  function renderPerDeck(reviews) {
    if (state.decks.length === 0) {
      $('#per-deck').innerHTML = '<p class="muted">Belum ada materi.</p>';
      return;
    }

    const jumlahReview = new Map();
    reviews.forEach(function (r) {
      jumlahReview.set(r.deckId, (jumlahReview.get(r.deckId) || 0) + 1);
    });

    $('#per-deck').innerHTML = state.decks.map(function (deck) {
      const s = statistikDeck(deck.id);
      const ulang = jumlahReview.get(deck.id) || 0;
      return '' +
        '<div class="per-deck-row">' +
          '<b>' + escapeHtml(deck.title) + '</b>' +
          '<span class="per-deck-meta">' + s.total + ' kartu · ' + s.due + ' jatuh tempo · ' + ulang + '× diulang</span>' +
        '</div>';
    }).join('');
  }

  /* ---------------------------------------------------------
     CEK LINGKUNGAN (biar pemula tidak bingung)
     --------------------------------------------------------- */

  function cekLingkungan() {
    if (location.protocol === 'file:') {
      const banner = document.createElement('div');
      banner.className = 'warn-banner';
      banner.innerHTML =
        '⚠️ Jalankan lewat <b>jalankan.bat</b> (atau <code>node server.js</code>), jangan double-click file HTML — aplikasi butuh server untuk mengakses database.';
      document.body.insertBefore(banner, document.body.firstChild);
    }
  }

  /* ---------------------------------------------------------
     SHORTCUT KEYBOARD
     --------------------------------------------------------- */

  function bindKeyboard() {
    document.addEventListener('keydown', function (e) {
      const sesi = state.session;

      if (state.view === 'review' && sesi && sesi.kind === 'review') {
        if (e.code === 'Space') {
          e.preventDefault();
          bukaJawaban();
          return;
        }
        if (sesi.revealed && ['1', '2', '3', '4'].indexOf(e.key) !== -1) {
          const peta = { '1': 2, '2': 3, '3': 4, '4': 5 };
          nilaiKartu(peta[e.key]);
        }
      }

      if (state.view === 'quiz' && sesi && sesi.kind === 'quiz') {
        if (e.code === 'Enter') {
          const tombolLanjut = $('#quiz-next');
          if (tombolLanjut && !tombolLanjut.classList.contains('hidden')) {
            lanjutKuis();
          }
        }
      }
    });
  }

  /* ---------------------------------------------------------
     START
     --------------------------------------------------------- */

  function init() {
    cekLingkungan();
    bindNavigasi();
    bindBeranda();
    bindTambah();
    bindReview();
    bindKuis();
    bindKeyboard();

    // Simpan tampilan asli review & kuis untuk dipulihkan tiap sesi baru
    templateReview = $('#review-stage').innerHTML;
    templateQuiz = $('#quiz-stage').innerHTML;

    refreshHome();
    tampilkanView('home');
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
