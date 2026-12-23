import { describe, expect, it } from "vitest";
import { editDraft } from "./draft";

describe("editDraft", () => {
  it("gives every edit its own request id in the API's format", () => {
    const first = editDraft("Halo");
    expect(first.requestId).toMatch(/^[a-zA-Z0-9_-]{8,100}$/);
    expect(editDraft("Halo").requestId).not.toBe(first.requestId);
  });
});
