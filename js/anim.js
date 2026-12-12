/* =========================================================
   anim.js — gerakan tampilan Memora
   ---------------------------------------------------------
   Memakai anime.js v4 (dimuat lokal dari vendor/).
   Semua animasi bersifat "hiasan": kalau library gagal dimuat
   atau pengguna memilih mengurangi gerak, aplikasi tetap jalan.
   ========================================================= */

(function () {
  'use strict';

  const anime = window.anime;
  const kurangiGerak = window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  if (!anime || kurangiGerak) return;

  const animate = anime.animate || anime;
  const stagger = typeof anime.stagger === 'function' ? anime.stagger : function () { return 0; };

  const $ = function (sel, root) { return (root || document).querySelector(sel); };
  const $$ = function (sel, root) {
    return Array.prototype.slice.call((root || document).querySelectorAll(sel));
  };

  // Animasi hanya boleh jalan saat elemennya benar-benar terlihat.
  function terlihat(el) {
    return !!(el && !el.closest('.view.hidden'));
  }

  // Jalankan animasi dengan aman; bersihkan transform setelah selesai
  // supaya efek hover CSS (translate/scale) tidak "terkunci" inline style.
  function jalankan(targets, opsi, bersihkanTransform) {
    if (!targets || targets.length === 0) return;
    const opsiAkhir = Object.assign({}, opsi);

    if (bersihkanTransform) {
      const sebelumnya = opsiAkhir.onComplete;
      opsiAkhir.onComplete = function (anim) {
        targets.forEach(function (el) { el.style.transform = ''; });
        if (typeof sebelumnya === 'function') sebelumnya(anim);
      };
    }

    try {
      animate(targets, opsiAkhir);
    } catch (err) {
      // Animasi tidak boleh membuat aplikasi error.
      console.warn('Animasi dilewati:', err.message);
    }
  }

  /* ---------------------------------------------------------
     1. MASUK KE HALAMAN
     --------------------------------------------------------- */
  function animasiMasuk(view) {
    if (!view || view.classList.contains('hidden')) return;

    const wrap = $('.wrap', view);
    if (!wrap) return;

    const blok = $$(':scope > *', wrap);
    jalankan(blok, {
      opacity: [0, 1],
      translateY: [18, 0],
      duration: 520,
      delay: stagger(45),
      ease: 'outQuad'
    });

    // Isi sesi review/kuis (kartu, pilihan, tombol) ikut muncul.
    const isiPenting = $$('.card-box, .options .option, .stage > .btn, .stage > .rating', view);
    if (isiPenting.length) {
      jalankan(isiPenting, {
        opacity: [0, 1],
        translateY: [12, 0],
        duration: 460,
        delay: 140 + stagger(45),
        ease: 'outQuad'
      }, true);
    }
  }

  const pengamatView = new MutationObserver(function (mutations) {
    let target = null;
    mutations.forEach(function (m) {
      const el = m.target;
      if (el.classList && el.classList.contains('view') && !el.classList.contains('hidden')) {
        target = el;
      }
    });
    if (target) animasiMasuk(target);
  });

  $$('.view').forEach(function (v) {
    pengamatView.observe(v, { attributes: true, attributeFilter: ['class'] });
  });

  /* ---------------------------------------------------------
     2. DAFTAR YANG DIISI OTOMATIS
     --------------------------------------------------------- */
  function pantauDaftar(selector, itemSelector, opsi) {
    const wadah = $(selector);
    if (!wadah) return;

    new MutationObserver(function () {
      if (!terlihat(wadah)) return;
      const items = $$(itemSelector, wadah);
      if (!items.length) return;

      jalankan(items, Object.assign({
        opacity: [0, 1],
        translateY: [12, 0],
        duration: 420,
        delay: stagger(38),
        ease: 'outQuad'
      }, opsi || {}), true);
    }).observe(wadah, { childList: true });
  }

  pantauDaftar('#deck-list', '.deck-card');
  pantauDaftar('#preview-list', '.preview-card');
  pantauDaftar('#per-deck', '.per-deck-row');

  /* ---------------------------------------------------------
     3. GRAFIK STATISTIK
     --------------------------------------------------------- */
  const chart = $('#chart');
  if (chart) {
    new MutationObserver(function () {
      if (!terlihat(chart)) return;

      const kolom = $$('.bar-col', chart);
      const bar = $$('.bar', chart);
      if (!kolom.length) return;

      jalankan(kolom, {
        opacity: [0, 1],
        translateY: [10, 0],
        duration: 430,
        delay: stagger(35),
        ease: 'outQuad'
      });

      jalankan(bar, {
        scaleY: [0, 1],
        duration: 620,
        delay: stagger(35),
        ease: 'outQuad'
      });
    }).observe(chart, { childList: true });
  }

  /* ---------------------------------------------------------
     4. REVIEW: KARTU BARU & JAWABAN
     --------------------------------------------------------- */
  const reviewCounter = $('#review-counter');
  if (reviewCounter) {
    let timer = null;
    new MutationObserver(function () {
      clearTimeout(timer);
      timer = setTimeout(function () {
        const box = $('#review-stage .card-box');
        if (!terlihat(box)) return;
        jalankan([box], {
          opacity: [0.35, 1],
          translateX: [12, 0],
          duration: 320,
          ease: 'outQuad'
        }, true);
      }, 40);
    }).observe(reviewCounter, { childList: true, characterData: true, subtree: true });
  }

  const reviewStage = $('#review-stage');
  if (reviewStage) {
    let answerAktif = null;
    let ratingAktif = null;
    let timer = null;

    function cekReview() {
      const answer = $('#review-answer');
      const rating = $('#review-rating');

      if (answer && answer.classList.contains('hidden')) answerAktif = null;
      if (rating && rating.classList.contains('hidden')) ratingAktif = null;
      if (!terlihat(reviewStage)) return;

      if (answer && !answer.classList.contains('hidden') && answer !== answerAktif) {
        answerAktif = answer;

        jalankan([answer], {
          opacity: [0, 1],
          translateY: [8, 0],
          duration: 300,
          ease: 'outQuad'
        });

        jalankan($$('.answer-term, .answer-full', answer), {
          opacity: [0, 1],
          translateY: [6, 0],
          duration: 340,
          delay: stagger(60),
          ease: 'outQuad'
        });
      }

      if (rating && !rating.classList.contains('hidden') && rating !== ratingAktif) {
        ratingAktif = rating;

        jalankan($$('.rate', rating), {
          opacity: [0, 1],
          translateY: [8, 0],
          scale: [0.96, 1],
          duration: 300,
          delay: stagger(45),
          ease: 'outQuad'
        }, true);
      }
    }

    // Observer menempel di stage (bukan di elemen jawaban/rating),
    // karena isi stage diganti ulang setiap sesi baru.
    new MutationObserver(function () {
      clearTimeout(timer);
      timer = setTimeout(cekReview, 30);
    }).observe(reviewStage, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['class']
    });
  }

  /* ---------------------------------------------------------
     5. KUIS: UMPAN BALIK & SKOR
     --------------------------------------------------------- */
  const quizStage = $('#quiz-stage');
  if (quizStage) {
    let kunciOpsi = null;
    let feedbackAktif = null;
    let timer = null;

    function cekKuis() {
      const options = $$('#quiz-options .option');
      const kunci = options.map(function (o) { return o.textContent; }).join('|');
      const feedback = $('#quiz-feedback');

      // Saat halaman kuis belum tampil, cukup catat isinya.
      // Animasi masuk halaman akan menanganinya.
      if (!terlihat(quizStage)) {
        kunciOpsi = kunci || null;
        return;
      }

      if (options.length && kunci !== kunciOpsi) {
        kunciOpsi = kunci;
        jalankan(options, {
          opacity: [0, 1],
          translateY: [12, 0],
          duration: 420,
          delay: stagger(38),
          ease: 'outQuad'
        }, true);
      }

      if (feedback && feedback.classList.contains('hidden')) feedbackAktif = null;
      if (feedback && !feedback.classList.contains('hidden') && feedback !== feedbackAktif) {
        feedbackAktif = feedback;

        jalankan([feedback], {
          opacity: [0, 1],
          translateY: [8, 0],
          duration: 300,
          ease: 'outQuad'
        }, true);
      }
    }

    // Sama seperti review: observer di stage, bukan di elemen yang
    // diganti ulang saat kuis baru dimulai.
    new MutationObserver(function () {
      clearTimeout(timer);
      timer = setTimeout(cekKuis, 30);
    }).observe(quizStage, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['class']
    });
  }

  const quizScore = $('#quiz-score');
  if (quizScore) {
    new MutationObserver(function () {
      jalankan([quizScore], {
        scale: [1.35, 1],
        duration: 360,
        ease: 'outQuad'
      });
    }).observe(quizScore, { childList: true, characterData: true, subtree: true });
  }

  /* ---------------------------------------------------------
     6. HERO: RING BERPUTAR + MARQUEE
     --------------------------------------------------------- */
  if ($('.ring-stage')) {
    jalankan($$('.ring-1'), { rotate: 360, duration: 26000, loop: true, ease: 'linear' });
    jalankan($$('.ring-2'), { rotate: -360, duration: 38000, loop: true, ease: 'linear' });
    jalankan($$('.ring-3'), { rotate: 360, duration: 52000, loop: true, ease: 'linear' });
    jalankan($$('.ring-core'), {
      scale: [1, 1.06],
      duration: 2400,
      loop: true,
      alternate: true,
      ease: 'inOutSine'
    });
  }

  const marqueeTrack = $('.marquee-track');
  if (marqueeTrack) {
    jalankan([marqueeTrack], {
      translateX: ['0%', '-50%'],
      duration: 28000,
      loop: true,
      ease: 'linear'
    });
  }
})();
