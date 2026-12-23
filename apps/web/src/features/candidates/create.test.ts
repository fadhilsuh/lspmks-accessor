import { describe, expect, it } from "vitest";
import { CREATE_TABS, DEFAULT_CREATE_TAB, extractionToast } from "@/shared/lib/from-cv";

describe("Tambah kandidat dialog", () => {
  it("defaults to the Upload CV tab and keeps Isi manual", () => {
    expect(DEFAULT_CREATE_TAB).toBe("upload");
    expect(CREATE_TABS[0]?.label).toBe("Upload CV");
    expect(CREATE_TABS[1]?.label).toBe("Isi manual");
  });

  it("reports screening and the extraction engine after a CV create", () => {
    expect(extractionToast("candidate", "Mesin deterministik")).toBe(
      "Kandidat dibuat, disaring, dan dicocokkan. Profil diekstrak dengan Mesin deterministik.",
    );
  });
});
