import { describe, expect, it } from "vitest";
import { ApiError } from "@/shared/api/client";
import { isDeadLink, loginAlert } from "./auth";

describe("loginAlert", () => {
  it("gives wrong credentials and the lockout their own title", () => {
    expect(loginAlert(new ApiError("x", 401)).title).toBe("Email atau kata sandi salah");
    expect(loginAlert(new ApiError("Coba lagi 5 menit", 429))).toEqual({
      title: "Akun dikunci sementara",
      body: "Coba lagi 5 menit",
    });
  });

  it("shows the API message for anything else", () => {
    expect(loginAlert(new ApiError("Akun dinonaktifkan", 403)).body).toBe("Akun dinonaktifkan");
  });
});

describe("isDeadLink", () => {
  it("is true only for unknown (404) or used/expired (410) tokens", () => {
    expect(isDeadLink(new ApiError("x", 404))).toBe(true);
    expect(isDeadLink(new ApiError("x", 410))).toBe(true);
    expect(isDeadLink(new ApiError("x", 500))).toBe(false);
    expect(isDeadLink(new Error("offline"))).toBe(false);
  });
});
