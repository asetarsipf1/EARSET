
/* =====================================
   EARSET1 - CHANGE PASSWORD PAGE
   Halaman wajib mengganti Password
===================================== */

import { apiPost } from "../api.js";

import {
  getCurrentUser,
  setCurrentUser
} from "../auth.js";

import { navigateTo } from "../router.js";

/**
 * Menampilkan halaman Ganti Password.
 *
 * container: elemen tempat halaman ditampilkan.
 */
export function renderChangePassword(container) {
  if (!container) {
    throw new Error(
      "Elemen halaman Ganti Password tidak ditemukan."
    );
  }

  const currentUser = getCurrentUser();

  if (!currentUser) {
    navigateTo("login");
    return;
  }

  let active = true;
  let isSubmitting = false;

  container.innerHTML = `
    <section class="login-page">

      <div class="login-card">

        <div class="login-header">
          <h1>EARSET</h1>

          <p>
            E-Arsip Aset - Sistem Informasi
            Manajemen Berkas dan Dokumen Aset
          </p>
        </div>

        <div class="login-content">

          <h2>Ganti Password</h2>

          <p>
            Demi keamanan akun, silakan buat
            Password baru sebelum melanjutkan
            menggunakan aplikasi.
          </p>

          <form
            id="changePasswordForm"
            class="login-form"
            novalidate
          >

            <div class="form-group">
              <label for="currentPassword">
                Password Saat Ini
              </label>

              <input
                type="password"
                id="currentPassword"
                class="form-input"
                autocomplete="current-password"
                placeholder="Masukkan Password saat ini"
                required
              />
            </div>

            <div class="form-group">
              <label for="newPassword">
                Password Baru
              </label>

              <input
                type="password"
                id="newPassword"
                class="form-input"
                autocomplete="new-password"
                placeholder="Masukkan Password baru"
                required
              />
            </div>

            <div class="form-group">
              <label for="confirmPassword">
                Konfirmasi Password Baru
              </label>

              <input
                type="password"
                id="confirmPassword"
                class="form-input"
                autocomplete="new-password"
                placeholder="Ulangi Password baru"
                required
              />
            </div>

            <div
              id="changePasswordMessage"
              class="form-message"
              role="alert"
              aria-live="polite"
            ></div>

            <button
              type="submit"
              id="changePasswordButton"
              class="btn btn-primary"
            >
              Simpan Password Baru
            </button>

          </form>

        </div>

        <div class="login-footer">
          <p>
            EARSET &copy; Sistem Informasi
            Manajemen Berkas dan Dokumen Aset
          </p>
        </div>

      </div>

    </section>
  `;

  const form = container.querySelector(
    "#changePasswordForm"
  );

  const currentPasswordInput = container.querySelector(
    "#currentPassword"
  );

  const newPasswordInput = container.querySelector(
    "#newPassword"
  );

  const confirmPasswordInput = container.querySelector(
    "#confirmPassword"
  );

  const message = container.querySelector(
    "#changePasswordMessage"
  );

  const button = container.querySelector(
    "#changePasswordButton"
  );

  /**
   * Menampilkan pesan.
   */
  function showMessage(text, type = "error") {
    if (!active) return;

    message.textContent = text;
    message.dataset.type = type;
  }

  /**
   * Mengatur status tombol.
   */
  function setSubmitting(value) {
    if (!active) return;

    isSubmitting = value;
    button.disabled = value;

    button.textContent = value
      ? "Menyimpan..."
      : "Simpan Password Baru";
  }

  /**
   * Memproses penggantian Password.
   */
  async function handleSubmit(event) {
    event.preventDefault();

    if (!active || isSubmitting) {
      return;
    }

    const currentPassword =
      currentPasswordInput.value;

    const newPassword =
      newPasswordInput.value;

    const confirmPassword =
      confirmPasswordInput.value;

    /*
     * Memeriksa kelengkapan isian.
     */
    if (
      !currentPassword ||
      !newPassword ||
      !confirmPassword
    ) {
      showMessage(
        "Semua kolom Password wajib diisi."
      );
      return;
    }

    /*
     * Memeriksa kesamaan Password baru.
     */
    if (newPassword !== confirmPassword) {
      showMessage(
        "Konfirmasi Password baru tidak sama."
      );

      confirmPasswordInput.focus();
      return;
    }

    /*
     * Password baru harus berbeda
     * dari Password saat ini.
     */
    if (newPassword === currentPassword) {
      showMessage(
        "Password baru harus berbeda dari Password saat ini."
      );

      newPasswordInput.focus();
      return;
    }

    setSubmitting(true);
    message.textContent = "";

    try {
      /*
       * Mengirim permintaan ke backend.
       *
       * Backend harus menyediakan aksi:
       * changePassword
       *
       * Data yang dikirim:
       * currentPassword
       * newPassword
       */
      await apiPost("changePassword", {
        currentPassword,
        newPassword
      });

      if (!active) return;

      /*
       * Memperbarui status pengguna
       * setelah backend menyatakan berhasil.
       */
      setCurrentUser({
        ...currentUser,
        MustChangePassword: false
      });

      showMessage(
        "Password berhasil diperbarui. Mengalihkan ke Dashboard...",
        "success"
      );

      form.reset();

      navigateTo("dashboard");

    } catch (error) {
      if (!active) return;

      showMessage(
        error?.message ||
        "Penggantian Password gagal. Silakan coba kembali."
      );

      currentPasswordInput.value = "";
      newPasswordInput.value = "";
      confirmPasswordInput.value = "";

      currentPasswordInput.focus();

    } finally {
      if (active) {
        setSubmitting(false);
      }
    }
  }

  form.addEventListener(
    "submit",
    handleSubmit
  );

  currentPasswordInput.focus();

  /**
   * Membersihkan event ketika halaman
   * ditinggalkan.
   */
  return function cleanupChangePassword() {
    if (!active) return;

    active = false;

    form.removeEventListener(
      "submit",
      handleSubmit
    );
  };
}
