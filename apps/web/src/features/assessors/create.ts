import type { AssessorAvailability, AssessorIn } from "@/shared/api/generated/model";
import { cvFileError } from "@/shared/lib/cv-file";

const TEXT_FIELDS = [
  "name",
  "email",
  "phone",
  "specialization",
  "industry_expertise",
  "certifications",
  "location",
] as const;

const PHONE = /^\+?[0-9 ()-]{8,25}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Build the create payload from the Tambah asesor form. */
export function assessorCreatePayload(form: FormData): AssessorIn {
  const text = (name: string) => String(form.get(name) ?? "").trim();
  return {
    name: text("name"),
    email: text("email"),
    phone: text("phone"),
    specialization: text("specialization"),
    industry_expertise: text("industry_expertise"),
    certifications: text("certifications"),
    location: text("location"),
    years_experience: Number(form.get("years_experience")),
    max_candidates: Number(form.get("max_candidates")),
    availability: text("availability") as AssessorAvailability,
    active: form.get("active") === "on",
  };
}

/** Indonesian client-side error for a create payload, or null when it looks complete. */
export function assessorCreateError(payload: AssessorIn, cv?: File): string | null {
  for (const field of TEXT_FIELDS) {
    if (payload[field].length < 2) return "Lengkapi semua isian wajib.";
  }
  if (!EMAIL.test(payload.email)) return "Email tidak valid.";
  if (!PHONE.test(payload.phone)) return "Nomor telepon tidak valid.";
  if (
    !Number.isInteger(payload.years_experience) ||
    payload.years_experience < 0 ||
    payload.years_experience > 60
  ) {
    return "Lama pengalaman harus antara 0 dan 60 tahun.";
  }
  if (
    !Number.isInteger(payload.max_candidates) ||
    payload.max_candidates < 1 ||
    payload.max_candidates > 1000
  ) {
    return "Kapasitas maksimum harus antara 1 dan 1000.";
  }
  if (cv) return cvFileError(cv);
  return null;
}
