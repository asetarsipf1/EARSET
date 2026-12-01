/* =====================================
   EARSET1 - OPD PAGE
   Manajemen Organisasi Perangkat Daerah
===================================== */

import { apiGet, apiPost } from "../api.js";
import {
  getCurrentUser,
  isLoggedIn
} from "../auth.js";

const ALLOWED_ROLES = [
  "SUPER_ADMIN",
  "OPERATOR_ASET"
];

/**
 * Mengamankan teks sebelum ditampilkan sebagai HTML.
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
 * Menormalkan penulisan role.
 */
function normalizeRole(value) {
  return String(value ?? "")
    .trim()
    .toUpperCase()
    .replace(/[\s-]+/g, "_");
}

/**
 * Memeriksa apakah pengguna berhak mengelola OPD.
 */
function canManageOPD() {
  if (!isLoggedIn()) {
    return false;
  }

  const user = getCurrentUser();

  if (!user) {
    return false;
  }

  const role = normalizeRole(
    user.role ?? user.ROLE
  );

  return ALLOWED_ROLES.includes(role);
}

/**
 * Memeriksa status aktif OPD.
 */
function isOPDActive(value) {
  return (
    value === true ||
    String(value).trim().toUpperCase() === "TRUE" ||
    String(value).trim().toUpperCase() === "AKTIF" ||
    String(value).trim() === "1"
  );
}

/**
 * Membuat tampilan status OPD.
 */
function renderStatus(value) {
  if (isOPDActive(value)) {
    return `
      <span class="badge badge-success">
        Aktif
      </span>
    `;
  }

  return `
    <span class="badge badge-danger">
      Tidak Aktif
    </span>
  `;
}

/**
 * Membuat baris tabel OPD.
 */
function renderOPDRows(opds) {
  if (!Array.isArray(opds) || opds.length === 0) {
    return `
      <tr>
        <td colspan="7" style="text-align:center;">
          Belum ada data OPD.
        </td>
      </tr>
    `;
  }

  return opds.map((opd) => {
    const id = escapeHTML(opd.OPD_ID);
    const active = isOPDActive(opd.IS_ACTIVE);

    return `
      <tr>
        <td>${escapeHTML(opd.OPD_CODE || "-")}</td>
        <td>${escapeHTML(opd.OPD_NAME || "-")}</td>
        <td>${escapeHTML(opd.OPD_ADDRESS || "-")}</td>
        <td>${escapeHTML(opd.OPD_PHONE || "-")}</td>
        <td>${escapeHTML(opd.OPD_EMAIL || "-")}</td>
        <td>${renderStatus(opd.IS_ACTIVE)}</td>
        <td>
          <div style="
            display:flex;
            gap:6px;
            flex-wrap:wrap;
          ">
            <button
              type="button"
              class="btn btn-secondary"
              data-action="edit"
              data-id="${id}"
            >
              Edit
            </button>

            <button
              type="button"
              class="btn ${active ? "btn-danger" : "btn-success"}"
              data-action="toggle"
              data-id="${id}"
            >
              ${active ? "Nonaktifkan" : "Aktifkan"}
            </button>
          </div>
        </td>
      </tr>
    `;
  }).join("");
}

/**
 * Menampilkan halaman Manajemen OPD.
 */
export function renderOPD(container) {
  if (!container) {
    throw new Error(
      "Elemen halaman OPD tidak ditemukan."
    );
  }

  /*
   * Pemeriksaan login.
   * Pemeriksaan ini hanya untuk pengaturan tampilan.
   * Backend tetap wajib memeriksa autentikasi dan role.
   */
  if (!isLoggedIn()) {
    container.innerHTML = `
      <div class="card">
        <h2>Login Diperlukan</h2>
        <p>
          Silakan masuk ke aplikasi sebelum
          membuka halaman Manajemen OPD.
        </p>
      </div>
    `;

    return function cleanupOPD() {};
  }

  /*
   * Pemeriksaan hak akses halaman.
   */
  if (!canManageOPD()) {
    container.innerHTML = `
      <div class="card">
        <h2>Akses Ditolak</h2>
        <p>
          Anda tidak memiliki hak akses
          ke halaman Manajemen OPD.
        </p>
      </div>
    `;

    return function cleanupOPD() {};
  }

  let opds = [];
  let active = true;
  let isLoading = false;

  container.innerHTML = `
    <section class="opd-page">

      <div style="
        display:flex;
        justify-content:space-between;
        align-items:center;
        gap:16px;
        flex-wrap:wrap;
        margin-bottom:20px;
      ">
        <div>
          <h2>Manajemen OPD</h2>
          <p>
            Pengelolaan data Organisasi
            Perangkat Daerah.
          </p>
        </div>

        <button
          type="button"
          id="addOPDButton"
          class="btn btn-primary"
        >
          + Tambah OPD
        </button>
      </div>

      <div
        id="opdNotification"
        aria-live="polite"
      ></div>

      <div class="card">

        <div class="card-header">
          <h3 class="card-title">
            Daftar OPD
          </h3>

          <input
            type="search"
            id="opdSearch"
            class="search-input"
            placeholder="Cari kode, nama, atau email OPD..."
            aria-label="Cari OPD"
          />
        </div>

        <div class="table-container">
          <table class="data-table">
            <thead>
              <tr>
                <th>Kode OPD</th>
                <th>Nama OPD</th>
                <th>Alamat</th>
                <th>Telepon</th>
                <th>Email</th>
                <th>Status</th>
                <th>Aksi</th>
              </tr>
            </thead>

            <tbody id="opdTableBody">
              <tr>
                <td colspan="7">
                  Memuat data OPD...
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <p
          id="opdTotal"
          style="
            margin-top:16px;
            color:var(--text-muted);
            font-size:13px;
          "
        ></p>

      </div>

      <div id="opdModalContainer"></div>

    </section>
  `;

  const tableBody = container.querySelector(
    "#opdTableBody"
  );

  const searchInput = container.querySelector(
    "#opdSearch"
  );

  const notification = container.querySelector(
    "#opdNotification"
  );

  const modalContainer = container.querySelector(
    "#opdModalContainer"
  );

  const totalElement = container.querySelector(
    "#opdTotal"
  );

  const addButton = container.querySelector(
    "#addOPDButton"
  );

  /**
   * Menampilkan notifikasi.
   */
  function showNotification(message, type = "success") {
    if (!active) return;

    notification.innerHTML = `
      <div class="notification notification-${escapeHTML(type)}">
        ${escapeHTML(message)}
      </div>
    `;
  }

  /**
   * Menampilkan tabel berdasarkan kata pencarian.
   */
  function renderTable() {
    if (!active) return;

    const keyword = searchInput.value
      .trim()
      .toLowerCase();

    const filtered = opds.filter((opd) => {
      const searchableValues = [
        opd.OPD_CODE,
        opd.OPD_NAME,
        opd.OPD_EMAIL,
        opd.OPD_ADDRESS
      ];

      return searchableValues.some((value) =>
        String(value ?? "")
          .toLowerCase()
          .includes(keyword)
      );
    });

    tableBody.innerHTML = renderOPDRows(filtered);

    totalElement.textContent =
      `Menampilkan ${filtered.length} dari ${opds.length} OPD.`;
  }

  /**
   * Mengambil data OPD dari backend.
   */
  async function loadOPD() {
    if (!active || isLoading) return;

    isLoading = true;

    tableBody.innerHTML = `
      <tr>
        <td colspan="7" style="text-align:center;">
          Memuat data OPD...
        </td>
      </tr>
    `;

    try {
      const response = await apiGet("getOPD");

      if (!active) return;

      /*
       * Mempertahankan bentuk respons yang
       * digunakan oleh modul sebelumnya.
       */
      const data = response?.data;

      if (Array.isArray(data)) {
        opds = data;
      } else if (Array.isArray(data?.opds)) {
        opds = data.opds;
      } else if (Array.isArray(response?.opds)) {
        opds = response.opds;
      } else {
        opds = [];
      }

      renderTable();

    } catch (error) {
      if (!active) return;

      tableBody.innerHTML = `
        <tr>
          <td colspan="7" style="text-align:center;">
            Gagal mengambil data OPD.
          </td>
        </tr>
      `;

      totalElement.textContent = "";

      showNotification(
        error?.message || "Gagal memuat data OPD.",
        "error"
      );

    } finally {
      isLoading = false;
    }
  }

  /**
   * Menampilkan formulir tambah atau edit OPD.
   */
  function openOPDForm(opd = null) {
    if (!active) return;

    const isEdit = Boolean(opd);

    modalContainer.innerHTML = `
      <div class="modal-overlay">

        <div
          class="modal"
          role="dialog"
          aria-modal="true"
          aria-labelledby="opdModalTitle"
        >

          <div class="card-header">
            <h3 id="opdModalTitle">
              ${isEdit ? "Edit Data OPD" : "Tambah OPD Baru"}
            </h3>

            <button
              type="button"
              id="closeOPDModal"
              class="btn btn-secondary"
            >
              Tutup
            </button>
          </div>

          <form id="opdForm">

            <div class="form-group">
              <label class="form-label" for="opdCode">
                Kode OPD *
              </label>

              <input
                id="opdCode"
                name="OPD_CODE"
                class="form-control"
                type="text"
                minlength="2"
                maxlength="20"
                pattern="[A-Za-z0-9]{2,20}"
                title="Kode OPD harus terdiri dari 2 sampai 20 karakter huruf atau angka tanpa spasi."
                autocomplete="off"
                required
                value="${escapeHTML(opd?.OPD_CODE || "")}"
              />
            </div>

            <div class="form-group">
              <label class="form-label" for="opdName">
                Nama OPD *
              </label>

              <input
                id="opdName"
                name="OPD_NAME"
                class="form-control"
                type="text"
                minlength="3"
                maxlength="150"
                required
                value="${escapeHTML(opd?.OPD_NAME || "")}"
              />
            </div>

            <div class="form-group">
              <label class="form-label" for="opdAddress">
                Alamat OPD
              </label>

              <textarea
                id="opdAddress"
                name="OPD_ADDRESS"
                class="form-control"
                maxlength="500"
                rows="3"
              >${escapeHTML(opd?.OPD_ADDRESS || "")}</textarea>
            </div>

            <div class="form-group">
              <label class="form-label" for="opdPhone">
                Nomor Telepon
              </label>

              <input
                id="opdPhone"
                name="OPD_PHONE"
                type="tel"
                class="form-control"
                value="${escapeHTML(opd?.OPD_PHONE || "")}"
              />
            </div>

            <div class="form-group">
              <label class="form-label" for="opdEmail">
                Email OPD
              </label>

              <input
                id="opdEmail"
                name="OPD_EMAIL"
                type="email"
                class="form-control"
                maxlength="254"
                value="${escapeHTML(opd?.OPD_EMAIL || "")}"
              />
            </div>

            <div
              id="opdFormError"
              class="notification notification-error"
              role="alert"
              hidden
            ></div>

            <div style="
              display:flex;
              justify-content:flex-end;
              gap:10px;
              margin-top:20px;
            ">
              <button
                type="button"
                id="cancelOPDForm"
                class="btn btn-secondary"
              >
                Batal
              </button>

              <button
                type="submit"
                id="saveOPDButton"
                class="btn btn-primary"
              >
                ${isEdit ? "Simpan Perubahan" : "Simpan OPD"}
              </button>
            </div>

          </form>
        </div>
      </div>
    `;

    const form = modalContainer.querySelector(
      "#opdForm"
    );

    const codeInput = modalContainer.querySelector(
      "#opdCode"
    );

    const closeButton = modalContainer.querySelector(
      "#closeOPDModal"
    );

    const cancelButton = modalContainer.querySelector(
      "#cancelOPDForm"
    );

    const errorBox = modalContainer.querySelector(
      "#opdFormError"
    );

    const saveButton = modalContainer.querySelector(
      "#saveOPDButton"
    );

    /**
     * Menutup formulir.
     */
    function closeModal() {
      modalContainer.innerHTML = "";
    }

    /**
     * Menampilkan pesan kesalahan formulir.
     */
    function showFormError(message) {
      errorBox.textContent = message;
      errorBox.hidden = false;
    }

    /**
     * Membersihkan pesan kesalahan.
     */
    function clearFormError() {
      errorBox.textContent = "";
      errorBox.hidden = true;
    }

    closeButton.addEventListener("click", closeModal);
    cancelButton.addEventListener("click", closeModal);

    /*
     * Kode OPD otomatis diubah menjadi huruf kapital.
     * Pemeriksaan akhir tetap dilakukan saat submit.
     */
    codeInput.addEventListener("input", () => {
      codeInput.value = codeInput.value.toUpperCase();
    });

    form.addEventListener("submit", async (event) => {
      event.preventDefault();

      if (!active || saveButton.disabled) return;

      clearFormError();

      const formData = new FormData(form);

      const payload = {
        OPD_CODE: String(
          formData.get("OPD_CODE") || ""
        ).trim().toUpperCase(),

        OPD_NAME: String(
          formData.get("OPD_NAME") || ""
        ).trim(),

        OPD_ADDRESS: String(
          formData.get("OPD_ADDRESS") || ""
        ).trim(),

        OPD_PHONE: String(
          formData.get("OPD_PHONE") || ""
        ).trim(),

        OPD_EMAIL: String(
          formData.get("OPD_EMAIL") || ""
        ).trim()
      };

      /*
       * Validasi kode OPD.
       */
      if (!/^[A-Z0-9]{2,20}$/.test(payload.OPD_CODE)) {
        showFormError(
          "Kode OPD wajib terdiri dari 2–20 karakter huruf A–Z atau angka 0–9, tanpa spasi atau karakter khusus."
        );

        codeInput.focus();
        return;
      }

      /*
       * Validasi nama OPD.
       */
      if (
        payload.OPD_NAME.length < 3 ||
        payload.OPD_NAME.length > 150
      ) {
        showFormError(
          "Nama OPD wajib terdiri dari 3–150 karakter."
        );

        modalContainer.querySelector("#opdName").focus();
        return;
      }

      /*
       * Validasi alamat OPD.
       */
      if (payload.OPD_ADDRESS.length > 500) {
        showFormError(
          "Alamat OPD maksimal 500 karakter."
        );

        modalContainer.querySelector("#opdAddress").focus();
        return;
      }

      /*
       * Validasi email dilakukan oleh browser
       * melalui atribut type=email.
       */
      if (!form.checkValidity()) {
        form.reportValidity();
        return;
      }

      saveButton.disabled = true;
      saveButton.textContent = "Menyimpan...";

      try {
        if (isEdit) {
          await apiPost("updateOPD", {
            OPD_ID: opd.OPD_ID,
            ...payload
          });
        } else {
          await apiPost("createOPD", payload);
        }

        if (!active) return;

        closeModal();

        showNotification(
          isEdit
            ? "Data OPD berhasil diperbarui."
            : "OPD berhasil ditambahkan."
        );

        await loadOPD();

      } catch (error) {
        if (!active) return;

        showFormError(
          error?.message || "Data OPD gagal disimpan."
        );

      } finally {
        if (active && saveButton.isConnected) {
          saveButton.disabled = false;
          saveButton.textContent = isEdit
            ? "Simpan Perubahan"
            : "Simpan OPD";
        }
      }
    });

    /*
     * Fokus awal diarahkan ke kode OPD.
     */
    codeInput.focus();
  }

  /**
   * Menangani tombol edit dan perubahan status.
   */
  async function handleTableClick(event) {
    const button = event.target.closest(
      "button[data-action]"
    );

    if (!button || !tableBody.contains(button)) {
      return;
    }

    if (button.disabled) return;

    const action = button.dataset.action;
    const id = button.dataset.id;

    const opd = opds.find(
      (item) => String(item.OPD_ID) === String(id)
    );

    if (!opd) {
      showNotification(
        "Data OPD tidak ditemukan. Silakan muat ulang daftar.",
        "error"
      );
      return;
    }

    if (action === "edit") {
      openOPDForm(opd);
      return;
    }

    if (action !== "toggle") return;

    const currentStatus = isOPDActive(opd.IS_ACTIVE);
    const nextStatus = !currentStatus;

    const confirmation = window.confirm(
      nextStatus
        ? `Aktifkan kembali OPD "${opd.OPD_NAME}"?`
        : `Nonaktifkan OPD "${opd.OPD_NAME}"?`
    );

    if (!confirmation) return;

    button.disabled = true;
    button.textContent = "Memproses...";

    try {
      await apiPost("updateOPDStatus", {
        OPD_ID: opd.OPD_ID,
        IS_ACTIVE: nextStatus
      });

      if (!active) return;

      showNotification(
        nextStatus
          ? "OPD berhasil diaktifkan."
          : "OPD berhasil dinonaktifkan."
      );

      await loadOPD();

    } catch (error) {
      if (!active) return;

      showNotification(
        error?.message || "Status OPD gagal diperbarui.",
        "error"
      );

      button.disabled = false;
      button.textContent = currentStatus
        ? "Nonaktifkan"
        : "Aktifkan";
    }
  }

  /**
   * Menangani pencarian OPD.
   */
  function handleSearch() {
    renderTable();
  }

  /**
   * Menangani tombol tambah OPD.
   */
  function handleAddClick() {
    openOPDForm();
  }

  /**
   * Membersihkan event halaman.
   */
  function cleanupOPD() {
    if (!active) return;

    active = false;

    searchInput.removeEventListener(
      "input",
      handleSearch
    );

    tableBody.removeEventListener(
      "click",
      handleTableClick
    );

    addButton.removeEventListener(
      "click",
      handleAddClick
    );

    modalContainer.innerHTML = "";
  }

  /*
   * Memasang event halaman.
   */
  searchInput.addEventListener(
    "input",
    handleSearch
  );

  tableBody.addEventListener(
    "click",
    handleTableClick
  );

  addButton.addEventListener(
    "click",
    handleAddClick
  );

  /*
   * Memuat data OPD ketika halaman dibuka.
   */
  loadOPD();

  /*
   * Fungsi cleanup dipanggil router
   * ketika pengguna berpindah halaman.
   */
  return cleanupOPD;
}
