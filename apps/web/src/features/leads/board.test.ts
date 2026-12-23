import { describe, expect, it } from "vitest";
import type { LeadOut } from "@/shared/api/generated/model";
import { groupByStatus } from "./board";

const lead = { status: "contacted", candidate: { name: "Andi", company: "Bank" } } as LeadOut;

describe("groupByStatus", () => {
  it("keeps every stage and applies the search", () => {
    const columns = groupByStatus([lead], "bank");
    expect(columns).toHaveLength(7);
    expect(columns.find((c) => c.status === "contacted")?.leads).toEqual([lead]);
    expect(groupByStatus([lead], "zzz").every((c) => c.leads.length === 0)).toBe(true);
  });
});
