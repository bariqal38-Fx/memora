/* pwa.js - mendaftarkan service worker supaya tampilan bisa di-cache
   dan bisa di-"Install" ke layar HP. Kalau browser tidak mendukung,
   tidak masalah: aplikasi tetap jalan normal. */

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  window.addEventListener('load', function () {
    navigator.serviceWorker.register('./sw.js').catch(function () {
      // Diamkan saja: tanpa service worker pun app tetap berfungsi.
    });
  });
}
