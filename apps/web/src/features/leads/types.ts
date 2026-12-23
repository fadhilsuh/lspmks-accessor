import { Channel, LeadStatus } from "@/shared/api/generated/model";

export const leadStatuses = Object.values(LeadStatus);
export const channels = Object.values(Channel);

export const leadStatusLabels: Record<LeadStatus, string> = {
  new: "Baru",
  ai_qualified: "Lolos AI",
  sent_to_marketing: "Diteruskan ke marketing",
  contacted: "Sudah dihubungi",
  interested: "Berminat",
  converted: "Terkonversi",
  not_interested: "Tidak berminat",
};

export const channelLabels: Record<Channel, string> = { whatsapp: "WhatsApp", email: "Email" };
