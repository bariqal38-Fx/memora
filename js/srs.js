/* =========================================================
   srs.js — Spaced Repetition (SM-2), versi sederhana
   ---------------------------------------------------------
   Ide dasarnya: kartu yang sering kamu jawab salah muncul lagi
   lebih cepat, kartu yang sudah lancar muncul lagi lebih lama.
   Jadi waktu belajarmu tidak terbuang di materi yang sudah hafal.

   Setiap kartu punya:
   - ease       : faktor kemudahan (mulai 2.5)
   - interval   : jarak ke ulangan berikutnya (dalam hari)
   - reps       : sudah berapa kali diulang dengan benar
   - lapses     : sudah berapa kali lupa
   - due        : tanggal kapan harus diulang (format YYYY-MM-DD)
   ========================================================= */

const SRS = (function () {

  // Ubah Date jadi teks 'YYYY-MM-DD' memakai waktu lokal (bukan UTC)
  function dateStr(d) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return y + '-' + m + '-' + day;
  }

  function todayStr() {
    return dateStr(new Date());
  }

  // Tambah beberapa hari ke tanggal 'YYYY-MM-DD'
  function addDays(baseStr, jumlahHari) {
    const bagian = baseStr.split('-');
    const y = Number(bagian[0]);
    const m = Number(bagian[1]);
    const d = Number(bagian[2]);
    const dt = new Date(y, m - 1, d + jumlahHari);
    return dateStr(dt);
  }

  // Apakah kartu ini sudah waktunya diulang?
  function isDue(card) {
    const due = card.due || todayStr();
    return due <= todayStr();
  }

  /*
    Hitung jadwal baru setelah kartu dinilai.
    quality: 2 = Lagi, 3 = Susah, 4 = Oke, 5 = Gampang
    Mengembalikan salinan kartu yang sudah diperbarui.
  */
  function schedule(card, quality) {
    let ease = card.ease || 2.5;
    let interval = card.interval || 0;
    let reps = card.reps || 0;
    let lapses = card.lapses || 0;

    if (quality < 3) {
      // Lupa / masih berat: mulai ulang besok
      reps = 0;
      lapses = lapses + 1;
      interval = 1;
    } else {
      if (reps === 0) {
        interval = 1;
      } else if (reps === 1) {
        interval = 6;
      } else {
        interval = Math.round(interval * ease);
      }

      // "Susah" dipersingkat, "Gampang" diperpanjang
      if (quality === 3) interval = Math.max(1, Math.round(interval * 0.6));
      if (quality === 5) interval = Math.round(interval * 1.3);

      reps = reps + 1;
    }

    // Rumus ease dari SM-2
    ease = ease + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02));
    ease = Math.max(1.3, ease);

    // Jangan sampai lebih dari setahun
    interval = Math.min(interval, 365);
    interval = Math.max(1, interval);

    return {
      id: card.id,
      deckId: card.deckId,
      type: card.type,
      front: card.front,
      answer: card.answer,
      back: card.back,
      distractors: card.distractors || [],
      ease: Math.round(ease * 100) / 100,
      interval: interval,
      reps: reps,
      lapses: lapses,
      due: addDays(todayStr(), interval),
      createdAt: card.createdAt
    };
  }

  return {
    dateStr: dateStr,
    todayStr: todayStr,
    addDays: addDays,
    isDue: isDue,
    schedule: schedule
  };
})();
