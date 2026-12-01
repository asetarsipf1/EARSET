
/* =====================================
   EARSET1 - ROUTER
   Pengaturan navigasi halaman aplikasi
===================================== */

/**
 * Daftar halaman aplikasi.
 */
export const routes = {
  dashboard: {
    title: "Dashboard",
    path: "#/dashboard"
  },

  opd: {
    title: "Manajemen OPD",
    path: "#/opd"
  },

  users: {
    title: "Manajemen Pengguna",
    path: "#/users"
  },

  documents: {
    title: "Manajemen Dokumen",
    path: "#/documents"
  },

  attachments: {
    title: "Manajemen Berkas",
    path: "#/attachments"
  },

  downloadRequests: {
    title: "Permintaan Unduhan",
    path: "#/download-requests"
  },

  auditLogs: {
    title: "Log Aktivitas",
    path: "#/audit-logs"
  },

  settings: {
    title: "Pengaturan",
    path: "#/settings"
  }
};

/**
 * Mendapatkan halaman yang sedang aktif.
 */
export function getCurrentRoute() {
  const currentPath = window.location.hash || "#/dashboard";

  return Object.entries(routes).find(
    ([, route]) => route.path === currentPath
  )?.[0] || "dashboard";
}

/**
 * Berpindah ke halaman tertentu.
 */
export function navigateTo(routeName) {
  const route = routes[routeName];

  if (!route) {
    console.warn("Halaman tidak ditemukan:", routeName);
    return;
  }

  window.location.hash = route.path;
}

/**
 * Menjalankan router.
 */
export function initRouter(onRouteChange) {
  function handleRouteChange() {
    const routeName = getCurrentRoute();
    const route = routes[routeName];

    if (typeof onRouteChange === "function") {
      onRouteChange(routeName, route);
    }
  }

  window.addEventListener("hashchange", handleRouteChange);

  handleRouteChange();

  return function cleanupRouter() {
    window.removeEventListener("hashchange", handleRouteChange);
  };
}
