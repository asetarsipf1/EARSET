
/* =====================================
   EARSET1 - UTILITIES
   Fungsi umum aplikasi
===================================== */

/**
 * Mengubah angka menjadi format Indonesia.
 */
export function formatNumber(value) {
  return new Intl.NumberFormat("id-ID").format(
    Number(value) || 0
  );
}

/**
 * Mengubah tanggal menjadi format Indonesia.
 */
export function formatDate(value) {
  if (!value) return "-";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "-";
  }

  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "long",
    year: "numeric"
  }).format(date);
}

/**
 * Mengubah tanggal menjadi format tanggal dan waktu.
 */
export function formatDateTime(value) {
  if (!value) return "-";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "-";
  }

  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short"
  }).format(date);
}

/**
 * Membersihkan teks sebelum dimasukkan
 * ke dalam tampilan HTML.
 */
export function escapeHTML(value) {
  return String(value ?? "").replace(
    /[&<>"']/g,
    character => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    })[character]
  );
}

/**
 * Menunda pemanggilan fungsi sampai
 * pengguna berhenti melakukan aktivitas.
 */
export function debounce(callback, delay = 300) {
  let timer;

  return (...args) => {
    clearTimeout(timer);

    timer = setTimeout(() => {
      callback(...args);
    }, delay);
  };
}

/**
 * Mengganti nilai kosong dengan tanda "-".
 */
export function displayValue(value) {
  if (value === null || value === undefined || value === "") {
    return "-";
  }

  return value;
}
