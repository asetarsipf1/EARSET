
/* =====================================
   EARSET - AUTHENTICATION SERVICE
   Pengelolaan login dan hak akses
===================================== */

import { apiPost } from "./api.js";

/**
 * Daftar role EARSET.
 */
export const USER_ROLES = {
  SUPER_ADMIN: "SUPER_ADMIN",
  OPERATOR_ASET: "OPERATOR_ASET",
  OPERATOR_OPD: "OPERATOR_OPD",
  GUEST: "GUEST"
};

/**
 * Penyimpanan informasi pengguna
 * selama aplikasi berjalan.
 */
let currentUser = null;

/**
 * Menormalkan format role.
 */
function normalizeRole(role) {
  return String(role ?? "")
    .trim()
    .toUpperCase()
    .replace(/[\s-]+/g, "_");
}

/**
 * Mengubah nilai menjadi boolean.
 */
function normalizeBoolean(value) {
  if (value === true || value === 1) {
    return true;
  }

  return [
    "TRUE",
    "1",
    "YES",
    "YA"
  ].includes(
    String(value ?? "").trim().toUpperCase()
  );
}

/**
 * Memeriksa apakah role terdaftar.
 */
function isValidRole(role) {
  return Object.values(USER_ROLES).includes(
    normalizeRole(role)
  );
}

/**
 * Menyimpan informasi pengguna yang login.
 *
 * Hanya data profil yang diperlukan aplikasi
 * yang disimpan.
 *
 * Password dan PasswordHash tidak disimpan.
 */
export function setCurrentUser(user) {
  if (!user || typeof user !== "object") {
    throw new Error(
      "Informasi pengguna tidak valid."
    );
  }

  const role = normalizeRole(
    user.Role ?? user.role
  );

  if (!isValidRole(role)) {
    throw new Error(
      "Role pengguna tidak valid."
    );
  }

  currentUser = {
    UserID: user.UserID ?? user.userId ?? "",
    Username: user.Username ?? user.username ?? "",
    FullName: user.FullName ?? user.fullName ?? "",
    Email: user.Email ?? user.email ?? "",
    EmailVerified: normalizeBoolean(
      user.EmailVerified ?? user.emailVerified
    ),
    Role: role,
    role: role,
    OPD_ID: user.OPD_ID ?? user.opdId ?? null,

    AccountStatus:
      user.AccountStatus ?? user.accountStatus ?? "",

    MustChangePassword: normalizeBoolean(
      user.MustChangePassword ??
      user.mustChangePassword
    )
  };
}

/**
 * Mengambil informasi pengguna yang login.
 */
export function getCurrentUser() {
  return currentUser;
}

/**
 * Mengambil role pengguna yang login.
 */
export function getUserRole() {
  return currentUser?.Role ?? null;
}

/**
 * Memeriksa apakah pengguna sudah login.
 */
export function isLoggedIn() {
  return currentUser !== null;
}

/**
 * Memeriksa keberadaan sesi login.
 */
export function requireAuth() {
  return isLoggedIn();
}

/**
 * Memeriksa hak akses berdasarkan role.
 */
export function hasRole(allowedRoles = []) {
  if (!isLoggedIn() || !Array.isArray(allowedRoles)) {
    return false;
  }

  const currentRole = normalizeRole(
    currentUser.Role
  );

  const normalizedRoles = allowedRoles.map(
    normalizeRole
  );

  return normalizedRoles.includes(currentRole);
}

/**
 * Proses login menggunakan Username dan Password.
 *
 * Backend Apps Script bertugas:
 * 1. Memeriksa Username.
 * 2. Memverifikasi Password.
 * 3. Memeriksa status akun.
 * 4. Memeriksa role pengguna.
 * 5. Membuat sesi login.
 * 6. Memeriksa kewajiban mengganti Password.
 * 7. Mengembalikan profil pengguna.
 */
export async function login(username, password) {
  const cleanUsername = String(
    username ?? ""
  ).trim();

  if (!cleanUsername || !password) {
    throw new Error(
      "Username dan Password wajib diisi."
    );
  }

  /*
   * Menghapus sesi frontend sebelumnya
   * sebelum mencoba login baru.
   */
  logout();

  /*
   * Mengirim Username dan Password
   * kepada backend Apps Script.
   */
  const response = await apiPost("login", {
    username: cleanUsername,
    password: password
  });

  const user = response?.data?.user;

  if (!user || typeof user !== "object") {
    throw new Error(
      "Backend tidak mengembalikan informasi pengguna yang valid."
    );
  }

  const role = normalizeRole(
    user.Role ?? user.role
  );

  if (!isValidRole(role)) {
    throw new Error(
      "Role pengguna tidak dikenali."
    );
  }

  const accountStatus = String(
    user.AccountStatus ?? user.accountStatus ?? ""
  ).trim().toUpperCase();

  if (
    accountStatus !== "ACTIVE" &&
    accountStatus !== "AKTIF"
  ) {
    throw new Error(
      "Akun Anda tidak aktif. Silakan hubungi administrator."
    );
  }

  /*
   * Menyimpan profil pengguna.
   */
  setCurrentUser(user);

  return currentUser;
}

/**
 * Logout dari aplikasi.
 *
 * Saat ini menghapus sesi pada frontend.
 * Pengakhiran sesi pada backend akan
 * disambungkan setelah backend tersedia.
 */
export function logout() {
  currentUser = null;
}
