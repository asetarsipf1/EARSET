
/* =====================================
   EARSET1 - API SERVICE
   Komunikasi frontend dan backend
===================================== */

/**
 * Alamat Web App Google Apps Script.
 * Akan diisi setelah backend siap.
 */
const API_URL = "";

/**
 * Memeriksa kesiapan koneksi backend.
 */
export function isApiConfigured() {
  return API_URL.trim() !== "";
}

/**
 * Mengirim permintaan ke backend.
 */
export async function apiRequest(action, data = {}) {
  if (!isApiConfigured()) {
    throw new Error(
      "Koneksi backend EARSET1 belum dikonfigurasi."
    );
  }

  try {
    const response = await fetch(API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "text/plain;charset=utf-8"
      },
      body: JSON.stringify({
        action,
        data
      })
    });

    if (!response.ok) {
      throw new Error(
        `Terjadi kesalahan server: ${response.status}`
      );
    }

    const result = await response.json();

    if (!result.success) {
      throw new Error(
        result.message || "Permintaan gagal diproses."
      );
    }

    return result;

  } catch (error) {
    console.error("EARSET1 API Error:", error);
    throw error;
  }
}

/**
 * Mengambil data dari backend.
 */
export async function apiGet(action, params = {}) {
  return apiRequest(action, params);
}

/**
 * Mengirim data untuk diproses backend.
 */
export async function apiPost(action, data = {}) {
  return apiRequest(action, data);
}
