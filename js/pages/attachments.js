
/* =====================================
   EARSET1 - ATTACHMENTS PAGE
   Manajemen Lampiran Dokumen
===================================== */

import { apiGet, apiPost } from "../api.js";
import { getCurrentUser } from "../auth.js";

/* =====================================
   KONFIGURASI UNGGAH
===================================== */

const UPLOAD_ROLES = [
  "SUPER_ADMIN",
  "OPERATOR_ASET",
  "OPERATOR_OPD"
];

const ALLOWED_EXTENSIONS = [
  "PDF",
  "DOC",
  "DOCX",
  "XLS",
  "XLSX",
  "PPT",
  "PPTX",
  "JPG",
  "JPEG",
  "PNG"
];

const MAX_FILE_SIZE = 20 * 1024 * 1024;

/* =====================================
   FUNGSI BANTU
===================================== */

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
    value === 1 ||
    ["TRUE", "1", "AKTIF"].includes(
      String(value).trim().toUpperCase()
    )
  );
}

/**
 * Memeriksa status penghapusan dokumen.
 */
function isDeleted(value) {
  return (
    value === true ||
    value === 1 ||
    ["TRUE", "1"].includes(
      String(value).trim().toUpperCase()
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
 * Mengambil ekstensi file.
 */
function getFileExtension(fileName) {
  const parts = String(fileName || "").split(".");

  if (parts.length < 2) {
    return "";
  }

  return parts.pop().trim().toUpperCase();
}

/**
 * Memvalidasi file sebelum diunggah.
 */
function validateFile(file) {
  if (!file) {
    return "Silakan pilih file terlebih dahulu.";
  }

  const extension = getFileExtension(file.name);

  if (!ALLOWED_EXTENSIONS.includes(extension)) {
    return (
      "Format file tidak diizinkan. " +
      "Gunakan PDF, DOC, DOCX, XLS, XLSX, PPT, PPTX, JPG, JPEG, atau PNG."
    );
  }

  if (file.size <= 0) {
    return "File kosong tidak dapat diunggah.";
  }

  if (file.size > MAX_FILE_SIZE) {
    return "Ukuran file melebihi batas maksimal 20 MB.";
  }

  return "";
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

    reader.onabort = () => {
      reject(new Error("Pembacaan file dibatalkan."));
    };

    reader.readAsDataURL(file);
  });
}

/* =====================================
   RENDER DOKUMEN
===================================== */

/**
 * Membuat pilihan dokumen.
 */
function renderDocumentOptions(documents) {
  return `
    <option value="">Pilih dokumen</option>

    ${documents.map((doc) => `
      <option value="${escapeHTML(doc.DocumentID)}">
        ${escapeHTML(doc.DocumentNumber || "-")}
        - ${escapeHTML(doc.DocumentTitle || "-")}
      </option>
    `).join("")}
  `;
}

/* =====================================
   RENDER LAMPIRAN
===================================== */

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
            ${escapeHTML(
              document?.DocumentTitle ||
              "Dokumen tidak ditemukan"
            )}
          </small>
        </td>

        <td>${escapeHTML(attachment.FileType || "-")}</td>

        <td>
          ${escapeHTML(formatFileSize(attachment.FileSize))}
        </td>

        <td>
          ${escapeHTML(formatDate(attachment.UploadedAt))}
        </td>

        <td>
          <span class="badge badge-success">Aktif</span>
        </td>
      </tr>
    `;
  }).join("");
}

/* =====================================
   HALAMAN ATTACHMENTS
===================================== */

/**
 * Menampilkan halaman Manajemen Lampiran.
 */
export function renderAttachments(container) {
  if (!container) {
    throw new Error(
      "Elemen halaman lampiran tidak ditemukan."
    );
  }

  const currentUser = getCurrentUser();

  if (!currentUser) {
    container.innerHTML = `
      <section class="attachments-page">
        <div class="notification notification-error">
          Silakan login terlebih dahulu untuk mengakses halaman ini.
        </div>
      </section>
    `;

    return function cleanupAttachments() {};
  }

  const currentRole = normalizeRole(
    currentUser.role ?? currentUser.Role
  );

  const currentOPD_ID =
    currentUser.OPD_ID ?? currentUser.opdId ?? "";

  const canUpload = UPLOAD_ROLES.includes(currentRole);

  let attachments = [];
  let documents = [];
  let active = true;

  const documentMap = new Map();

  /* =================================
     TAMPILAN HALAMAN
  ================================= */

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

      <div
        id="attachmentsNotification"
        aria-live="polite"
      ></div>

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
                <td colspan="6">
                  Memuat data lampiran...
                </td>
              </tr>
            </tbody>

          </table>

        </div>

        <p
          id="attachmentsTotal"
          style="
            margin-top:16px;
            color:var(--text-muted);
            font-size:13px;
          "
        ></p>

      </div>

      <div id="attachmentModalContainer"></div>

    </section>
  `;

  /* =================================
     REFERENSI ELEMEN
  ================================= */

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

  /* =================================
     NOTIFIKASI
  ================================= */

  function showNotification(message, type = "success") {
    notification.innerHTML = `
      <div class="notification notification-${type}">
        ${escapeHTML(message)}
      </div>
    `;
  }

  /* =================================
     FILTER DOKUMEN BERDASARKAN ROLE
  ================================= */

  function getVisibleDocuments() {
    const activeDocuments = documents.filter((doc) => {
      return !isDeleted(doc.IsDeleted);
    });

    if (currentRole === "OPERATOR_OPD") {
      return activeDocuments.filter((doc) =>
        String(doc.OPD_ID) === String(currentOPD_ID)
      );
    }

    return activeDocuments;
  }

  /* =================================
     FILTER LAMPIRAN
  ================================= */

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

  /* =================================
     TAMPILKAN TABEL
  ================================= */

  function renderTable() {
    if (!active) return;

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

  /* =================================
     MEMUAT DATA
  ================================= */

  async function loadAttachments() {
    tableBody.innerHTML = `
      <tr>
        <td colspan="6">
          Memuat data lampiran...
        </td>
      </tr>
    `;

    try {
      const [
        attachmentResponse,
        documentResponse
      ] = await Promise.all([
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

  /* =================================
     FORMULIR UNGGAH
  ================================= */

  function openUploadForm() {
    if (!canUpload) {
      showNotification(
        "Anda tidak memiliki hak akses untuk mengunggah lampiran.",
        "error"
      );
      return;
    }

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

        <div
          class="modal"
          role="dialog"
          aria-modal="true"
          aria-labelledby="attachmentModalTitle"
        >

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

              <label
                class="form-label"
                for="attachmentDocument"
              >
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

              <label
                class="form-label"
                for="attachmentFile"
              >
                Pilih File *
              </label>

              <input
                type="file"
                id="attachmentFile"
                name="attachmentFile"
                class="form-control"
                accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.jpg,.jpeg,.png"
                required
              />

              <small>
                Format PDF, DOC, DOCX, XLS, XLSX, PPT,
                PPTX, JPG, JPEG, PNG. Maksimal 20 MB.
              </small>

            </div>

            <div
              id="selectedFileInfo"
              style="margin-top:10px;"
              aria-live="polite"
            ></div>

            <div
              id="attachmentFormError"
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

    const closeButton = modalContainer.querySelector(
      "#closeAttachmentModal"
    );

    const cancelButton = modalContainer.querySelector(
      "#cancelAttachmentForm"
    );

    let uploadInProgress = false;

    function closeModal() {
      if (uploadInProgress) return;

      modalContainer.innerHTML = "";
    }

    closeButton.addEventListener("click", closeModal);

    cancelButton.addEventListener("click", closeModal);

    fileInput.addEventListener("change", () => {
      const file = fileInput.files?.[0];

      errorBox.hidden = true;

      if (!file) {
        fileInfo.textContent = "";
        return;
      }

      const validationError = validateFile(file);

      if (validationError) {
        fileInfo.textContent = "";
        errorBox.textContent = validationError;
        errorBox.hidden = false;
        return;
      }

      fileInfo.textContent =
        `${file.name} — ${formatFileSize(file.size)}`;
    });

    /* =================================
       PROSES UNGGAH
    ================================= */

    form.addEventListener("submit", async (event) => {
      event.preventDefault();

      if (uploadInProgress || !active) return;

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

      const validationError = validateFile(selectedFile);

      if (validationError) {
        errorBox.textContent = validationError;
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

      uploadInProgress = true;

      saveButton.disabled = true;
      closeButton.disabled = true;
      cancelButton.disabled = true;
      fileInput.disabled = true;

      saveButton.textContent = "Mengunggah...";
      errorBox.hidden = true;

      try {
        const fileDataBase64 =
          await readFileAsBase64(selectedFile);

        if (!active) return;

        const payload = {
          DocumentID: documentID,
          FileName: selectedFile.name,
          FileType: getFileExtension(selectedFile.name),
          MimeType:
            selectedFile.type || "application/octet-stream",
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
        if (!active) return;

        errorBox.textContent =
          error.message || "File gagal diunggah.";

        errorBox.hidden = false;

      } finally {
        uploadInProgress = false;

        if (active && saveButton.isConnected) {
          saveButton.disabled = false;
          closeButton.disabled = false;
          cancelButton.disabled = false;
          fileInput.disabled = false;

          saveButton.textContent = "Unggah File";
        }
      }
    });
  }

  /* =================================
     EVENT HALAMAN
  ================================= */

  function handleSearch() {
    renderTable();
  }

  function handleUploadClick() {
    openUploadForm();
  }

  searchInput.addEventListener(
    "input",
    handleSearch
  );

  if (uploadButton) {
    uploadButton.addEventListener(
      "click",
      handleUploadClick
    );
  }

  /* =================================
     INISIALISASI
  ================================= */

  loadAttachments();

  /* =================================
     CLEANUP
  ================================= */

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

    modalContainer.innerHTML = "";
  };
}
