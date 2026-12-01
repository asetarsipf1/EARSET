/* =====================================
   EARSET1 - USERS PAGE
   Manajemen Pengguna Aplikasi
===================================== */

import { apiGet, apiPost } from "../api.js";
import {
  getCurrentUser,
  isLoggedIn
} from "../auth.js";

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
 * Mengambil role pengguna yang sedang login.
 */
function getCurrentRole() {
  const user = getCurrentUser();

  return normalizeRole(
    user?.role ?? user?.Role
  );
}

/**
 * Memeriksa hak akses pengelolaan pengguna.
 */
function canManageUsers() {
  return (
    isLoggedIn() &&
    MANAGER_ROLES.includes(getCurrentRole())
  );
}

/**
 * Memeriksa apakah pengguna adalah Super Admin.
 */
function isSuperAdmin() {
  return getCurrentRole() === "SUPER_ADMIN";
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

  const normalized = normalizeRole(role);

  return labels[normalized] || "-";
}

/**
 * Memeriksa status akun aktif.
 */
function isUserActive(status) {
  return (
    status === true ||
    ["ACTIVE", "AKTIF", "TRUE", "1"].includes(
      String(status ?? "").trim().toUpperCase()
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
 * Membuat baris tabel pengguna.
 */
function renderUserRows(users, opdMap, currentRole) {
  if (!Array.isArray(users) || users.length === 0) {
    return `
      <tr>
        <td colspan="7" style="text-align:center;">
          Belum ada data pengguna.
        </td>
      </tr>
    `;
  }

  return users.map((user) => {
    const id = escapeHTML(user.UserID);
    const role = normalizeRole(user.Role);
    const active = isUserActive(user.AccountStatus);

    const opdName = user.OPD_ID
      ? opdMap.get(String(user.OPD_ID)) || "OPD tidak ditemukan"
      : "-";

    /*
     * Operator Aset tidak boleh mengelola
     * akun Super Admin.
     */
    const restricted =
      currentRole === "OPERATOR_ASET" &&
      role === "SUPER_ADMIN";

    return `
      <tr>
        <td>${escapeHTML(user.Username || "-")}</td>

        <td>${escapeHTML(user.FullName || "-")}</td>

        <td>${escapeHTML(user.Email || "-")}</td>

        <td>${escapeHTML(formatRole(role))}</td>

        <td>${escapeHTML(opdName)}</td>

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
              ${restricted ? "disabled" : ""}
            >
              Edit
            </button>

            <button
              type="button"
              class="btn ${active ? "btn-danger" : "btn-success"}"
              data-action="toggle"
              data-id="${id}"
              ${restricted ? "disabled" : ""}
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
 * Menampilkan halaman Manajemen Pengguna.
 */
export function renderUsers(container) {
  if (!container) {
    throw new Error(
      "Elemen halaman pengguna tidak ditemukan."
    );
  }

  /*
   * Pemeriksaan ini mengatur tampilan frontend.
   * Backend tetap wajib memvalidasi sesi dan role.
   */
  if (!isLoggedIn()) {
    container.innerHTML = `
      <div class="card">
        <h2>Login Diperlukan</h2>
        <p>
          Silakan masuk ke aplikasi sebelum
          membuka halaman Manajemen Pengguna.
        </p>
      </div>
    `;

    return function cleanupUsers() {};
  }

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
  let isLoading = false;

  const currentRole = getCurrentRole();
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
          <p>
            Pengelolaan akun pengguna EARSET1.
          </p>
        </div>

        <button
          type="button"
          id="addUserButton"
          class="btn btn-primary"
        >
          + Tambah Pengguna
        </button>
      </div>

      <div
        id="usersNotification"
        aria-live="polite"
      ></div>

      <div class="card">

        <div class="card-header">
          <h3 class="card-title">
            Daftar Pengguna
          </h3>

          <input
            type="search"
            id="usersSearch"
            class="search-input"
            placeholder="Cari nama, username, email, atau OPD..."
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
                <th>OPD</th>
                <th>Status</th>
                <th>Aksi</th>
              </tr>
            </thead>

            <tbody id="usersTableBody">
              <tr>
                <td colspan="7">
                  Memuat data pengguna...
                </td>
              </tr>
            </tbody>

          </table>
        </div>

        <p
          id="usersTotal"
          style="
            margin-top:16px;
            color:var(--text-muted);
            font-size:13px;
          "
        ></p>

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
    if (!active) return;

    notification.innerHTML = `
      <div class="notification notification-${escapeHTML(type)}">
        ${escapeHTML(message)}
      </div>
    `;
  }

  /**
   * Menampilkan daftar pengguna.
   */
  function renderTable() {
    if (!active) return;

    const keyword = searchInput.value
      .trim()
      .toLowerCase();

    const filtered = users.filter((user) => {
      const opdName = user.OPD_ID
        ? opdMap.get(String(user.OPD_ID)) || ""
        : "";

      return [
        user.Username,
        user.FullName,
        user.Email,
        formatRole(user.Role),
        opdName
      ].some((value) =>
        String(value ?? "")
          .toLowerCase()
          .includes(keyword)
      );
    });

    tableBody.innerHTML = renderUserRows(
      filtered,
      opdMap,
      currentRole
    );

    totalElement.textContent =
      `Menampilkan ${filtered.length} dari ${users.length} pengguna.`;
  }

  /**
   * Mengambil data pengguna dan OPD dari backend.
   */
  async function loadUsers() {
    if (!active || isLoading) return;

    isLoading = true;

    tableBody.innerHTML = `
      <tr>
        <td colspan="7" style="text-align:center;">
          Memuat data pengguna...
        </td>
      </tr>
    `;

    try {
      const [userResponse, opdResponse] =
        await Promise.all([
          apiGet("getUsers"),
          apiGet("getOPD")
        ]);

      if (!active) return;

      const userData = userResponse?.data;
      const opdData = opdResponse?.data;

      users = Array.isArray(userData)
        ? userData
        : Array.isArray(userData?.users)
          ? userData.users
          : Array.isArray(userResponse?.users)
            ? userResponse.users
            : [];

      opdList = Array.isArray(opdData)
        ? opdData
        : Array.isArray(opdData?.opds)
          ? opdData.opds
          : Array.isArray(opdResponse?.opds)
            ? opdResponse.opds
            : [];

      opdMap.clear();

      opdList.forEach((opd) => {
        if (opd.OPD_ID) {
          opdMap.set(
            String(opd.OPD_ID),
            String(opd.OPD_NAME || "-")
          );
        }
      });

      renderTable();

    } catch (error) {
      if (!active) return;

      tableBody.innerHTML = `
        <tr>
          <td colspan="7" style="text-align:center;">
            Gagal mengambil data pengguna.
          </td>
        </tr>
      `;

      totalElement.textContent = "";

      showNotification(
        error?.message || "Gagal memuat data pengguna.",
        "error"
      );

    } finally {
      isLoading = false;
    }
  }

  /**
   * Membuat pilihan role.
   *
   * Operator Aset tidak diberi pilihan
   * untuk membuat akun Super Admin.
   */
  function renderRoleOptions(selectedRole) {
    const availableRoles = isSuperAdmin()
      ? USER_ROLES
      : USER_ROLES.filter(
          (role) => role !== "SUPER_ADMIN"
        );

    return availableRoles.map((role) => `
      <option
        value="${role}"
        ${normalizeRole(selectedRole) === role ? "selected" : ""}
      >
        ${formatRole(role)}
      </option>
    `).join("");
  }

  /**
   * Memeriksa status aktif OPD.
   */
  function isOPDActive(status) {
    return (
      status === true ||
      ["TRUE", "AKTIF", "1"].includes(
        String(status ?? "").trim().toUpperCase()
      )
    );
  }

  /**
   * Membuat pilihan OPD aktif.
   */
  function renderOPDOptions(selectedID) {
    const activeOPDs = opdList.filter((opd) =>
      isOPDActive(opd.IS_ACTIVE)
    );

    return `
      <option value="">Pilih OPD</option>

      ${activeOPDs.map((opd) => `
        <option
          value="${escapeHTML(opd.OPD_ID)}"
          ${String(selectedID ?? "") === String(opd.OPD_ID) ? "selected" : ""}
        >
          ${escapeHTML(opd.OPD_NAME || "-")}
        </option>
      `).join("")}
    `;
  }

  /**
   * Membuka formulir tambah atau edit pengguna.
   */
  function openUserForm(user = null) {
    if (!active) return;

    const isEdit = Boolean(user);
    const selectedRole = normalizeRole(
      user?.Role || "OPERATOR_OPD"
    );

    /*
     * Operator Aset tidak boleh mengelola
     * akun Super Admin.
     */
    if (
      currentRole === "OPERATOR_ASET" &&
      selectedRole === "SUPER_ADMIN"
    ) {
      showNotification(
        "Operator Aset tidak dapat mengelola akun Super Admin.",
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
          aria-labelledby="userModalTitle"
        >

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
                type="text"
                class="form-control"
                minlength="3"
                maxlength="50"
                autocomplete="off"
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
                type="text"
                class="form-control"
                minlength="3"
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
                maxlength="254"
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

            <div
              class="form-group"
              id="userOPDGroup"
            >
              <label class="form-label" for="userOPD">
                OPD Penugasan *
              </label>

              <select
                id="userOPD"
                name="OPD_ID"
                class="form-control"
              >
                ${renderOPDOptions(user?.OPD_ID)}
              </select>
            </div>

            <div
              id="userFormError"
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

    const form = modalContainer.querySelector(
      "#userForm"
    );

    const roleInput = modalContainer.querySelector(
      "#userRole"
    );

    const opdInput = modalContainer.querySelector(
      "#userOPD"
    );

    const opdGroup = modalContainer.querySelector(
      "#userOPDGroup"
    );

    const errorBox = modalContainer.querySelector(
      "#userFormError"
    );

    const saveButton = modalContainer.querySelector(
      "#saveUserButton"
    );

    const usernameInput = modalContainer.querySelector(
      "#userUsername"
    );

    /**
     * Mengatur tampilan dan kewajiban OPD.
     */
    function updateOPDVisibility() {
      const needsOPD =
        normalizeRole(roleInput.value) === "OPERATOR_OPD";

      opdGroup.hidden = !needsOPD;
      opdInput.required = needsOPD;

      if (!needsOPD) {
        opdInput.value = "";
      }
    }

    /**
     * Menampilkan kesalahan formulir.
     */
    function showFormError(message) {
      errorBox.textContent = message;
      errorBox.hidden = false;
    }

    /**
     * Membersihkan kesalahan formulir.
     */
    function clearFormError() {
      errorBox.textContent = "";
      errorBox.hidden = true;
    }

    /**
     * Menutup formulir.
     */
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

      if (!active || saveButton.disabled) return;

      clearFormError();

      if (!form.checkValidity()) {
        form.reportValidity();
        return;
      }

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

      /*
       * Validasi username.
       */
      if (
        payload.Username.length < 3 ||
        payload.Username.length > 50
      ) {
        showFormError(
          "Username wajib terdiri dari 3–50 karakter."
        );

        usernameInput.focus();
        return;
      }

      /*
       * Validasi nama lengkap.
       */
      if (
        payload.FullName.length < 3 ||
        payload.FullName.length > 150
      ) {
        showFormError(
          "Nama lengkap wajib terdiri dari 3–150 karakter."
        );

        modalContainer.querySelector(
          "#userFullName"
        ).focus();

        return;
      }

      /*
       * Validasi role.
       */
      if (!USER_ROLES.includes(payload.Role)) {
        showFormError(
          "Role pengguna tidak valid."
        );
        return;
      }

      /*
       * Operator Aset tidak boleh membuat
       * atau mengubah akun menjadi Super Admin.
       */
      if (
        currentRole === "OPERATOR_ASET" &&
        payload.Role === "SUPER_ADMIN"
      ) {
        showFormError(
          "Operator Aset tidak dapat membuat atau mengubah akun menjadi Super Admin."
        );
        return;
      }

      /*
       * Operator OPD wajib memiliki penugasan OPD.
       */
      if (
        payload.Role === "OPERATOR_OPD" &&
        !payload.OPD_ID
      ) {
        showFormError(
          "Operator OPD wajib memiliki penugasan OPD."
        );

        opdInput.focus();
        return;
      }

      /*
       * Pastikan OPD yang dipilih benar-benar aktif
       * dan tersedia dalam daftar OPD yang dimuat.
       */
      if (payload.Role === "OPERATOR_OPD") {
        const selectedOPD = opdList.find(
          (opd) =>
            String(opd.OPD_ID) === String(payload.OPD_ID)
        );

        if (
          !selectedOPD ||
          !isOPDActive(selectedOPD.IS_ACTIVE)
        ) {
          showFormError(
            "Pilih OPD yang masih aktif."
          );

          opdInput.focus();
          return;
        }
      } else {
        /*
         * Role selain Operator OPD tidak memiliki
         * penugasan OPD.
         */
        payload.OPD_ID = null;
      }

      saveButton.disabled = true;
      saveButton.textContent = "Menyimpan...";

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
        if (!active) return;

        showFormError(
          error?.message || "Data pengguna gagal disimpan."
        );

      } finally {
        if (active && saveButton.isConnected) {
          saveButton.disabled = false;

          saveButton.textContent = isEdit
            ? "Simpan Perubahan"
            : "Simpan Pengguna";
        }
      }
    });

    usernameInput.focus();
  }

  /**
   * Menangani tombol edit dan perubahan status akun.
   */
  async function handleTableClick(event) {
    const button = event.target.closest(
      "button[data-action]"
    );

    if (!button || !tableBody.contains(button)) {
      return;
    }

    if (button.disabled) return;

    const user = users.find(
      (item) =>
        String(item.UserID) === String(button.dataset.id)
    );

    if (!user) {
      showNotification(
        "Data pengguna tidak ditemukan. Silakan muat ulang daftar.",
        "error"
      );
      return;
    }

    /*
     * Perlindungan tambahan pada sisi tampilan.
     */
    if (
      currentRole === "OPERATOR_ASET" &&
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

    if (button.dataset.action !== "toggle") {
      return;
    }

    const nextStatus = !isUserActive(
      user.AccountStatus
    );

    const confirmation = window.confirm(
      `${nextStatus ? "Aktifkan" : "Nonaktifkan"} akun ${user.Username}?`
    );

    if (!confirmation) return;

    button.disabled = true;
    button.textContent = "Memproses...";

    try {
      await apiPost("updateUserStatus", {
        UserID: user.UserID,
        AccountStatus: nextStatus
          ? "ACTIVE"
          : "INACTIVE"
      });

      if (!active) return;

      showNotification(
        nextStatus
          ? "Akun berhasil diaktifkan."
          : "Akun berhasil dinonaktifkan."
      );

      await loadUsers();

    } catch (error) {
      if (!active) return;

      showNotification(
        error?.message || "Status akun gagal diperbarui.",
        "error"
      );

      button.disabled = false;
      button.textContent = nextStatus
        ? "Nonaktifkan"
        : "Aktifkan";
    }
  }

  /**
   * Menangani pencarian pengguna.
   */
  function handleSearch() {
    renderTable();
  }

  /**
   * Menangani tombol tambah pengguna.
   */
  function handleAddClick() {
    openUserForm();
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
   * Memuat data awal.
   */
  loadUsers();

  /**
   * Membersihkan event ketika pengguna
   * berpindah halaman.
   */
  return function cleanupUsers() {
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
  };
}
