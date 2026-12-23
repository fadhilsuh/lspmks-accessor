import type { LeadOut, LeadStatus } from "@/shared/api/generated/model";
import { leadStatuses } from "./types";

export type Column = { status: LeadStatus; leads: LeadOut[] };

/** Every stage in pipeline order, including empty ones, filtered by name or company. */
export function groupByStatus(leads: LeadOut[], search: string): Column[] {
  const needle = search.trim().toLowerCase();
  const found = leads.filter((lead) =>
    `${lead.candidate.name} ${lead.candidate.company}`.toLowerCase().includes(needle),
  );
  return leadStatuses.map((status) => ({
    status,
    leads: found.filter((lead) => lead.status === status),
  }));
}
