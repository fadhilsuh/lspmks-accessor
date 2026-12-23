import { describe, expect, it } from "vitest";
import { assessorCreateError, assessorCreatePayload } from "./create";

function form(values: Record<string, string>, active = true): FormData {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  if (active) data.set("active", "on");
  return data;
}

const valid = {
  name: "Dr. Surya Wijaya",
  email: "surya@example.com",
  phone: "628123456789",
  specialization: "Enterprise Risk Management",
  industry_expertise: "Banking, Insurance",
  certifications: "CRMP, CRMO",
  location: "Jakarta",
  years_experience: "15",
  max_candidates: "10",
  availability: "available",
};

describe("assessorCreatePayload", () => {
  it("reads the create form into the API payload", () => {
    expect(assessorCreatePayload(form(valid))).toEqual({
      name: "Dr. Surya Wijaya",
      email: "surya@example.com",
      phone: "628123456789",
      specialization: "Enterprise Risk Management",
      industry_expertise: "Banking, Insurance",
      certifications: "CRMP, CRMO",
      location: "Jakarta",
      years_experience: 15,
      max_candidates: 10,
      availability: "available",
      active: true,
    });
  });
});

describe("assessorCreateError", () => {
  it("accepts a complete payload and an optional CV", () => {
    const payload = assessorCreatePayload(form(valid));
    expect(assessorCreateError(payload)).toBeNull();
    expect(assessorCreateError(payload, new File(["cv text here........"], "cv.pdf"))).toBeNull();
  });

  it("rejects missing fields, invalid capacity and a bad CV", () => {
    expect(assessorCreateError(assessorCreatePayload(form({ ...valid, name: "" })))).toMatch(
      /wajib/,
    );
    expect(
      assessorCreateError(assessorCreatePayload(form({ ...valid, max_candidates: "0" }))),
    ).toMatch(/Kapasitas/);
    expect(
      assessorCreateError(assessorCreatePayload(form(valid)), new File(["not a cv"], "notes.exe")),
    ).toMatch(/PDF/);
  });
});
