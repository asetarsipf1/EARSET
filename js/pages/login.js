
/* =====================================
   EARSET1 - LOGIN PAGE
   Halaman masuk pengguna aplikasi
===================================== */

import { login } from "../auth.js";
import { navigateTo } from "../router.js";

/**
 * Menampilkan halaman login EARSET1.
 *
 * container: elemen HTML tempat halaman ditampilkan.
 */
export function renderLogin(container) {
  if (!container) {
    throw new Error(
      "Elemen halaman login tidak ditemukan."
    );
  }

  // Membuat tampilan halaman login.
  container.innerHTML = `
    <section class="login-page">
      <div class="login-card">

        <div class="login-header">
          <h1>EARSET1</h1>
          <p>
            Sistem Informasi Manajemen
            Berkas dan Dokumen Aset
          </p>
        </div>

        <div class="login-content">
          <h2>Selamat Datang</h2>
          <p>Silakan masuk menggunakan akun Anda.</p>

          <form id="loginForm" class="login-form">

            <div class="form-group">
              <label for="loginEmail">
                Email
              </label>

              <input
                type="email"
                id="loginEmail"
                name="email"
                class="form-input"
                placeholder="Masukkan email"
                autocomplete="username"
                required
              />
            </div>

            <div class="form-group">
              <label for="loginPassword">
                Kata Sandi
              </label>

              <input
                type="password"
                id="loginPassword"
                name="password"
                class="form-input"
                placeholder="Masukkan kata sandi"
                autocomplete="current-password"
                required
              />
            </div>

            <div
              id="loginMessage"
              class="form-message"
              role="alert"
              aria-live="polite"
            ></div>

            <button
              type="submit"
              id="loginButton"
              class="btn btn-primary"
            >
              Masuk
            </button>

          </form>
        </div>

        <div class="login-footer">
          <p>
            EARSET1 &copy; Sistem Manajemen
            Berkas dan Dokumen Aset
          </p>
        </div>

      </div>
    </section>
  `;

  // Mengambil elemen formulir.
  const form = container.querySelector("#loginForm");
  const emailInput = container.querySelector("#loginEmail");
  const passwordInput = container.querySelector("#loginPassword");
  const message = container.querySelector("#loginMessage");
  const button = container.querySelector("#loginButton");

  /**
   * Menangani proses login.
   */
  async function handleLogin(event) {
    event.preventDefault();

    const email = emailInput.value.trim();
    const password = passwordInput.value;

    // Memeriksa kelengkapan isian.
    if (!email || !password) {
      message.textContent =
        "Email dan kata sandi wajib diisi.";

      return;
    }

    // Menampilkan status proses.
    button.disabled = true;
    button.textContent = "Memproses...";
    message.textContent = "";

    try {
      // Memanggil fungsi login dari auth.js.
      await login(email, password);

      message.textContent =
        "Login berhasil. Mengalihkan halaman...";

      // Mengarahkan pengguna ke Dashboard.
      navigateTo("dashboard");

    } catch (error) {
      message.textContent =
        error.message || "Login gagal. Silakan coba kembali.";

      passwordInput.value = "";
      passwordInput.focus();

    } finally {
      button.disabled = false;
      button.textContent = "Masuk";
    }
  }

  // Mengaktifkan event formulir.
  form.addEventListener("submit", handleLogin);

  // Mengembalikan fungsi untuk membersihkan event.
  return function cleanupLogin() {
    form.removeEventListener("submit", handleLogin);
  };
}
