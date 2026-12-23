import type { AssessorOut } from "@/shared/api/generated/model";

export function filterAssessors(
  assessors: AssessorOut[],
  search: string,
  availability: string,
): AssessorOut[] {
  const needle = search.trim().toLowerCase();
  return assessors.filter(
    (a) =>
      (!availability || a.availability === availability) &&
      `${a.name} ${a.specialization} ${a.location} ${a.certifications}`
        .toLowerCase()
        .includes(needle),
  );
}

export function loadPercent(assessor: AssessorOut): number {
  return Math.round((assessor.current_candidates / assessor.max_candidates) * 100);
}
