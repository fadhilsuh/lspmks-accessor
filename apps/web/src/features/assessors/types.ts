import { AssessorAvailability, type AssessorOut } from "@/shared/api/generated/model";

export const availabilities = Object.values(AssessorAvailability);

export const availabilityLabels: Record<AssessorAvailability, string> = {
  available: "Tersedia",
  limited: "Terbatas",
  unavailable: "Tidak tersedia",
};
export const availabilityVariants = {
  available: "success",
  limited: "warning",
  unavailable: "destructive",
} as const;

export const assessorFieldLabels: Record<string, string> = {
  name: "Nama",
  email: "Email",
  phone: "Telepon",
  specialization: "Spesialisasi",
  industry_expertise: "Keahlian industri",
  certifications: "Sertifikasi",
  years_experience: "Lama pengalaman (tahun)",
  location: "Lokasi",
  availability: "Ketersediaan",
  max_candidates: "Kapasitas maksimum",
  active: "Aktif",
};

export type { AssessorOut };
