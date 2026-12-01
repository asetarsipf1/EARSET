
/* =====================================
   EARSET1 - OPD PAGE
   Manajemen Organisasi Perangkat Daerah
===================================== */

import { apiGet, apiPost } from "../api.js";
import { requireAuth, getUserRole } from "../auth.js";

const ALLOWED_ROLES = [
  "SUPER_ADMIN",
  "OPERATOR_ASET"
];

/**
 * Mengamankan teks sebelum ditampilkan dalam HTML.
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
 * Memformat tanggal.
 */
function formatDate(value) {
  if (!value) return "-";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "-";
  }

  return date.toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "long",
    year: "numeric"
  });
}

/**
 * Memeriksa hak akses pengguna.
 */
function canManageOPD() {
  const role = String(getUserRole() || "")
    .trim()
    .toUpperCase()
    .replace(/[\s-]+/g, "_");

  return ALLOWED_ROLES.includes(role);
}

/**
 * Membuat tampilan status OPD.
 */
function renderStatus(isActive) {
  const active =
    isActive === true ||
    String(isActive).toUpperCase() === "TRUE" ||
    String(isActive).toUpperCase() === "AKTIF";

  if (active) {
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
        <td colspan="6" style="text-align:center;">
          Belum ada data OPD.
        </td>
      </tr>
    `;
  }

  return opds.map((opd) => {
    const id = escapeHTML(opd.OPD_ID);
    const active =
      opd.IS_ACTIVE === true ||
      String(opd.IS_ACTIVE).toUpperCase() === "TRUE" ||
      String(opd.IS_ACTIVE).toUpperCase() === "AKTIF";

    return `
      <tr>

        <td>${escapeHTML(opd.OPD_CODE)}</td>

        <td>${escapeHTML(opd.OPD_NAME)}</td>

        <td>${escapeHTML(opd.OPD_ADDRESS || "-")}</td>

        <td>${escapeHTML(opd.OPD_PHONE || "-")}</td>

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

  // Memastikan pengguna sudah login.
  requireAuth();

  // Memastikan role memiliki hak akses.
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

      <div id="opdNotification"
           aria-live="polite"></div>

      <div class="card">

        <div class="card-header">

          <h3 class="card-title">
            Daftar OPD
          </h3>

          <input
            type="search"
            id="opdSearch"
            class="search-input"
            placeholder="Cari kode atau nama OPD..."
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
                <th>Status</th>
                <th>Aksi</th>
              </tr>
            </thead>

            <tbody id="opdTableBody">
              <tr>
                <td colspan="6">
                  Memuat data OPD...
                </td>
              </tr>
            </tbody>

          </table>

        </div>

        <p id="opdTotal"
           style="
             margin-top:16px;
             color:var(--text-muted);
             font-size:13px;
           ">
        </p>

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
  function showNotification(text, type = "success") {
    notification.innerHTML = `
      <div class="notification notification-${type}">
        ${escapeHTML(text)}
      </div>
    `;
  }

  /**
   * Menampilkan tabel berdasarkan pencarian.
   */
  function renderTable() {
    if (!active) return;

    const keyword = searchInput.value
      .trim()
      .toLowerCase();

    const filtered = opds.filter((opd) => {
      const code = String(opd.OPD_CODE || "")
        .toLowerCase();

      const name = String(opd.OPD_NAME || "")
        .toLowerCase();

      return (
        code.includes(keyword) ||
        name.includes(keyword)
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
    tableBody.innerHTML = `
      <tr>
        <td colspan="6">Memuat data OPD...</td>
      </tr>
    `;

    try {
      const response = await apiGet("getOPD");

      if (!active) return;

      const data = response.data || {};

      opds = Array.isArray(data)
        ? data
        : Array.isArray(data.opds)
          ? data.opds
          : [];

      renderTable();

    } catch (error) {
      if (!active) return;

      tableBody.innerHTML = `
        <tr>
          <td colspan="6">
            Gagal mengambil data OPD.
          </td>
        </tr>
      `;

      showNotification(
        error.message || "Gagal memuat data OPD.",
        "error"
      );
    }
  }

  /**
   * Menampilkan formulir tambah/edit OPD.
   */
  function openOPDForm(opd = null) {
    const isEdit = Boolean(opd);

    modalContainer.innerHTML = `
      <div class="modal-overlay">

        <div class="modal"
             role="dialog"
             aria-modal="true"
             aria-labelledby="opdModalTitle">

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
                maxlength="20"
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
                value="${escapeHTML(opd?.OPD_EMAIL || "")}"
              />
            </div>

            <div id="opdFormError"
                 class="notification notification-error"
                 role="alert"
                 hidden>
            </div>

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

    const form = modalContainer.querySelector("#opdForm");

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

    function closeModal() {
      modalContainer.innerHTML = "";
    }

    closeButton.addEventListener("click", closeModal);
    cancelButton.addEventListener("click", closeModal);

    form.addEventListener("submit", async (event) => {
      event.preventDefault();

      const formData = new FormData(form);

      const payload = {
        OPD_CODE: String(
          formData.get("OPD_CODE") || ""
        ).trim(),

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

      if (
        !payload.OPD_CODE ||
        !payload.OPD_NAME
      ) {
        errorBox.textContent =
          "Kode dan nama OPD wajib diisi.";

        errorBox.hidden = false;
        return;
      }

      if (payload.OPD_CODE.length > 20) {
        errorBox.textContent =
          "Kode OPD maksimal 20 karakter.";

        errorBox.hidden = false;
        return;
      }

      if (payload.OPD_NAME.length > 150) {
        errorBox.textContent =
          "Nama OPD maksimal 150 karakter.";

        errorBox.hidden = false;
        return;
      }

      if (payload.OPD_ADDRESS.length > 500) {
        errorBox.textContent =
          "Alamat OPD maksimal 500 karakter.";

        errorBox.hidden = false;
        return;
      }

      saveButton.disabled = true;
      saveButton.textContent = "Menyimpan...";

      errorBox.hidden = true;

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
        errorBox.textContent =
          error.message || "Data OPD gagal disimpan.";

        errorBox.hidden = false;

      } finally {
        if (active && saveButton.isConnected) {
          saveButton.disabled = false;
          saveButton.textContent = isEdit
            ? "Simpan Perubahan"
            : "Simpan OPD";
        }
      }
    });
  }

  /**
   * Menangani tombol edit dan perubahan status.
   */
  async function handleTableClick(event) {
    const button = event.target.closest("button[data-action]");

    if (!button || !tableBody.contains(button)) {
      return;
    }

    const action = button.dataset.action;
    const id = button.dataset.id;

    const opd = opds.find(
      (item) => String(item.OPD_ID) === String(id)
    );

    if (!opd) return;

    if (action === "edit") {
      openOPDForm(opd);
      return;
    }

    if (action === "toggle") {
      const isActive =
        opd.IS_ACTIVE === true ||
        String(opd.IS_ACTIVE).toUpperCase() === "TRUE" ||
        String(opd.IS_ACTIVE).toUpperCase() === "AKTIF";

      const nextStatus = !isActive;

      const confirmation = window.confirm(
        nextStatus
          ? `Aktifkan kembali OPD ${opd.OPD_NAME}?`
          : `Nonaktifkan OPD ${opd.OPD_NAME}?`
      );

      if (!confirmation) return;

      button.disabled = true;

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
        showNotification(
          error.message || "Status OPD gagal diperbarui.",
          "error"
        );

        button.disabled = false;
      }
    }
  }

  /**
   * Menangani pencarian.
   */
  function handleSearch() {
    renderTable();
  }

  /**
   * Membersihkan seluruh event halaman.
   */
  function cleanupOPD() {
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
  }

  function handleAddClick() {
    openOPDForm();
  }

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

  // Memuat data OPD pertama kali.
  loadOPD();

  return cleanupOPD;
}
