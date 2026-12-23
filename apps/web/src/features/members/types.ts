import type { UserRole, UserStatus } from "@/shared/api/generated/model";

export const roleLabels: Record<UserRole, string> = {
  owner: "Owner",
  admin: "Admin",
  certification: "Tim Sertifikasi",
  marketing: "Marketing",
};

export const userStatusLabels: Record<UserStatus, string> = {
  active: "Aktif",
  suspended: "Dinonaktifkan",
};
