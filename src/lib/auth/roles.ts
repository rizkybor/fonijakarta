export const ROLES = ["superadmin", "admin", "humas", "bendahara", "cabang", "klub"] as const;
export type Role = (typeof ROLES)[number];

export const ROLE_LABELS: Record<Role, string> = {
  superadmin: "Superadmin (Pengurus Provinsi)",
  admin: "Admin (Pengurus Provinsi)",
  humas: "Humas (Pengurus Provinsi)",
  bendahara: "Bendahara (Pengurus Provinsi)",
  cabang: "Pengurus Cabang (wilayah)",
  klub: "Pengurus Klub",
};

/** Peran yang boleh dibuat dari halaman Akun. Superadmin hanya lewat skrip create-admin.mjs. */
export const ASSIGNABLE_ROLES = ["admin", "humas", "bendahara", "cabang", "klub"] as const;

/** Peran Pengurus Provinsi. */
export const PROV_ROLES: Role[] = ["superadmin", "admin"];
/** Peran yang boleh mengelola data wilayah (klub, atlet, SDM, peta). */
export const REGION_ROLES: Role[] = ["superadmin", "admin", "cabang"];
/** Peran yang meninjau pengajuan akun klub. */
export const REVIEWER_ROLES: Role[] = ["superadmin", "admin", "cabang"];
