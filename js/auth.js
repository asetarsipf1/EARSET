
/* =====================================
   EARSET1 - AUTHENTICATION SERVICE
   Pengelolaan login dan hak akses
===================================== */

/**
 * Menyimpan informasi pengguna
 * yang sedang login.
 */
let currentUser = null;

/**
 * Menyimpan informasi pengguna
 * ke dalam aplikasi.
 */
export function setCurrentUser(user) {
  currentUser = user;
}

/**
 * Mengambil informasi pengguna
 * yang sedang login.
 */
export function getCurrentUser() {
  return currentUser;
}

/**
 * Memeriksa apakah pengguna
 * sudah memiliki sesi login.
 */
export function isLoggedIn() {
  return currentUser !== null;
}

/**
 * Menghapus informasi sesi pengguna
 * dari aplikasi.
 */
export function logout() {
  currentUser = null;
}

/**
 * Memeriksa role pengguna.
 */
export function hasRole(allowedRoles = []) {
  if (!currentUser) {
    return false;
  }

  return allowedRoles.includes(currentUser.role);
}

/**
 * Daftar role EARSET1.
 */
export const USER_ROLES = {
  SUPER_ADMIN: "SUPER_ADMIN",
  OPERATOR_ASET: "OPERATOR_ASET",
  OPERATOR_OPD: "OPERATOR_OPD",
  GUEST: "GUEST"
};
