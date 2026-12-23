import { describe, expect, it } from "vitest";
import type { ItemOut } from "@/shared/api/generated/model";
import { canDeleteItem } from "./items";

function item(id: string, status: ItemOut["status"], createdBy = "creator"): ItemOut {
  return {
    id,
    title: id,
    notes: "",
    status,
    created_by: createdBy,
    created_at: "2026-10-25T00:00:00Z",
    updated_at: "2026-10-25T00:00:00Z",
  };
}

describe("canDeleteItem", () => {
  it("allows the creator, owners and admins only", () => {
    const own = item("a", "todo", "me");
    expect(canDeleteItem(own, { id: "me", role: "member" })).toBe(true);
    expect(canDeleteItem(own, { id: "other", role: "member" })).toBe(false);
    expect(canDeleteItem(own, { id: "other", role: "admin" })).toBe(true);
    expect(canDeleteItem(own, { id: "other", role: "owner" })).toBe(true);
  });
});
