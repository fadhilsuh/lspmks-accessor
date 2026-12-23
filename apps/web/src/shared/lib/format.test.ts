import { describe, expect, it } from "vitest";
import { formatDate, formatDateTime, initials } from "./format";

describe("formatDate", () => {
  it("formats ISO dates as local dates without shifting the day", () => {
    expect(formatDate("2026-01-01")).toBe("01 Jan 2026");
    expect(formatDate("2026-10-09")).toBe("09 Okt 2026");
  });
});

describe("formatDateTime", () => {
  it("formats an ISO timestamp in local time", () => {
    const local = new Date(2026, 9, 9, 14, 30).toISOString();
    expect(formatDateTime(local)).toBe("09 Okt 2026, 14.30");
  });
});

describe("initials", () => {
  it("takes the first letter of the first two words", () => {
    expect(initials("maya member putri")).toBe("MM");
    expect(initials("Adi")).toBe("A");
    expect(initials("  ")).toBe("?");
  });
});
