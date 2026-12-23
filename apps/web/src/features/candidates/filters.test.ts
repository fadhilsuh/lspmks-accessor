import { describe, expect, it } from "vitest";
import type { CandidateOut } from "@/shared/api/generated/model";
import { filterCandidates } from "./filters";

const andi = {
  name: "Andi Pratama",
  company: "Bank Nusantara",
  position: "Risk Manager",
  industry: "Banking",
  certification_selected: "CRMP",
  screening_status: "eligible",
} as CandidateOut;
const none = { search: "", industry: "", certification: "", status: "" };

describe("filterCandidates", () => {
  it("searches name, company and position without case", () => {
    expect(filterCandidates([andi], { ...none, search: " nusantara " })).toEqual([andi]);
    expect(filterCandidates([andi], { ...none, search: "auditor" })).toEqual([]);
  });

  it("combines the dropdown filters", () => {
    const filters = { ...none, industry: "Banking", status: "eligible" };
    expect(filterCandidates([andi], filters)).toEqual([andi]);
    expect(filterCandidates([andi], { ...filters, certification: "CRMA" })).toEqual([]);
  });
});
