
/* =====================================
   EARSET1 - AUTHENTICATION SERVICE
   Pengelolaan login dan hak akses
===================================== */

import { apiPost } from "./api.js";

/**
 * Daftar role EARSET1.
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
 * yang disimpan. Kata sandi tidak disimpan.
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
    Role: role,
    role: role,
    OPD_ID: user.OPD_ID ?? user.opdId ?? null,
    AccountStatus:
      user.AccountStatus ?? user.accountStatus ?? ""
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
 *
 * Mengembalikan true jika pengguna tersedia
 * dan false jika belum login.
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
 * Proses login pengguna.
 *
 * Backend Apps Script nantinya harus:
 * 1. Memeriksa email dan kata sandi.
 * 2. Memverifikasi status akun.
 * 3. Memeriksa role pengguna.
 * 4. Membuat sesi login.
 * 5. Mengembalikan profil pengguna.
 *
 * Format respons yang diharapkan:
 * {
 *   success: true,
 *   data: {
 *     user: {
 *       UserID: "...",
 *       Username: "...",
 *       FullName: "...",
 *       Email: "...",
 *       Role: "...",
 *       OPD_ID: "...",
 *       AccountStatus: "ACTIVE"
 *     }
 *   }
 * }
 */
export async function login(email, password) {
  const cleanEmail = String(email ?? "").trim();

  if (!cleanEmail || !password) {
    throw new Error(
      "Email dan kata sandi wajib diisi."
    );
  }

  /*
   * Menghapus sesi frontend sebelumnya
   * sebelum mencoba login baru.
   */
  logout();

  const response = await apiPost("login", {
    email: cleanEmail,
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
    accountStatus &&
    ["INACTIVE", "NONAKTIF", "FALSE", "0"].includes(
      accountStatus
    )
  ) {
    throw new Error(
      "Akun Anda tidak aktif. Silakan hubungi administrator."
    );
  }

  setCurrentUser(user);

  return currentUser;
}

/**
 * Logout dari aplikasi.
 *
 * Saat ini menghapus sesi pada frontend.
 * Pengakhiran sesi pada backend akan
 * disambungkan setelah Apps Script tersedia.
 */
export function logout() {
  currentUser = null;
}
