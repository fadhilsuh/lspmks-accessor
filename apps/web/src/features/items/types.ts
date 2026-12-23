import type { ItemStatus } from "@/shared/api/generated/model";

export const itemStatusLabels: Record<ItemStatus, string> = {
  todo: "Belum mulai",
  doing: "Dikerjakan",
  done: "Selesai",
};
