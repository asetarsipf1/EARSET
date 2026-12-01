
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

  let active = true;
  let isSubmitting = false;

  /*
   * Membuat tampilan halaman login.
   */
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

          <p>
            Silakan masuk menggunakan akun Anda.
          </p>

          <form
            id="loginForm"
            class="login-form"
            novalidate
          >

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
                maxlength="254"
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

  /*
   * Mengambil elemen formulir.
   */
  const form = container.querySelector(
    "#loginForm"
  );

  const emailInput = container.querySelector(
    "#loginEmail"
  );

  const passwordInput = container.querySelector(
    "#loginPassword"
  );

  const message = container.querySelector(
    "#loginMessage"
  );

  const button = container.querySelector(
    "#loginButton"
  );

  /**
   * Menampilkan pesan kepada pengguna.
   */
  function showMessage(text, type = "error") {
    if (!active) return;

    message.textContent = text;

    message.dataset.type = type;
  }

  /**
   * Mengatur kondisi tombol login.
   */
  function setSubmitting(value) {
    if (!active) return;

    isSubmitting = value;

    button.disabled = value;

    button.textContent = value
      ? "Memproses..."
      : "Masuk";
  }

  /**
   * Menangani proses login.
   */
  async function handleLogin(event) {
    event.preventDefault();

    if (!active || isSubmitting) {
      return;
    }

    const email = emailInput.value.trim();
    const password = passwordInput.value;

    /*
     * Memeriksa kelengkapan isian.
     */
    if (!email || !password) {
      showMessage(
        "Email dan kata sandi wajib diisi."
      );

      if (!email) {
        emailInput.focus();
      } else {
        passwordInput.focus();
      }

      return;
    }

    /*
     * Memeriksa format email.
     */
    if (!emailInput.checkValidity()) {
      showMessage(
        "Format alamat email tidak valid."
      );

      emailInput.focus();
      return;
    }

    /*
     * Menampilkan status proses.
     */
    setSubmitting(true);

    message.textContent = "";

    try {
      /*
       * Memanggil proses autentikasi dari auth.js.
       */
      await login(email, password);

      if (!active) return;

      showMessage(
        "Login berhasil. Mengalihkan halaman...",
        "success"
      );

      /*
       * Mengarahkan pengguna ke Dashboard.
       */
      navigateTo("dashboard");

    } catch (error) {
      if (!active) return;

      showMessage(
        error?.message ||
        "Login gagal. Silakan periksa email dan kata sandi Anda."
      );

      /*
       * Mengosongkan kata sandi setelah gagal.
       */
      passwordInput.value = "";

      passwordInput.focus();

    } finally {
      if (active) {
        setSubmitting(false);
      }
    }
  }

  /*
   * Mengaktifkan event formulir.
   */
  form.addEventListener(
    "submit",
    handleLogin
  );

  /*
   * Fokus awal pada kolom email.
   */
  emailInput.focus();

  /**
   * Membersihkan event ketika pengguna
   * berpindah halaman.
   */
  return function cleanupLogin() {
    if (!active) return;

    active = false;

    form.removeEventListener(
      "submit",
      handleLogin
    );
  };
}
