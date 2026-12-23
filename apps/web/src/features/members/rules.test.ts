import { describe, expect, it } from "vitest";
import { invitableRoles, memberActions, updateError } from "./rules";

const owner = { id: "o", role: "owner" as const };
const admin = { id: "a", role: "admin" as const };
const member = { id: "m", role: "certification" as const };

describe("updateError", () => {
  it("refuses changes to yourself", () => {
    expect(
      updateError({ actorRole: "owner", isSelf: true, targetRole: "owner", newRole: null }),
    ).toMatch(/akun sendiri/);
  });

  it("lets only an owner touch or grant the owner role", () => {
    const base = { actorRole: "admin" as const, isSelf: false };
    expect(updateError({ ...base, targetRole: "owner", newRole: null })).toMatch(/owner/);
    expect(updateError({ ...base, targetRole: "certification", newRole: "owner" })).toMatch(
      /owner/,
    );
    expect(updateError({ ...base, targetRole: "certification", newRole: "admin" })).toBeNull();
    expect(
      updateError({ actorRole: "owner", isSelf: false, targetRole: "owner", newRole: "admin" }),
    ).toBeNull();
  });
});

describe("memberActions", () => {
  it("gives a member nothing to do", () => {
    expect(memberActions(member, admin)).toEqual({ roles: [], canChangeStatus: false });
  });

  it("hides every action on yourself", () => {
    expect(memberActions(owner, owner)).toEqual({ roles: [], canChangeStatus: false });
  });

  it("lets an admin manage non-owners without granting owner", () => {
    expect(memberActions(admin, member)).toEqual({
      roles: ["admin", "marketing"],
      canChangeStatus: true,
    });
    expect(memberActions(admin, owner)).toEqual({ roles: [], canChangeStatus: false });
  });

  it("lets an owner set any other role", () => {
    expect(memberActions(owner, member)).toEqual({
      roles: ["owner", "admin", "marketing"],
      canChangeStatus: true,
    });
  });
});

describe("invitableRoles", () => {
  it("keeps the owner role for owners", () => {
    expect(invitableRoles("owner")).toEqual(["owner", "admin", "certification", "marketing"]);
    expect(invitableRoles("admin")).toEqual(["admin", "certification", "marketing"]);
  });
});
