
/* =====================================
   EARSET1 - APPLICATION
   Titik awal menjalankan aplikasi
===================================== */

import { initRouter, navigateTo } from "./router.js";

import {
  isLoggedIn,
  getCurrentUser,
  logout
} from "./auth.js";

import { renderLogin } from "./pages/login.js";
import { renderChangePassword } from "./pages/change-password.js";
import { renderDashboard } from "./pages/dashboard.js";
import { renderOPD } from "./pages/opd.js";
import { renderUsers } from "./pages/users.js";
import { renderDocuments } from "./pages/documents.js";
import { renderAttachments } from "./pages/attachments.js";

/**
 * Daftar modul halaman yang sudah tersedia.
 */
const pageRenderers = {
  login: renderLogin,
  changePassword: renderChangePassword,
  dashboard: renderDashboard,
  opd: renderOPD,
  users: renderUsers,
  documents: renderDocuments,
  attachments: renderAttachments
};

let appContainer = null;
let cleanupCurrentPage = null;

/**
 * Menampilkan halaman berdasarkan rute aktif.
 */
function renderRoute(routeName, route) {
  if (!appContainer) return;

  /*
   * PENGAMAN 1
   * Pengguna yang belum login
   * hanya boleh membuka halaman Login.
   */
  if (!isLoggedIn()) {
    if (routeName !== "login") {
      navigateTo("login");
      return;
    }
  }

  /*
   * Mengambil informasi pengguna
   * yang sedang login.
   */
  const currentUser = getCurrentUser();

  /*
   * PENGAMAN 2
   * Pengguna wajib mengganti Password
   * sebelum membuka halaman lainnya.
   */
  if (
    isLoggedIn() &&
    currentUser?.MustChangePassword === true &&
    routeName !== "changePassword"
  ) {
    navigateTo("changePassword");
    return;
  }

  /*
   * PENGAMAN 3
   * Pengguna yang tidak wajib mengganti
   * Password tidak perlu membuka halaman ini.
   */
  if (
    isLoggedIn() &&
    currentUser?.MustChangePassword !== true &&
    routeName === "changePassword"
  ) {
    navigateTo("dashboard");
    return;
  }

  /*
   * PENGAMAN 4
   * Pengguna yang sudah login tidak perlu
   * kembali ke halaman Login.
   */
  if (
    isLoggedIn() &&
    routeName === "login"
  ) {
    navigateTo("dashboard");
    return;
  }

  /*
   * Membersihkan event halaman sebelumnya.
   */
  if (typeof cleanupCurrentPage === "function") {
    cleanupCurrentPage();
    cleanupCurrentPage = null;
  }

  const renderer = pageRenderers[routeName];

  /*
   * Halaman yang modulnya belum tersedia.
   */
  if (typeof renderer !== "function") {
    appContainer.innerHTML = `
      <section class="page-placeholder">
        <h2>${route?.title || "Halaman belum tersedia"}</h2>
        <p>
          Modul halaman ini belum tersedia.
          Halaman akan diaktifkan pada tahap pengembangan berikutnya.
        </p>
        <button type="button" class="btn btn-primary" data-route="dashboard">
          Kembali ke Dashboard
        </button>
      </section>
    `;
    return;
  }

  try {
    cleanupCurrentPage = renderer(appContainer);

  } catch (error) {
    console.error("Gagal menampilkan halaman:", error);

    appContainer.innerHTML = `
      <section class="page-error" role="alert">
        <h2>Halaman tidak dapat ditampilkan</h2>
        <p></p>
        <button type="button" class="btn btn-primary" data-route="dashboard">
          Kembali ke Dashboard
        </button>
      </section>
    `;

    const errorMessage = appContainer.querySelector("p");

    if (errorMessage) {
      errorMessage.textContent =
        error?.message || "Terjadi kesalahan pada aplikasi.";
    }
  }
}

/**
 * Menangani navigasi dan tindakan global aplikasi.
 */
function initializeEventListeners() {
  appContainer.addEventListener("click", (event) => {
    const routeLink = event.target.closest("[data-route]");

    if (routeLink) {
      event.preventDefault();
      navigateTo(routeLink.dataset.route);
      return;
    }

    const logoutButton = event.target.closest(
      '[data-action="logout"]'
    );

    if (logoutButton) {
      event.preventDefault();

      if (typeof cleanupCurrentPage === "function") {
        cleanupCurrentPage();
        cleanupCurrentPage = null;
      }

      logout();
      navigateTo("login");
    }
  });
}

/**
 * Inisialisasi utama aplikasi.
 */
function initializeApp() {
  appContainer = document.getElementById("app");

  if (!appContainer) {
    console.error(
      'Elemen aplikasi dengan id="app" tidak ditemukan. ' +
      "Periksa index.html."
    );
    return;
  }

  initializeEventListeners();

  // Menjalankan router dan menampilkan halaman pertama.
  initRouter(renderRoute);

  console.log("EARSET1 berhasil diinisialisasi.");
}

// Menjalankan aplikasi setelah struktur HTML selesai dimuat.
document.addEventListener(
  "DOMContentLoaded",
  initializeApp
);
