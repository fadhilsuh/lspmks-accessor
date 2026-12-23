import { describe, expect, it } from "vitest";
import type { AssessorOut } from "@/shared/api/generated/model";
import { filterAssessors, loadPercent } from "./filters";

const budi = {
  name: "Dr. Budi Santoso",
  specialization: "Enterprise Risk Management",
  location: "Jakarta",
  certifications: "CRMP, CRMA",
  availability: "available",
  current_candidates: 5,
  max_candidates: 10,
} as AssessorOut;

describe("assessor helpers", () => {
  it("filters by text and availability", () => {
    expect(filterAssessors([budi], "crma", "")).toEqual([budi]);
    expect(filterAssessors([budi], "", "limited")).toEqual([]);
  });

  it("reports load as a percentage", () => {
    expect(loadPercent(budi)).toBe(50);
  });
});
