/* sw.js — service worker sederhana
   Strategi: coba ambil dari internet dulu (supaya saat ngoding
   perubahan langsung terlihat), kalau jaringan gagal pakai
   simpanan cache untuk file tampilan. */

const NAMA_CACHE = 'memora-v3';

const BERKAS_INTI = [
  './',
  './index.html',
  './css/style.css',
  './js/db.js',
  './js/srs.js',
  './js/generator.js',
  './js/app.js',
  './js/pwa.js',
  './js/anim.js',
  './vendor/pdf.min.js',
  './vendor/pdf.worker.min.js',
  './vendor/anime.iife.min.js',
  './vendor/fonts/oswald-400.woff2',
  './vendor/fonts/oswald-500.woff2',
  './vendor/fonts/oswald-600.woff2',
  './vendor/fonts/oswald-700.woff2',
  './manifest.json',
  './icon.svg',
  './icon-192.png',
  './icon-512.png'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(NAMA_CACHE)
      .then(function (cache) { return cache.addAll(BERKAS_INTI); })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (daftar) {
      return Promise.all(daftar.map(function (nama) {
        if (nama !== NAMA_CACHE) return caches.delete(nama);
        return null;
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (event) {
  if (event.request.method !== 'GET') return;

  const url = new URL(event.request.url);

  // Biarkan file dari CDN (misalnya pdf.js) lewat jaringan biasa
  if (url.origin !== location.origin) return;

  // Data dari API harus selalu segar, jangan di-cache
  if (url.pathname.indexOf('/api/') === 0) return;

  event.respondWith(
    fetch(event.request)
      .then(function (respons) {
        const salinan = respons.clone();
        caches.open(NAMA_CACHE).then(function (cache) {
          cache.put(event.request, salinan);
        });
        return respons;
      })
      .catch(function () {
        return caches.match(event.request).then(function (hasil) {
          return hasil || caches.match('./index.html');
        });
      })
  );
});
