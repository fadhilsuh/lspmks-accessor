import type { UserRole, UserStatus } from "@/shared/api/generated/model";

export const roleLabels: Record<UserRole, string> = {
  owner: "Owner",
  admin: "Admin",
  member: "Anggota",
};

export const userStatusLabels: Record<UserStatus, string> = {
  active: "Aktif",
  suspended: "Dinonaktifkan",
};
