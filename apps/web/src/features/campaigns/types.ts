import type { CampaignStatus } from "@/shared/api/generated/model";

export const campaignStatusLabels: Record<CampaignStatus, string> = {
  proposed: "Menunggu persetujuan",
  completed: "Terkirim",
  failed: "Gagal",
};

export const campaignStatusVariants = {
  proposed: "warning",
  completed: "success",
  failed: "destructive",
} as const;
