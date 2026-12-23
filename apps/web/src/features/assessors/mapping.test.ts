import { describe, expect, it } from "vitest";
import { guessMapping } from "./mapping";

describe("guessMapping", () => {
  it("matches headings regardless of case and spaces, leaving the rest empty", () => {
    expect(guessMapping(["name", "max_candidates"], ["Name", "Max Candidates", "X"])).toEqual({
      name: "Name",
      max_candidates: "Max Candidates",
    });
    expect(guessMapping(["email"], ["Surel"])).toEqual({ email: "" });
  });
});
