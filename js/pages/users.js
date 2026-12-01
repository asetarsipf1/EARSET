
/* =====================================
   EARSET1 - USERS PAGE
   Manajemen Pengguna Aplikasi
===================================== */

import { apiGet, apiPost } from "../api.js";
import { requireAuth, getUserRole } from "../auth.js";

const MANAGER_ROLES = [
  "SUPER_ADMIN",
  "OPERATOR_ASET"
];

const USER_ROLES = [
  "SUPER_ADMIN",
  "OPERATOR_ASET",
  "OPERATOR_OPD",
  "GUEST"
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
 * Memeriksa hak akses.
 */
function canManageUsers() {
  return MANAGER_ROLES.includes(
    normalizeRole(getUserRole())
  );
}

/**
 * Memformat nama role untuk tampilan.
 */
function formatRole(role) {
  const labels = {
    SUPER_ADMIN: "Super Admin",
    OPERATOR_ASET: "Operator Aset",
    OPERATOR_OPD: "Operator OPD",
    GUEST: "Guest"
  };

  return labels[normalizeRole(role)] || role || "-";
}

/**
 * Memeriksa status akun aktif.
 */
function isUserActive(status) {
  return (
    status === true ||
    ["ACTIVE", "AKTIF", "TRUE"].includes(
      String(status).toUpperCase()
    )
  );
}

/**
 * Menampilkan label status akun.
 */
function renderStatus(status) {
  return isUserActive(status)
    ? `<span class="badge badge-success">Aktif</span>`
    : `<span class="badge badge-danger">Tidak Aktif</span>`;
}

/**
 * Menampilkan baris tabel pengguna.
 */
function renderUserRows(users, opdMap) {
  if (!users.length) {
    return `
      <tr>
        <td colspan="6" style="text-align:center;">
          Belum ada data pengguna.
        </td>
      </tr>
    `;
  }

  return users.map((user) => {
    const id = escapeHTML(user.UserID);

    const opdName = user.OPD_ID
      ? opdMap.get(String(user.OPD_ID)) || "-"
      : "-";

    return `
      <tr>
        <td>${escapeHTML(user.Username)}</td>

        <td>${escapeHTML(user.FullName)}</td>

        <td>${escapeHTML(user.Email)}</td>

        <td>${escapeHTML(formatRole(user.Role))}</td>

        <td>${renderStatus(user.AccountStatus)}</td>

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
              class="btn ${
                isUserActive(user.AccountStatus)
                  ? "btn-danger"
                  : "btn-success"
              }"
              data-action="toggle"
              data-id="${id}"
            >
              ${
                isUserActive(user.AccountStatus)
                  ? "Nonaktifkan"
                  : "Aktifkan"
              }
            </button>
          </div>
        </td>
      </tr>
    `;
  }).join("");
}

/**
 * Menampilkan halaman Manajemen Pengguna.
 */
export function renderUsers(container) {
  if (!container) {
    throw new Error(
      "Elemen halaman pengguna tidak ditemukan."
    );
  }

  requireAuth();

  if (!canManageUsers()) {
    container.innerHTML = `
      <div class="card">
        <h2>Akses Ditolak</h2>
        <p>
          Anda tidak memiliki hak akses
          untuk mengelola pengguna.
        </p>
      </div>
    `;

    return function cleanupUsers() {};
  }

  let users = [];
  let opdList = [];
  let active = true;

  const opdMap = new Map();

  container.innerHTML = `
    <section class="users-page">

      <div style="
        display:flex;
        justify-content:space-between;
        align-items:center;
        gap:16px;
        flex-wrap:wrap;
        margin-bottom:20px;
      ">

        <div>
          <h2>Manajemen Pengguna</h2>
          <p>Pengelolaan akun pengguna EARSET1.</p>
        </div>

        <button
          type="button"
          id="addUserButton"
          class="btn btn-primary"
        >
          + Tambah Pengguna
        </button>

      </div>

      <div id="usersNotification"
           aria-live="polite"></div>

      <div class="card">

        <div class="card-header">

          <h3 class="card-title">
            Daftar Pengguna
          </h3>

          <input
            type="search"
            id="usersSearch"
            class="search-input"
            placeholder="Cari nama, username, atau email..."
            aria-label="Cari pengguna"
          />

        </div>

        <div class="table-container">

          <table class="data-table">

            <thead>
              <tr>
                <th>Username</th>
                <th>Nama Lengkap</th>
                <th>Email</th>
                <th>Role</th>
                <th>Status</th>
                <th>Aksi</th>
              </tr>
            </thead>

            <tbody id="usersTableBody">
              <tr>
                <td colspan="6">Memuat data...</td>
              </tr>
            </tbody>

          </table>

        </div>

        <p id="usersTotal"
           style="
             margin-top:16px;
             color:var(--text-muted);
             font-size:13px;
           ">
        </p>

      </div>

      <div id="usersModalContainer"></div>

    </section>
  `;

  const tableBody = container.querySelector(
    "#usersTableBody"
  );

  const searchInput = container.querySelector(
    "#usersSearch"
  );

  const notification = container.querySelector(
    "#usersNotification"
  );

  const modalContainer = container.querySelector(
    "#usersModalContainer"
  );

  const totalElement = container.querySelector(
    "#usersTotal"
  );

  const addButton = container.querySelector(
    "#addUserButton"
  );

  /**
   * Menampilkan notifikasi.
   */
  function showNotification(message, type = "success") {
    notification.innerHTML = `
      <div class="notification notification-${type}">
        ${escapeHTML(message)}
      </div>
    `;
  }

  /**
   * Menampilkan daftar pengguna.
   */
  function renderTable() {
    const keyword = searchInput.value
      .trim()
      .toLowerCase();

    const filtered = users.filter((user) => {
      return [
        user.Username,
        user.FullName,
        user.Email
      ].some((value) =>
        String(value || "")
          .toLowerCase()
          .includes(keyword)
      );
    });

    tableBody.innerHTML = renderUserRows(
      filtered,
      opdMap
    );

    totalElement.textContent =
      `Menampilkan ${filtered.length} dari ${users.length} pengguna.`;
  }

  /**
   * Mengambil data pengguna dan OPD.
   */
  async function loadUsers() {
    tableBody.innerHTML = `
      <tr>
        <td colspan="6">Memuat data pengguna...</td>
      </tr>
    `;

    try {
      const [userResponse, opdResponse] =
        await Promise.all([
          apiGet("getUsers"),
          apiGet("getOPD")
        ]);

      if (!active) return;

      const userData = userResponse.data || {};
      const opdData = opdResponse.data || {};

      users = Array.isArray(userData)
        ? userData
        : Array.isArray(userData.users)
          ? userData.users
          : [];

      opdList = Array.isArray(opdData)
        ? opdData
        : Array.isArray(opdData.opds)
          ? opdData.opds
          : [];

      opdMap.clear();

      opdList.forEach((opd) => {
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
          <td colspan="6">
            Gagal mengambil data pengguna.
          </td>
        </tr>
      `;

      showNotification(
        error.message || "Gagal memuat data.",
        "error"
      );
    }
  }

  /**
   * Membuat pilihan role.
   */
  function renderRoleOptions(selectedRole) {
    return USER_ROLES.map((role) => `
      <option
        value="${role}"
        ${normalizeRole(selectedRole) === role ? "selected" : ""}
      >
        ${formatRole(role)}
      </option>
    `).join("");
  }

  /**
   * Membuat pilihan OPD aktif.
   */
  function renderOPDOptions(selectedID) {
    const activeOPDs = opdList.filter((opd) => {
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
   * Membuka formulir pengguna.
   */
  function openUserForm(user = null) {
    const isEdit = Boolean(user);

    // Operator Aset tidak boleh mengelola Super Admin.
    if (
      normalizeRole(getUserRole()) === "OPERATOR_ASET" &&
      normalizeRole(user?.Role) === "SUPER_ADMIN"
    ) {
      showNotification(
        "Operator Aset tidak dapat mengelola akun Super Admin.",
        "error"
      );
      return;
    }

    const selectedRole = normalizeRole(
      user?.Role || "OPERATOR_OPD"
    );

    modalContainer.innerHTML = `
      <div class="modal-overlay">

        <div class="modal"
             role="dialog"
             aria-modal="true"
             aria-labelledby="userModalTitle">

          <div class="card-header">

            <h3 id="userModalTitle">
              ${isEdit ? "Edit Pengguna" : "Tambah Pengguna"}
            </h3>

            <button
              type="button"
              id="closeUserModal"
              class="btn btn-secondary"
            >
              Tutup
            </button>

          </div>

          <form id="userForm">

            <div class="form-group">
              <label class="form-label" for="userUsername">
                Username *
              </label>

              <input
                id="userUsername"
                name="Username"
                class="form-control"
                maxlength="50"
                required
                value="${escapeHTML(user?.Username || "")}"
                ${isEdit ? "readonly" : ""}
              />
            </div>

            <div class="form-group">
              <label class="form-label" for="userFullName">
                Nama Lengkap *
              </label>

              <input
                id="userFullName"
                name="FullName"
                class="form-control"
                maxlength="150"
                required
                value="${escapeHTML(user?.FullName || "")}"
              />
            </div>

            <div class="form-group">
              <label class="form-label" for="userEmail">
                Email *
              </label>

              <input
                id="userEmail"
                name="Email"
                type="email"
                class="form-control"
                required
                value="${escapeHTML(user?.Email || "")}"
              />
            </div>

            <div class="form-group">
              <label class="form-label" for="userRole">
                Role *
              </label>

              <select
                id="userRole"
                name="Role"
                class="form-control"
                required
              >
                ${renderRoleOptions(selectedRole)}
              </select>
            </div>

            <div class="form-group"
                 id="userOPDGroup">

              <label class="form-label" for="userOPD">
                OPD Penugasan
              </label>

              <select
                id="userOPD"
                name="OPD_ID"
                class="form-control"
              >
                ${renderOPDOptions(user?.OPD_ID)}
              </select>

            </div>

            <div id="userFormError"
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
                id="cancelUserForm"
                class="btn btn-secondary"
              >
                Batal
              </button>

              <button
                type="submit"
                id="saveUserButton"
                class="btn btn-primary"
              >
                ${isEdit ? "Simpan Perubahan" : "Simpan Pengguna"}
              </button>

            </div>

          </form>

        </div>

      </div>
    `;

    const form = modalContainer.querySelector("#userForm");
    const roleInput = modalContainer.querySelector("#userRole");
    const opdInput = modalContainer.querySelector("#userOPD");
    const opdGroup = modalContainer.querySelector("#userOPDGroup");
    const errorBox = modalContainer.querySelector("#userFormError");
    const saveButton = modalContainer.querySelector("#saveUserButton");

    function updateOPDVisibility() {
      const needsOPD =
        normalizeRole(roleInput.value) === "OPERATOR_OPD";

      opdGroup.hidden = !needsOPD;
      opdInput.required = needsOPD;
    }

    function closeModal() {
      modalContainer.innerHTML = "";
    }

    modalContainer.querySelector(
      "#closeUserModal"
    ).addEventListener("click", closeModal);

    modalContainer.querySelector(
      "#cancelUserForm"
    ).addEventListener("click", closeModal);

    roleInput.addEventListener(
      "change",
      updateOPDVisibility
    );

    updateOPDVisibility();

    form.addEventListener("submit", async (event) => {
      event.preventDefault();

      const formData = new FormData(form);

      const payload = {
        Username: String(
          formData.get("Username") || ""
        ).trim(),

        FullName: String(
          formData.get("FullName") || ""
        ).trim(),

        Email: String(
          formData.get("Email") || ""
        ).trim(),

        Role: normalizeRole(
          formData.get("Role")
        ),

        OPD_ID: String(
          formData.get("OPD_ID") || ""
        ).trim() || null
      };

      if (
        !payload.Username ||
        !payload.FullName ||
        !payload.Email
      ) {
        errorBox.textContent =
          "Username, nama lengkap, dan email wajib diisi.";

        errorBox.hidden = false;
        return;
      }

      if (
        payload.Role === "OPERATOR_OPD" &&
        !payload.OPD_ID
      ) {
        errorBox.textContent =
          "Operator OPD wajib memiliki penugasan OPD.";

        errorBox.hidden = false;
        return;
      }

      if (
        payload.Role !== "OPERATOR_OPD"
      ) {
        payload.OPD_ID = null;
      }

      // Mencegah Operator Aset mengelola Super Admin.
      if (
        normalizeRole(getUserRole()) === "OPERATOR_ASET" &&
        payload.Role === "SUPER_ADMIN"
      ) {
        errorBox.textContent =
          "Operator Aset tidak dapat membuat atau mengubah akun menjadi Super Admin.";

        errorBox.hidden = false;
        return;
      }

      saveButton.disabled = true;
      saveButton.textContent = "Menyimpan...";
      errorBox.hidden = true;

      try {
        if (isEdit) {
          await apiPost("updateUser", {
            UserID: user.UserID,
            ...payload
          });
        } else {
          await apiPost("createUser", payload);
        }

        if (!active) return;

        closeModal();

        showNotification(
          isEdit
            ? "Data pengguna berhasil diperbarui."
            : "Pengguna berhasil ditambahkan."
        );

        await loadUsers();

      } catch (error) {
        errorBox.textContent =
          error.message || "Data pengguna gagal disimpan.";

        errorBox.hidden = false;

      } finally {
        if (active && saveButton.isConnected) {
          saveButton.disabled = false;
          saveButton.textContent = isEdit
            ? "Simpan Perubahan"
            : "Simpan Pengguna";
        }
      }
    });
  }

  /**
   * Menangani tombol edit dan status akun.
   */
  async function handleTableClick(event) {
    const button = event.target.closest(
      "button[data-action]"
    );

    if (!button || !tableBody.contains(button)) {
      return;
    }

    const user = users.find(
      (item) =>
        String(item.UserID) === String(button.dataset.id)
    );

    if (!user) return;

    if (
      normalizeRole(getUserRole()) === "OPERATOR_ASET" &&
      normalizeRole(user.Role) === "SUPER_ADMIN"
    ) {
      showNotification(
        "Operator Aset tidak dapat mengelola akun Super Admin.",
        "error"
      );
      return;
    }

    if (button.dataset.action === "edit") {
      openUserForm(user);
      return;
    }

    if (button.dataset.action === "toggle") {
      const nextStatus = !isUserActive(
        user.AccountStatus
      );

      if (
        !window.confirm(
          `${nextStatus ? "Aktifkan" : "Nonaktifkan"} akun ${user.Username}?`
        )
      ) {
        return;
      }

      button.disabled = true;

      try {
        await apiPost("updateUserStatus", {
          UserID: user.UserID,
          AccountStatus: nextStatus ? "ACTIVE" : "INACTIVE"
        });

        if (!active) return;

        showNotification(
          nextStatus
            ? "Akun berhasil diaktifkan."
            : "Akun berhasil dinonaktifkan."
        );

        await loadUsers();

      } catch (error) {
        showNotification(
          error.message || "Status akun gagal diperbarui.",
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
    openUserForm();
  }

  searchInput.addEventListener("input", handleSearch);

  tableBody.addEventListener("click", handleTableClick);

  addButton.addEventListener("click", handleAddClick);

  loadUsers();

  return function cleanupUsers() {
    active = false;

    searchInput.removeEventListener("input", handleSearch);

    tableBody.removeEventListener("click", handleTableClick);

    addButton.removeEventListener("click", handleAddClick);
  };
}
