
/* =====================================
   EARSET1 - APPLICATION
   Titik awal menjalankan aplikasi
===================================== */

/**
 * Menjalankan aplikasi setelah
 * seluruh struktur HTML dimuat.
 */
document.addEventListener("DOMContentLoaded", () => {
  initializeApp();
});

/**
 * Inisialisasi utama aplikasi.
 */
function initializeApp() {
  console.log("EARSET1 berhasil dimuat.");

  initializeEventListeners();
}

/**
 * Menyiapkan event aplikasi.
 */
function initializeEventListeners() {
  console.log("Event aplikasi siap.");
}
