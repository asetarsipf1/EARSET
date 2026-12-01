
/* =====================================
   EARSET1 - DOCUMENTS PAGE
   Manajemen Dokumen Aset
===================================== */

import { apiGet, apiPost } from "../api.js";
import {
  requireAuth,
  getUserRole
} from "../auth.js";

const MANAGER_ROLES = [
  "SUPER_ADMIN",
  "OPERATOR_ASET",
  "OPERATOR_OPD"
];

/**
 * Mengamankan teks sebelum ditampilkan.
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
 * Menyesuaikan format role.
 */
function normalizeRole(value) {
  return String(value || "")
    .trim()
    .toUpperCase()
    .replace(/[\s-]+/g, "_");
}

/**
 * Memeriksa apakah pengguna boleh mengelola dokumen.
 */
function canManageDocuments() {
  return MANAGER_ROLES.includes(
    normalizeRole(getUserRole())
  );
}

/**
 * Memeriksa status penghapusan.
 */
function isDeleted(value) {
  return (
    value === true ||
    String(value).toUpperCase() === "TRUE"
  );
}

/**
 * Format tanggal.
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
 * Format tanggal untuk input HTML.
 */
function toDateInput(value) {
  if (!value) return "";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "";
  }

  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0")
  ].join("-");
}

/**
 * Menampilkan label status dokumen.
 */
function renderStatus(status) {
  const value = String(status || "").toUpperCase();

  if (["AKTIF", "ACTIVE", "BERLAKU"].includes(value)) {
    return `<span class="badge badge-success">${escapeHTML(status)}</span>`;
  }

  if (["DRAFT", "MENUNGGU"].includes(value)) {
    return `<span class="badge badge-warning">${escapeHTML(status)}</span>`;
  }

  if (["NONAKTIF", "INACTIVE", "ARSIP"].includes(value)) {
    return `<span class="badge badge-info">${escapeHTML(status)}</span>`;
  }

  return `<span class="badge badge-info">${escapeHTML(status || "-")}</span>`;
}

/**
 * Membuat pilihan OPD aktif.
 */
function renderOPDOptions(opds, selectedID) {
  const activeOPDs = opds.filter((opd) => {
    return (
      opd.IS_ACTIVE === true ||
      ["TRUE", "AKTIF"].includes(
        String(opd.IS_ACTIVE).toUpperCase()
      )
    );
  });

  return `
    <option value="">Pilih OPD</option>

    ${activeOPDs.map((opd) => `
      <option
        value="${escapeHTML(opd.OPD_ID)}"
        ${String(selectedID || "") === String(opd.OPD_ID) ? "selected" : ""}
      >
        ${escapeHTML(opd.OPD_NAME)}
      </option>
    `).join("")}
  `;
}

/**
 * Membuat baris tabel dokumen.
 */
function renderDocumentRows(documents, opdMap, canEdit) {
  if (!documents.length) {
    return `
      <tr>
        <td colspan="7" style="text-align:center;">
          Belum ada data dokumen.
        </td>
      </tr>
    `;
  }

  return documents.map((doc) => {
    const opdName =
      opdMap.get(String(doc.OPD_ID)) || "-";

    const actions = canEdit
      ? `
        <div style="
          display:flex;
          gap:6px;
          flex-wrap:wrap;
        ">

          <button
            type="button"
            class="btn btn-secondary"
            data-action="edit"
            data-id="${escapeHTML(doc.DocumentID)}"
          >
            Edit
          </button>

          <button
            type="button"
            class="btn btn-danger"
            data-action="delete"
            data-id="${escapeHTML(doc.DocumentID)}"
          >
            Hapus
          </button>

        </div>
      `
      : `<span style="color:var(--text-muted);">Lihat saja</span>`;

    return `
      <tr>

        <td>${escapeHTML(doc.DocumentNumber)}</td>

        <td>${escapeHTML(doc.DocumentTitle)}</td>

        <td>${escapeHTML(doc.DocumentType)}</td>

        <td>${escapeHTML(opdName)}</td>

        <td>${escapeHTML(formatDate(doc.DocumentDate))}</td>

        <td>${renderStatus(doc.DocumentStatus)}</td>

        <td>${actions}</td>

      </tr>
    `;
  }).join("");
}

/**
 * Menampilkan halaman Manajemen Dokumen.
 */
export function renderDocuments(container) {
  if (!container) {
    throw new Error(
      "Elemen halaman dokumen tidak ditemukan."
    );
  }

  const currentUser = requireAuth();
  const currentRole = normalizeRole(getUserRole());

  const canEdit = canManageDocuments();

  let documents = [];
  let opds = [];
  let active = true;

  const opdMap = new Map();

  container.innerHTML = `
    <section class="documents-page">

      <div style="
        display:flex;
        justify-content:space-between;
        align-items:center;
        gap:16px;
        flex-wrap:wrap;
        margin-bottom:20px;
      ">

        <div>
          <h2>Manajemen Dokumen</h2>
          <p>
            Pengelolaan informasi dokumen aset EARSET1.
          </p>
        </div>

        ${canEdit ? `
          <button
            type="button"
            id="addDocumentButton"
            class="btn btn-primary"
          >
            + Tambah Dokumen
          </button>
        ` : ""}

      </div>

      <div id="documentsNotification"
           aria-live="polite"></div>

      <div class="card">

        <div class="card-header">

          <h3 class="card-title">
            Daftar Dokumen
          </h3>

          <input
            type="search"
            id="documentsSearch"
            class="search-input"
            placeholder="Cari nomor, judul, kode aset, atau OPD..."
            aria-label="Cari dokumen"
          />

        </div>

        <div class="table-container">

          <table class="data-table">

            <thead>
              <tr>
                <th>Nomor Dokumen</th>
                <th>Judul Dokumen</th>
                <th>Jenis</th>
                <th>OPD</th>
                <th>Tanggal</th>
                <th>Status</th>
                <th>Aksi</th>
              </tr>
            </thead>

            <tbody id="documentsTableBody">
              <tr>
                <td colspan="7">Memuat data dokumen...</td>
              </tr>
            </tbody>

          </table>

        </div>

        <p id="documentsTotal"
           style="
             margin-top:16px;
             color:var(--text-muted);
             font-size:13px;
           ">
        </p>

      </div>

      <div id="documentsModalContainer"></div>

    </section>
  `;

  const tableBody = container.querySelector(
    "#documentsTableBody"
  );

  const searchInput = container.querySelector(
    "#documentsSearch"
  );

  const notification = container.querySelector(
    "#documentsNotification"
  );

  const modalContainer = container.querySelector(
    "#documentsModalContainer"
  );

  const totalElement = container.querySelector(
    "#documentsTotal"
  );

  const addButton = container.querySelector(
    "#addDocumentButton"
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
   * Menentukan apakah dokumen termasuk OPD pengguna.
   */
  function belongsToCurrentOPD(doc) {
    if (currentRole !== "OPERATOR_OPD") {
      return true;
    }

    return String(doc.OPD_ID) === String(currentUser.OPD_ID);
  }

  /**
   * Menampilkan tabel dokumen.
   */
  function renderTable() {
    const keyword = searchInput.value
      .trim()
      .toLowerCase();

    const visibleDocuments = documents.filter((doc) => {
      if (isDeleted(doc.IsDeleted)) return false;

      if (!belongsToCurrentOPD(doc)) return false;

      const opdName =
        opdMap.get(String(doc.OPD_ID)) || "";

      const searchable = [
        doc.DocumentNumber,
        doc.DocumentTitle,
        doc.DocumentType,
        doc.AssetCode,
        doc.Classification,
        opdName
      ];

      return searchable.some((value) =>
        String(value || "")
          .toLowerCase()
          .includes(keyword)
      );
    });

    tableBody.innerHTML = renderDocumentRows(
      visibleDocuments,
      opdMap,
      canEdit
    );

    totalElement.textContent =
      `Menampilkan ${visibleDocuments.length} dokumen.`;
  }

  /**
   * Mengambil dokumen dan OPD dari backend.
   */
  async function loadDocuments() {
    tableBody.innerHTML = `
      <tr>
        <td colspan="7">Memuat data dokumen...</td>
      </tr>
    `;

    try {
      const [documentResponse, opdResponse] =
        await Promise.all([
          apiGet("getDocuments"),
          apiGet("getOPD")
        ]);

      if (!active) return;

      const documentData = documentResponse.data || {};
      const opdData = opdResponse.data || {};

      documents = Array.isArray(documentData)
        ? documentData
        : Array.isArray(documentData.documents)
          ? documentData.documents
          : [];

      opds = Array.isArray(opdData)
        ? opdData
        : Array.isArray(opdData.opds)
          ? opdData.opds
          : [];

      opdMap.clear();

      opds.forEach((opd) => {
        opdMap.set(
          String(opd.OPD_ID),
          opd.OPD_NAME
        );
      });

      renderTable();

    } catch (error) {
      if (!active) return;

      tableBody.innerHTML = `
        <tr>
          <td colspan="7">
            Gagal mengambil data dokumen.
          </td>
        </tr>
      `;

      showNotification(
        error.message || "Gagal memuat data dokumen.",
        "error"
      );
    }
  }

  /**
   * Menampilkan formulir tambah atau edit.
   */
  function openDocumentForm(doc = null) {
    const isEdit = Boolean(doc);

    const assignedOPD =
      currentRole === "OPERATOR_OPD"
        ? currentUser.OPD_ID
        : doc?.OPD_ID || "";

    const availableOPDs = currentRole === "OPERATOR_OPD"
      ? opds.filter((opd) =>
          String(opd.OPD_ID) === String(currentUser.OPD_ID)
        )
      : opds;

    modalContainer.innerHTML = `
      <div class="modal-overlay">

        <div class="modal"
             role="dialog"
             aria-modal="true"
             aria-labelledby="documentModalTitle">

          <div class="card-header">

            <h3 id="documentModalTitle">
              ${isEdit ? "Edit Dokumen" : "Tambah Dokumen"}
            </h3>

            <button
              type="button"
              id="closeDocumentModal"
              class="btn btn-secondary"
            >
              Tutup
            </button>

          </div>

          <form id="documentForm">

            <div class="form-group">
              <label class="form-label" for="documentNumber">
                Nomor Dokumen *
              </label>

              <input
                id="documentNumber"
                name="DocumentNumber"
                class="form-control"
                maxlength="100"
                required
                value="${escapeHTML(doc?.DocumentNumber || "")}"
              />
            </div>

            <div class="form-group">
              <label class="form-label" for="documentTitle">
                Judul Dokumen *
              </label>

              <input
                id="documentTitle"
                name="DocumentTitle"
                class="form-control"
                maxlength="250"
                required
                value="${escapeHTML(doc?.DocumentTitle || "")}"
              />
            </div>

            <div class="form-group">
              <label class="form-label" for="documentType">
                Jenis Dokumen *
              </label>

              <input
                id="documentType"
                name="DocumentType"
                class="form-control"
                required
                value="${escapeHTML(doc?.DocumentType || "")}"
              />
            </div>

            <div class="form-group">
              <label class="form-label" for="documentDate">
                Tanggal Dokumen
              </label>

              <input
                id="documentDate"
                name="DocumentDate"
                type="date"
                class="form-control"
                value="${escapeHTML(toDateInput(doc?.DocumentDate))}"
              />
            </div>

            <div class="form-group">
              <label class="form-label" for="documentOPD">
                OPD Pemilik *
              </label>

              <select
                id="documentOPD"
                name="OPD_ID"
                class="form-control"
                required
                ${currentRole === "OPERATOR_OPD" ? "disabled" : ""}
              >
                ${renderOPDOptions(availableOPDs, assignedOPD)}
              </select>

              ${currentRole === "OPERATOR_OPD" ? `
                <input
                  type="hidden"
                  name="OPD_ID"
                  value="${escapeHTML(currentUser.OPD_ID || "")}"
                />
              ` : ""}
            </div>

            <div class="form-group">
              <label class="form-label" for="assetCode">
                Kode Aset
              </label>

              <input
                id="assetCode"
                name="AssetCode"
                class="form-control"
                value="${escapeHTML(doc?.AssetCode || "")}"
              />
            </div>

            <div class="form-group">
              <label class="form-label" for="classification">
                Klasifikasi
              </label>

              <input
                id="classification"
                name="Classification"
                class="form-control"
                value="${escapeHTML(doc?.Classification || "")}"
              />
            </div>

            <div class="form-group">
              <label class="form-label" for="documentStatus">
                Status Dokumen
              </label>

              <input
                id="documentStatus"
                name="DocumentStatus"
                class="form-control"
                value="${escapeHTML(doc?.DocumentStatus || "AKTIF")}"
              />
            </div>

            <div class="form-group">
              <label class="form-label" for="documentDescription">
                Keterangan
              </label>

              <textarea
                id="documentDescription"
                name="Description"
                class="form-control"
                rows="4"
              >${escapeHTML(doc?.Description || "")}</textarea>
            </div>

            <div id="documentFormError"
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
                id="cancelDocumentForm"
                class="btn btn-secondary"
              >
                Batal
              </button>

              <button
                type="submit"
                id="saveDocumentButton"
                class="btn btn-primary"
              >
                ${isEdit ? "Simpan Perubahan" : "Simpan Dokumen"}
              </button>

            </div>

          </form>

        </div>

      </div>
    `;

    const form = modalContainer.querySelector("#documentForm");
    const errorBox = modalContainer.querySelector("#documentFormError");
    const saveButton = modalContainer.querySelector("#saveDocumentButton");

    function closeModal() {
      modalContainer.innerHTML = "";
    }

    modalContainer.querySelector(
      "#closeDocumentModal"
    ).addEventListener("click", closeModal);

    modalContainer.querySelector(
      "#cancelDocumentForm"
    ).addEventListener("click", closeModal);

    form.addEventListener("submit", async (event) => {
      event.preventDefault();

      const formData = new FormData(form);

      const payload = {
        DocumentNumber: String(
          formData.get("DocumentNumber") || ""
        ).trim(),

        DocumentTitle: String(
          formData.get("DocumentTitle") || ""
        ).trim(),

        DocumentType: String(
          formData.get("DocumentType") || ""
        ).trim(),

        DocumentDate: String(
          formData.get("DocumentDate") || ""
        ),

        Description: String(
          formData.get("Description") || ""
        ).trim(),

        OPD_ID: String(
          formData.get("OPD_ID") || ""
        ).trim(),

        AssetCode: String(
          formData.get("AssetCode") || ""
        ).trim(),

        Classification: String(
          formData.get("Classification") || ""
        ).trim(),

        DocumentStatus: String(
          formData.get("DocumentStatus") || ""
        ).trim()
      };

      if (
        !payload.DocumentNumber ||
        !payload.DocumentTitle ||
        !payload.DocumentType ||
        !payload.OPD_ID
      ) {
        errorBox.textContent =
          "Nomor, judul, jenis dokumen, dan OPD wajib diisi.";

        errorBox.hidden = false;
        return;
      }

      if (
        currentRole === "OPERATOR_OPD" &&
        String(payload.OPD_ID) !== String(currentUser.OPD_ID)
      ) {
        errorBox.textContent =
          "Anda hanya dapat mengelola dokumen OPD sendiri.";

        errorBox.hidden = false;
        return;
      }

      saveButton.disabled = true;
      saveButton.textContent = "Menyimpan...";
      errorBox.hidden = true;

      try {
        if (isEdit) {
          await apiPost("updateDocument", {
            DocumentID: doc.DocumentID,
            ...payload
          });
        } else {
          await apiPost("createDocument", payload);
        }

        if (!active) return;

        closeModal();

        showNotification(
          isEdit
            ? "Dokumen berhasil diperbarui."
            : "Dokumen berhasil ditambahkan."
        );

        await loadDocuments();

      } catch (error) {
        errorBox.textContent =
          error.message || "Dokumen gagal disimpan.";

        errorBox.hidden = false;

      } finally {
        if (active && saveButton.isConnected) {
          saveButton.disabled = false;
          saveButton.textContent = isEdit
            ? "Simpan Perubahan"
            : "Simpan Dokumen";
        }
      }
    });
  }

  /**
   * Menangani aksi edit dan hapus lunak.
   */
  async function handleTableClick(event) {
    const button = event.target.closest(
      "button[data-action]"
    );

    if (!button || !tableBody.contains(button)) {
      return;
    }

    const doc = documents.find(
      (item) =>
        String(item.DocumentID) === String(button.dataset.id)
    );

    if (!doc || isDeleted(doc.IsDeleted)) return;

    if (!belongsToCurrentOPD(doc)) {
      showNotification(
        "Anda tidak memiliki akses ke dokumen OPD tersebut.",
        "error"
      );
      return;
    }

    if (button.dataset.action === "edit") {
      openDocumentForm(doc);
      return;
    }

    if (button.dataset.action === "delete") {
      const confirmation = window.confirm(
        `Apakah Anda yakin ingin menghapus dokumen "${doc.DocumentTitle}"? Dokumen akan ditandai sebagai terhapus.`
      );

      if (!confirmation) return;

      button.disabled = true;

      try {
        await apiPost("deleteDocument", {
          DocumentID: doc.DocumentID
        });

        if (!active) return;

        showNotification(
          "Dokumen berhasil ditandai sebagai terhapus."
        );

        await loadDocuments();

      } catch (error) {
        showNotification(
          error.message || "Dokumen gagal dihapus.",
          "error"
        );

        button.disabled = false;
      }
    }
  }

  function handleSearch() {
    renderTable();
  }

  function handleAddClick() {
    openDocumentForm();
  }

  searchInput.addEventListener("input", handleSearch);

  tableBody.addEventListener("click", handleTableClick);

  if (addButton) {
    addButton.addEventListener("click", handleAddClick);
  }

  loadDocuments();

  return function cleanupDocuments() {
    active = false;

    searchInput.removeEventListener("input", handleSearch);

    tableBody.removeEventListener("click", handleTableClick);

    if (addButton) {
      addButton.removeEventListener("click", handleAddClick);
    }
  };
}
