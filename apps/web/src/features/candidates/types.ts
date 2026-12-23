import {
  Certification,
  type LeadPotential,
  type ScreeningStatus,
} from "@/shared/api/generated/model";

export const certifications = Object.values(Certification);

// Stored in English (the scoring rules compare them); shown in Indonesian.
export const industryLabels: Record<string, string> = {
  Banking: "Perbankan",
  Insurance: "Asuransi",
  Manufacturing: "Manufaktur",
  Government: "Pemerintahan",
  Energy: "Energi",
  Fintech: "Fintech",
};
export const industries = Object.keys(industryLabels);

export function industryLabel(industry: string): string {
  return industryLabels[industry] ?? industry;
}

export const screeningLabels: Record<ScreeningStatus, string> = {
  pending: "Menunggu",
  eligible: "Layak",
  not_eligible: "Belum layak",
};
export const screeningVariants = {
  pending: "warning",
  eligible: "success",
  not_eligible: "destructive",
} as const;

export const potentialLabels: Record<LeadPotential, string> = {
  low: "Rendah",
  medium: "Sedang",
  high: "Tinggi",
};
export const potentialVariants = { low: "outline", medium: "warning", high: "success" } as const;
