import { describe, expect, it } from "vitest";
import { isPublicPage } from "./routes";

describe("isPublicPage", () => {
  it("matches public pages and their sub-paths only", () => {
    expect(isPublicPage("/login")).toBe(true);
    expect(isPublicPage("/invite/anything")).toBe(true);
    expect(isPublicPage("/loginx")).toBe(false);
    expect(isPublicPage("/")).toBe(false);
    expect(isPublicPage("/items")).toBe(false);
  });
});
