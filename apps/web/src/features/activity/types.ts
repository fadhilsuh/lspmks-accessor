import type { ActivityAction, ActivitySource, ActivityStatus } from "@/shared/api/generated/model";

export const activityLabels: Record<ActivityAction, string> = {
  cv_screened: "CV disaring",
  eligible: "Dinyatakan layak",
  not_eligible: "Dinyatakan belum layak",
  assessor_matched: "Asesor direkomendasikan",
  no_assessor_capacity: "Tidak ada asesor dengan kapasitas",
  assessor_assigned: "Asesor ditugaskan",
  assessor_created: "Asesor ditambahkan",
  assessor_updated: "Data asesor diperbarui",
  assessors_imported: "Database asesor diimpor",
  cv_uploaded: "CV diunggah",
  cv_deleted: "CV dihapus",
  cv_compared: "CV dibandingkan",
  lead_generated: "Lead dibuat",
  lead_updated: "Lead diperbarui",
  sent_to_marketing: "Diteruskan ke marketing",
  message_proposed: "Pesan diusulkan",
  message_approved: "Pesan disetujui",
  message_failed: "Pengiriman gagal",
  whatsapp_sent: "WhatsApp terkirim",
  email_sent: "Email terkirim",
  campaign_proposed: "Pesan kampanye diusulkan",
  reply_received: "Balasan kandidat diterima (demo)",
};

export const activitySourceLabels: Record<ActivitySource, string> = {
  ai: "Mesin AI",
  user: "Pengguna",
  marketing: "Marketing",
  system: "Sistem",
};

export const activityStatusLabels: Record<ActivityStatus, string> = {
  completed: "Selesai",
  proposed: "Diusulkan",
  approved: "Disetujui",
  delivered: "Terkirim",
  failed: "Gagal",
};
export const activityStatusVariants = {
  completed: "outline",
  proposed: "warning",
  approved: "secondary",
  delivered: "success",
  failed: "destructive",
} as const;
