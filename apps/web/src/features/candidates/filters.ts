import type { CandidateOut } from "@/shared/api/generated/model";

export type CandidateFilters = {
  search: string;
  industry: string;
  certification: string;
  status: string;
};

export function filterCandidates(
  candidates: CandidateOut[],
  { search, industry, certification, status }: CandidateFilters,
): CandidateOut[] {
  const needle = search.trim().toLowerCase();
  return candidates.filter(
    (candidate) =>
      (!industry || candidate.industry === industry) &&
      (!certification || candidate.certification_selected === certification) &&
      (!status || candidate.screening_status === status) &&
      `${candidate.name} ${candidate.company} ${candidate.position}`.toLowerCase().includes(needle),
  );
}
