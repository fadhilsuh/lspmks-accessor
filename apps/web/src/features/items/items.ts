import type { ItemOut, ItemStatus, UserRole } from "@/shared/api/generated/model";

export type StatusFilter = ItemStatus | "all";

/** Mirrors apps/api items/rules.py `can_delete`: anyone edits, only the creator or an admin deletes. */
export function canDeleteItem(item: ItemOut, user: { id: string; role: UserRole }): boolean {
  return item.created_by === user.id || user.role === "owner" || user.role === "admin";
}
