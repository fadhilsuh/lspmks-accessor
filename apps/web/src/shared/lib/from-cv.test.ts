import { describe, expect, it } from "vitest";
import { CREATE_TABS, DEFAULT_CREATE_TAB, extractionToast } from "./from-cv";

describe("create-from-CV tabs", () => {
  it("opens on Upload CV and keeps Isi manual beside it", () => {
    expect(DEFAULT_CREATE_TAB).toBe("upload");
    expect(CREATE_TABS.map((tab) => tab.id)).toEqual(["upload", "manual"]);
    expect(CREATE_TABS.map((tab) => tab.label)).toEqual(["Upload CV", "Isi manual"]);
  });

  it("names the extraction engine in Indonesian feedback", () => {
    expect(extractionToast("candidate", "Mesin deterministik")).toMatch(/disaring/);
    expect(extractionToast("candidate", "Dibantu OpenAI")).toContain("Dibantu OpenAI");
    expect(extractionToast("assessor", "Cadangan deterministik")).toContain(
      "Cadangan deterministik",
    );
  });
});
