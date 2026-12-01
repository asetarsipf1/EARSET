
/* =====================================
   EARSET1 - DASHBOARD PAGE
   Halaman utama aplikasi
===================================== */

import { apiGet } from "../api.js";
import { requireAuth, getCurrentUser } from "../auth.js";

/**
 * Mengamankan teks sebelum ditampilkan
 * ke dalam HTML.
 */
function escapeHTML(value) {
  return String(value ?? "").replace(
    /[&<>"']/g,
    (character) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;"
    })[character]
  );
}

/**
 * Memformat angka.
 */
function formatNumber(value) {
  const number = Number(value);

  return Number.isFinite(number)
    ? number.toLocaleString("id-ID")
    : "0";
}

/**
 * Memformat ukuran penyimpanan.
 * Data backend menggunakan satuan byte.
 */
function formatStorage(bytes) {
  const size = Number(bytes) || 0;

  if (size < 1024) {
    return `${size} B`;
  }

  if (size < 1024 ** 2) {
    return `${(size / 1024).toFixed(2)} KB`;
  }

  if (size < 1024 ** 3) {
    return `${(size / 1024 ** 2).toFixed(2)} MB`;
  }

  return `${(size / 1024 ** 3).toFixed(2)} GB`;
}

/**
 * Memformat tanggal dan waktu.
 */
function formatDate(value) {
  if (!value) return "-";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "-";
  }

  return date.toLocaleString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  });
}

/**
 * Membuat tampilan grafik sederhana.
 */
function renderChart(items, labelField, valueField) {
  if (!Array.isArray(items) || items.length === 0) {
    return `
      <p class="dashboard-empty">
        Belum ada data untuk ditampilkan.
      </p>
    `;
  }

  const validItems = items.filter((item) => {
    return Number.isFinite(Number(item[valueField]));
  });

  if (validItems.length === 0) {
    return `
      <p class="dashboard-empty">
        Belum ada data untuk ditampilkan.
      </p>
    `;
  }

  const maximum = Math.max(
    ...validItems.map((item) => Number(item[valueField])),
    1
  );

  return validItems.map((item) => {
    const value = Number(item[valueField]);
    const width = Math.max(
      0,
      Math.min(100, (value / maximum) * 100)
    );

    return `
      <div class="dashboard-chart-item"
           style="margin-bottom: 16px;">

        <div style="
          display: flex;
          justify-content: space-between;
          gap: 12px;
          margin-bottom: 6px;
          font-size: 13px;
        ">
          <span>${escapeHTML(item[labelField])}</span>
          <strong>${formatNumber(value)}</strong>
        </div>

        <div style="
          width: 100%;
          height: 9px;
          background: #E8EFF7;
          border-radius: 10px;
          overflow: hidden;
        ">
          <div style="
            width: ${width}%;
            height: 100%;
            background: var(--primary-color);
            border-radius: 10px;
          "></div>
        </div>

      </div>
    `;
  }).join("");
}

/**
 * Membuat kartu statistik.
 */
function renderStatCard(title, value, description, icon) {
  return `
    <div class="stat-card">

      <div class="stat-card-header">
        <span class="stat-card-title">
          ${escapeHTML(title)}
        </span>

        <div class="stat-card-icon">
          ${icon}
        </div>
      </div>

      <div class="stat-card-value">
        ${escapeHTML(value)}
      </div>

      <div class="stat-card-description">
        ${escapeHTML(description)}
      </div>

    </div>
  `;
}

/**
 * Menampilkan aktivitas terbaru.
 */
function renderActivities(items) {
  if (!Array.isArray(items) || items.length === 0) {
    return `
      <p class="dashboard-empty">
        Belum ada aktivitas terbaru.
      </p>
    `;
  }

  return items.map((item) => `
    <div class="activity-item">

      <div class="activity-icon">
        &#8226;
      </div>

      <div class="activity-content">

        <div class="activity-description">
          ${escapeHTML(item.description)}
        </div>

        <div class="activity-time">
          ${escapeHTML(formatDate(item.time))}
        </div>

      </div>

    </div>
  `).join("");
}

/**
 * Menampilkan permintaan unduhan.
 */
function renderPendingRequests(items) {
  if (!Array.isArray(items) || items.length === 0) {
    return `
      <p class="dashboard-empty">
        Tidak ada permintaan unduhan yang menunggu.
      </p>
    `;
  }

  return items.map((item) => `
    <div class="pending-request-item">

      <div style="min-width: 0;">

        <strong style="font-size: 13px;">
          ${escapeHTML(item.documentTitle)}
        </strong>

        <div style="
          color: var(--text-muted);
          font-size: 12px;
          margin-top: 5px;
        ">
          ${escapeHTML(item.requester)}
          &bull;
          ${escapeHTML(item.opdName)}
        </div>

        <div style="
          color: var(--text-muted);
          font-size: 11px;
          margin-top: 4px;
        ">
          ${escapeHTML(formatDate(item.createdAt))}
        </div>

      </div>

      <span class="status-badge status-warning">
        Menunggu
      </span>

    </div>
  `).join("");
}

/**
 * Menampilkan struktur Dashboard.
 */
export function renderDashboard(container) {
  if (!container) {
    throw new Error(
      "Elemen Dashboard tidak ditemukan."
    );
  }

  // Memastikan pengguna sudah login.
  if (!requireAuth()) {
    throw new Error("Sesi pengguna tidak ditemukan. Silakan login kembali.");
  }

  // Mengambil profil pengguna dari layanan autentikasi.
  const user = getCurrentUser() || {};

  const userName =
    user.FullName ||
    user.fullName ||
    user.name ||
    user.Email ||
    user.email ||
    "Pengguna";

  let active = true;

  container.innerHTML = `
    <section class="dashboard-page">

      <div style="
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 16px;
        margin-bottom: 24px;
        flex-wrap: wrap;
      ">

        <div>
          <h2>Dashboard</h2>
          <p>
            Selamat datang,
            <strong>${escapeHTML(userName)}</strong>.
          </p>
          <p style="
            color: var(--text-muted);
            font-size: 13px;
          ">
            Ringkasan informasi EARSET1.
          </p>
        </div>

        <button
          type="button"
          id="refreshDashboard"
          class="btn btn-primary"
        >
          Muat Ulang
        </button>

      </div>

      <div id="dashboardMessage"
           role="status"
           aria-live="polite"></div>

      <div id="dashboardContent">

        <p>Memuat data Dashboard...</p>

      </div>

    </section>
  `;

  const content = container.querySelector(
    "#dashboardContent"
  );

  const message = container.querySelector(
    "#dashboardMessage"
  );

  const refreshButton = container.querySelector(
    "#refreshDashboard"
  );

  /**
   * Mengambil data Dashboard dari backend.
   *
   * Format data yang diharapkan:
   * {
   *   stats: {
   *     totalOPD,
   *     totalUsers,
   *     totalDocuments,
   *     totalFiles,
   *     storageUsed
   *   },
   *   documentsByOPD: [{name, total}],
   *   documentsByCategory: [{name, total}],
   *   recentActivities: [{description, time}],
   *   pendingRequests: [
   *     {
   *       documentTitle,
   *       requester,
   *       opdName,
   *       createdAt
   *     }
   *   ]
   * }
   */
  async function loadDashboard() {
    if (!active) return;

    refreshButton.disabled = true;
    refreshButton.textContent = "Memuat...";

    message.textContent = "";

    content.innerHTML = `
      <p>Memuat data Dashboard...</p>
    `;

    try {
      const response = await apiGet("getDashboard");

      if (!active) return;

      const data = response.data || {};
      const stats = data.stats || {};

      content.innerHTML = `

        <!-- KARTU STATISTIK -->
        <div class="dashboard-stats">

          ${renderStatCard(
            "Total OPD",
            formatNumber(stats.totalOPD),
            "Jumlah organisasi perangkat daerah",
            "&#127970;"
          )}

          ${renderStatCard(
            "Total Pengguna",
            formatNumber(stats.totalUsers),
            "Jumlah akun pengguna",
            "&#128101;"
          )}

          ${renderStatCard(
            "Total Dokumen",
            formatNumber(stats.totalDocuments),
            "Jumlah dokumen tersimpan",
            "&#128196;"
          )}

          ${renderStatCard(
            "Total Berkas",
            formatNumber(stats.totalFiles),
            "Jumlah file lampiran",
            "&#128193;"
          )}

        </div>

        <!-- INFORMASI PENYIMPANAN -->
        <div class="dashboard-panel"
             style="margin-bottom: 24px;">

          <h3 class="dashboard-panel-title">
            Informasi Penyimpanan
          </h3>

          <div class="stat-card-value">
            ${escapeHTML(formatStorage(stats.storageUsed))}
          </div>

          <p class="stat-card-description">
            Total ukuran berkas yang tersimpan.
          </p>

        </div>

        <!-- GRAFIK STATISTIK -->
        <div class="dashboard-grid">

          <div class="dashboard-panel">

            <h3 class="dashboard-panel-title">
              Dokumen Berdasarkan OPD
            </h3>

            <div class="dashboard-chart">
              ${renderChart(
                data.documentsByOPD,
                "name",
                "total"
              )}
            </div>

          </div>

          <div class="dashboard-panel">

            <h3 class="dashboard-panel-title">
              Dokumen Berdasarkan Kategori
            </h3>

            <div class="dashboard-chart">
              ${renderChart(
                data.documentsByCategory,
                "name",
                "total"
              )}
            </div>

          </div>

        </div>

        <!-- AKTIVITAS DAN PERMINTAAN -->
        <div class="dashboard-grid">

          <div class="dashboard-panel">

            <h3 class="dashboard-panel-title">
              Aktivitas Terbaru
            </h3>

            <div class="activity-list">
              ${renderActivities(data.recentActivities)}
            </div>

          </div>

          <div class="dashboard-panel">

            <h3 class="dashboard-panel-title">
              Permintaan Unduhan Menunggu Persetujuan
            </h3>

            <div class="pending-requests">
              ${renderPendingRequests(data.pendingRequests)}
            </div>

          </div>

        </div>

      `;

    } catch (error) {
      if (!active) return;

      message.textContent =
        error.message ||
        "Data Dashboard gagal dimuat.";

      content.innerHTML = `
        <div class="dashboard-panel">
          <p>
            Data Dashboard belum dapat ditampilkan.
          </p>
          <p style="
            color: var(--text-muted);
            font-size: 13px;
            margin-top: 8px;
          ">
            Pastikan koneksi backend sudah tersedia.
          </p>
        </div>
      `;

    } finally {
      if (active) {
        refreshButton.disabled = false;
        refreshButton.textContent = "Muat Ulang";
      }
    }
  }

  // Mengaktifkan tombol muat ulang.
  refreshButton.addEventListener(
    "click",
    loadDashboard
  );

  // Memuat data pertama kali.
  loadDashboard();

  // Fungsi pembersihan ketika berpindah halaman.
  return function cleanupDashboard() {
    active = false;

    refreshButton.removeEventListener(
      "click",
      loadDashboard
    );
  };
}
