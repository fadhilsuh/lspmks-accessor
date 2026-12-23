import { describe, expect, it } from "vitest";
import { activeItem, NAV_ITEMS, navFor } from "./nav";

describe("activeItem", () => {
  // Checks every entry, whatever they are, so the test survives replacing the example domain.
  it("matches each nav href and its sub-pages, not a shared prefix", () => {
    for (const item of NAV_ITEMS) {
      expect(activeItem(item.href)).toBe(item);
      expect(activeItem(`${item.href}/123`)).toBe(item);
      expect(activeItem(`${item.href}x`)).toBeUndefined();
    }
    expect(activeItem("/")).toBeUndefined();
  });
});

describe("navFor", () => {
  it("shows each team only its own side", () => {
    const hrefs = (role: "certification" | "marketing") => navFor(role).map((item) => item.href);
    expect(hrefs("certification")).toContain("/matching");
    expect(hrefs("certification")).not.toContain("/leads");
    expect(hrefs("marketing")).toContain("/inbox");
    expect(hrefs("marketing")).not.toContain("/candidates");
  });
});
