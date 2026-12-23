import { describe, expect, it } from "vitest";
import { GUIDE_SECTIONS, guideFor } from "./content";

describe("guideFor", () => {
  const ids = (role: Parameters<typeof guideFor>[0]) => guideFor(role).map((section) => section.id);

  it("shows each role only the tasks it can do", () => {
    expect(ids("owner")).toEqual(GUIDE_SECTIONS.map((section) => section.id));
    expect(ids("certification")).toContain("kandidat");
    expect(ids("certification")).not.toContain("anggota");
    expect(ids("marketing")).toEqual(["akun", "dasbor", "aktivitas"]);
  });

  it("has a unique anchor per section", () => {
    const all = GUIDE_SECTIONS.map((section) => section.id);
    expect(new Set(all).size).toBe(all.length);
  });
});
