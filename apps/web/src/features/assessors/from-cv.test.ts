import { describe, expect, it } from "vitest";
import { CREATE_TABS, DEFAULT_CREATE_TAB, extractionToast } from "@/shared/lib/from-cv";

describe("Tambah asesor dialog", () => {
  it("defaults to the Upload CV tab and keeps Isi manual", () => {
    expect(DEFAULT_CREATE_TAB).toBe("upload");
    expect(CREATE_TABS.map((tab) => tab.label)).toEqual(["Upload CV", "Isi manual"]);
  });

  it("reports the extraction engine after a CV create", () => {
    expect(extractionToast("assessor", "Dibantu OpenAI")).toBe(
      "Asesor dibuat dari CV. Profil diekstrak dengan Dibantu OpenAI.",
    );
  });
});
