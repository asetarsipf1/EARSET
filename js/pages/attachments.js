
/* =====================================
   EARSET1 - ATTACHMENTS PAGE
   Manajemen Lampiran Dokumen
===================================== */

import { apiGet, apiPost } from "../api.js";

import {
  requireAuth,
  getCurrentUser,
  getUserRole
} from "../auth.js";

const UPLOAD_ROLES = [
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
 * Menyamakan format role.
 */
function normalizeRole(value) {
  return String(value || "")
    .trim()
    .toUpperCase()
    .replace(/[\s-]+/g, "_");
}

/**
 * Memeriksa status aktif.
 */
function isActive(value) {
  return (
    value === true ||
    ["TRUE", "1", "AKTIF"].includes(
      String(value).toUpperCase()
    )
  );
}

/**
 * Format ukuran file.
 */
function formatFileSize(bytes) {
  const size = Number(bytes);

  if (!Number.isFinite(size) || size < 0) {
    return "-";
  }

  if (size < 1024) {
    return `${size} B`;
  }

  if (size < 1024 * 1024) {
    return `${(size / 1024).toFixed(1)} KB`;
  }

  if (size < 1024 * 1024 * 1024) {
    return `${(size / (1024 * 1024)).toFixed(1)} MB`;
  }

  return `${(size / (1024 * 1024 * 1024)).toFixed(2)} GB`;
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

  return date.toLocaleString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  });
}

/**
 * Mengubah hasil API menjadi array.
 */
function getArrayData(response, propertyName) {
  const data = response?.data ?? response;

  if (Array.isArray(data)) {
    return data;
  }

  if (Array.isArray(data?.[propertyName])) {
    return data[propertyName];
  }

  return [];
}

/**
 * Membaca file menjadi Base64.
 */
function readFileAsBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = () => {
      const result = String(reader.result || "");
      const separatorIndex = result.indexOf(",");

      if (separatorIndex === -1) {
        reject(new Error("File tidak dapat dibaca."));
        return;
      }

      resolve(result.substring(separatorIndex + 1));
    };

    reader.onerror = () => {
      reject(new Error("Gagal membaca file."));
    };

    reader.readAsDataURL(file);
  });
}

/**
 * Membuat pilihan dokumen.
 */
function renderDocumentOptions(documents, selectedID) {
  return `
    <option value="">Pilih dokumen</option>

    ${documents.map((doc) => `
      <option
        value="${escapeHTML(doc.DocumentID)}"
        ${String(doc.DocumentID) === String(selectedID || "") ? "selected" : ""}
      >
        ${escapeHTML(doc.DocumentNumber || "-")}
        - ${escapeHTML(doc.DocumentTitle || "-")}
      </option>
    `).join("")}
  `;
}

/**
 * Membuat baris daftar lampiran.
 */
function renderAttachmentRows(attachments, documentMap) {
  if (!attachments.length) {
    return `
      <tr>
        <td colspan="6" style="text-align:center;">
          Belum ada lampiran aktif.
        </td>
      </tr>
    `;
  }

  return attachments.map((attachment) => {
    const document = documentMap.get(
      String(attachment.DocumentID)
    );

    return `
      <tr>
        <td>${escapeHTML(attachment.FileName)}</td>

        <td>
          ${escapeHTML(document?.DocumentNumber || "-")}
          <br>
          <small>
            ${escapeHTML(document?.DocumentTitle || "Dokumen tidak ditemukan")}
          </small>
        </td>

        <td>${escapeHTML(attachment.FileType || "-")}</td>

        <td>${escapeHTML(formatFileSize(attachment.FileSize))}</td>

        <td>${escapeHTML(formatDate(attachment.UploadedAt))}</td>

        <td>
          <span class="badge badge-success">Aktif</span>
        </td>
      </tr>
    `;
  }).join("");
}

/**
 * Halaman Manajemen Lampiran.
 */
export function renderAttachments(container) {
  if (!container) {
    throw new Error(
      "Elemen halaman lampiran tidak ditemukan."
    );
  }

  const currentUser = requireAuth();
  const currentRole = normalizeRole(getUserRole());

  const canUpload = UPLOAD_ROLES.includes(currentRole);

  let attachments = [];
  let documents = [];
  let active = true;

  const documentMap = new Map();

  container.innerHTML = `
    <section class="attachments-page">

      <div style="
        display:flex;
        justify-content:space-between;
        align-items:center;
        gap:16px;
        flex-wrap:wrap;
        margin-bottom:20px;
      ">

        <div>
          <h2>Manajemen Lampiran</h2>
          <p>
            Pengelolaan file lampiran dokumen aset.
          </p>
        </div>

        ${canUpload ? `
          <button
            type="button"
            id="uploadAttachmentButton"
            class="btn btn-primary"
          >
            + Unggah Lampiran
          </button>
        ` : ""}

      </div>

      <div id="attachmentsNotification"
           aria-live="polite"></div>

      <div class="card">

        <div class="card-header">

          <h3 class="card-title">
            Daftar Lampiran
          </h3>

          <input
            type="search"
            id="attachmentsSearch"
            class="search-input"
            placeholder="Cari nama file atau dokumen..."
            aria-label="Cari lampiran"
          />

        </div>

        <div class="table-container">

          <table class="data-table">

            <thead>
              <tr>
                <th>Nama File</th>
                <th>Dokumen</th>
                <th>Jenis File</th>
                <th>Ukuran</th>
                <th>Tanggal Unggah</th>
                <th>Status</th>
              </tr>
            </thead>

            <tbody id="attachmentsTableBody">
              <tr>
                <td colspan="6">Memuat data lampiran...</td>
              </tr>
            </tbody>

          </table>

        </div>

        <p id="attachmentsTotal"
           style="
             margin-top:16px;
             color:var(--text-muted);
             font-size:13px;
           ">
        </p>

      </div>

      <div id="attachmentModalContainer"></div>

    </section>
  `;

  const tableBody = container.querySelector(
    "#attachmentsTableBody"
  );

  const searchInput = container.querySelector(
    "#attachmentsSearch"
  );

  const notification = container.querySelector(
    "#attachmentsNotification"
  );

  const modalContainer = container.querySelector(
    "#attachmentModalContainer"
  );

  const totalElement = container.querySelector(
    "#attachmentsTotal"
  );

  const uploadButton = container.querySelector(
    "#uploadAttachmentButton"
  );

  /**
   * Notifikasi halaman.
   */
  function showNotification(message, type = "success") {
    notification.innerHTML = `
      <div class="notification notification-${type}">
        ${escapeHTML(message)}
      </div>
    `;
  }

  /**
   * Membatasi dokumen sesuai OPD pengguna.
   */
  function getVisibleDocuments() {
    const activeDocuments = documents.filter((doc) => {
      return !(
        doc.IsDeleted === true ||
        String(doc.IsDeleted).toUpperCase() === "TRUE"
      );
    });

    if (currentRole === "OPERATOR_OPD") {
      return activeDocuments.filter((doc) =>
        String(doc.OPD_ID) === String(currentUser.OPD_ID)
      );
    }

    return activeDocuments;
  }

  /**
   * Membatasi lampiran sesuai dokumen yang dapat dilihat.
   */
  function getVisibleAttachments() {
    const visibleDocumentIDs = new Set(
      getVisibleDocuments().map((doc) =>
        String(doc.DocumentID)
      )
    );

    return attachments.filter((attachment) => {
      return (
        isActive(attachment.IsActive) &&
        visibleDocumentIDs.has(
          String(attachment.DocumentID)
        )
      );
    });
  }

  /**
   * Menampilkan daftar lampiran.
   */
  function renderTable() {
    const keyword = searchInput.value
      .trim()
      .toLowerCase();

    const visibleAttachments = getVisibleAttachments();

    const filteredAttachments = visibleAttachments.filter(
      (attachment) => {
        const document = documentMap.get(
          String(attachment.DocumentID)
        );

        const searchable = [
          attachment.FileName,
          attachment.FileType,
          document?.DocumentNumber,
          document?.DocumentTitle
        ];

        return searchable.some((value) =>
          String(value || "")
            .toLowerCase()
            .includes(keyword)
        );
      }
    );

    tableBody.innerHTML = renderAttachmentRows(
      filteredAttachments,
      documentMap
    );

    totalElement.textContent =
      `Menampilkan ${filteredAttachments.length} lampiran aktif.`;
  }

  /**
   * Mengambil data lampiran dan dokumen.
   */
  async function loadAttachments() {
    tableBody.innerHTML = `
      <tr>
        <td colspan="6">Memuat data lampiran...</td>
      </tr>
    `;

    try {
      const [attachmentResponse, documentResponse] =
        await Promise.all([
          apiGet("getAttachments"),
          apiGet("getDocuments")
        ]);

      if (!active) return;

      attachments = getArrayData(
        attachmentResponse,
        "attachments"
      );

      documents = getArrayData(
        documentResponse,
        "documents"
      );

      documentMap.clear();

      documents.forEach((doc) => {
        documentMap.set(
          String(doc.DocumentID),
          doc
        );
      });

      renderTable();

    } catch (error) {
      if (!active) return;

      tableBody.innerHTML = `
        <tr>
          <td colspan="6">
            Gagal mengambil data lampiran.
          </td>
        </tr>
      `;

      showNotification(
        error.message || "Gagal memuat data lampiran.",
        "error"
      );
    }
  }

  /**
   * Menampilkan formulir unggah lampiran.
   */
  function openUploadForm() {
    const availableDocuments = getVisibleDocuments();

    if (!availableDocuments.length) {
      showNotification(
        "Belum ada dokumen yang dapat dipilih. Tambahkan dokumen terlebih dahulu.",
        "error"
      );
      return;
    }

    modalContainer.innerHTML = `
      <div class="modal-overlay">

        <div class="modal"
             role="dialog"
             aria-modal="true"
             aria-labelledby="attachmentModalTitle">

          <div class="card-header">

            <h3 id="attachmentModalTitle">
              Unggah Lampiran
            </h3>

            <button
              type="button"
              id="closeAttachmentModal"
              class="btn btn-secondary"
            >
              Tutup
            </button>

          </div>

          <form id="attachmentForm">

            <div class="form-group">

              <label class="form-label" for="attachmentDocument">
                Dokumen Tujuan *
              </label>

              <select
                id="attachmentDocument"
                name="DocumentID"
                class="form-control"
                required
              >
                ${renderDocumentOptions(availableDocuments)}
              </select>

            </div>

            <div class="form-group">

              <label class="form-label" for="attachmentFile">
                Pilih File *
              </label>

              <input
                type="file"
                id="attachmentFile"
                name="attachmentFile"
                class="form-control"
                required
              />

              <small>
                File akan disimpan di Google Drive privat.
              </small>

            </div>

            <div id="selectedFileInfo"
                 style="margin-top:10px;"
                 aria-live="polite">
            </div>

            <div id="attachmentFormError"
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
                id="cancelAttachmentForm"
                class="btn btn-secondary"
              >
                Batal
              </button>

              <button
                type="submit"
                id="saveAttachmentButton"
                class="btn btn-primary"
              >
                Unggah File
              </button>

            </div>

          </form>

        </div>

      </div>
    `;

    const form = modalContainer.querySelector(
      "#attachmentForm"
    );

    const fileInput = modalContainer.querySelector(
      "#attachmentFile"
    );

    const fileInfo = modalContainer.querySelector(
      "#selectedFileInfo"
    );

    const errorBox = modalContainer.querySelector(
      "#attachmentFormError"
    );

    const saveButton = modalContainer.querySelector(
      "#saveAttachmentButton"
    );

    function closeModal() {
      modalContainer.innerHTML = "";
    }

    modalContainer.querySelector(
      "#closeAttachmentModal"
    ).addEventListener("click", closeModal);

    modalContainer.querySelector(
      "#cancelAttachmentForm"
    ).addEventListener("click", closeModal);

    fileInput.addEventListener("change", () => {
      const file = fileInput.files?.[0];

      fileInfo.textContent = file
        ? `${file.name} — ${formatFileSize(file.size)}`
        : "";
    });

    form.addEventListener("submit", async (event) => {
      event.preventDefault();

      const selectedFile = fileInput.files?.[0];

      const documentID = String(
        form.querySelector("#attachmentDocument").value
      ).trim();

      if (!documentID || !selectedFile) {
        errorBox.textContent =
          "Dokumen dan file wajib dipilih.";

        errorBox.hidden = false;
        return;
      }

      const selectedDocument = availableDocuments.find(
        (doc) =>
          String(doc.DocumentID) === documentID
      );

      if (!selectedDocument) {
        errorBox.textContent =
          "Dokumen yang dipilih tidak tersedia atau tidak dapat diakses.";

        errorBox.hidden = false;
        return;
      }

      saveButton.disabled = true;
      saveButton.textContent = "Mengunggah...";
      errorBox.hidden = true;

      try {
        const fileDataBase64 =
          await readFileAsBase64(selectedFile);

        if (!active) return;

        const payload = {
          DocumentID: documentID,
          FileName: selectedFile.name,
          FileType: selectedFile.name.includes(".")
            ? selectedFile.name.split(".").pop().toUpperCase()
            : "",
          MimeType: selectedFile.type || "application/octet-stream",
          FileSize: selectedFile.size,
          FileDataBase64: fileDataBase64
        };

        await apiPost("uploadAttachment", payload);

        if (!active) return;

        modalContainer.innerHTML = "";

        showNotification(
          "Lampiran berhasil diunggah."
        );

        await loadAttachments();

      } catch (error) {
        errorBox.textContent =
          error.message || "File gagal diunggah.";

        errorBox.hidden = false;

      } finally {
        if (active && saveButton.isConnected) {
          saveButton.disabled = false;
          saveButton.textContent = "Unggah File";
        }
      }
    });
  }

  /**
   * Event pencarian.
   */
  function handleSearch() {
    renderTable();
  }

  /**
   * Event tombol unggah.
   */
  function handleUploadClick() {
    openUploadForm();
  }

  searchInput.addEventListener("input", handleSearch);

  if (uploadButton) {
    uploadButton.addEventListener(
      "click",
      handleUploadClick
    );
  }

  loadAttachments();

  /**
   * Membersihkan event ketika halaman ditinggalkan.
   */
  return function cleanupAttachments() {
    active = false;

    searchInput.removeEventListener(
      "input",
      handleSearch
    );

    if (uploadButton) {
      uploadButton.removeEventListener(
        "click",
        handleUploadClick
      );
    }
  };
}
