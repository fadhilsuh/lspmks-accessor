/** Labels for the audit actions apps/api records (`audit(db, "<action>", ...)`). */
export const auditActionLabels: Record<string, string> = {
  "auth.login": "Masuk",
  "auth.logout": "Keluar",
  "auth.signup": "Mendaftarkan perusahaan",
  "auth.password_changed": "Mengganti kata sandi",
  "auth.password_reset": "Mengatur ulang kata sandi",
  "auth.password_reset_requested": "Meminta reset kata sandi",
  "invite.created": "Mengundang anggota",
  "invite.accepted": "Menerima undangan",
  "invite.email_failed": "Email undangan gagal",
  "item.created": "Membuat item",
  "item.updated": "Mengubah item",
  "item.deleted": "Menghapus item",
  "member.role_changed": "Mengubah peran anggota",
  "member.status_changed": "Mengubah status anggota",
  "prompt.updated": "Mengubah instruksi AI",
  "prompt.reset": "Mengembalikan instruksi AI bawaan",
};
