import { describe, expect, it } from "vitest";
import { cvFileError, formatBytes } from "./cv-file";

describe("cvFileError", () => {
  it("accepts PDF, DOCX and TXT within the size limit", () => {
    expect(cvFileError(new File(["cv text here........"], "cv.pdf"))).toBeNull();
    expect(cvFileError(new File(["cv text here........"], "cv.docx"))).toBeNull();
    expect(cvFileError(new File(["cv text here........"], "cv.txt"))).toBeNull();
  });

  it("rejects other types, empty files and files over 5 MB", () => {
    expect(cvFileError(new File(["cv"], "cv.exe"))).toMatch(/PDF/);
    expect(cvFileError(new File([], "cv.txt"))).toMatch(/kosong/);
    expect(cvFileError(new File([new Uint8Array(5 * 1024 * 1024 + 1)], "cv.txt"))).toMatch(/5 MB/);
  });
});

describe("formatBytes", () => {
  it("uses KB and MB for larger files", () => {
    expect(formatBytes(512)).toBe("512 B");
    expect(formatBytes(2048)).toBe("2.0 KB");
  });
});
