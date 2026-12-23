import { UserRole } from "@/shared/api/generated/model";

// Mirrors apps/api modules/members/rules.py so the UI hides what the API would refuse.
// Together the rules keep at least one active owner: only an owner touches an owner,
// and nobody changes their own role or status.

const ROLES = Object.values(UserRole);

/** Owners and admins manage members (the API's `Admin` dependency). */
export function canManageMembers(role: UserRole): boolean {
  return role === "owner" || role === "admin";
}

/** Why `actor` may not change the target member, or null when allowed. */
export function updateError({
  actorRole,
  isSelf,
  targetRole,
  newRole,
}: {
  actorRole: UserRole;
  isSelf: boolean;
  targetRole: UserRole;
  newRole: UserRole | null;
}): string | null {
  if (isSelf) return "Anda tidak dapat mengubah peran atau status akun sendiri";
  if (actorRole !== "owner" && (targetRole === "owner" || newRole === "owner"))
    return "Hanya owner yang dapat mengubah atau menetapkan peran owner";
  return null;
}

/** Why `actor` may not invite someone with `role`, or null when allowed. */
export function inviteError(actorRole: UserRole, role: UserRole): string | null {
  return role === "owner" && actorRole !== "owner"
    ? "Hanya owner yang dapat mengubah atau menetapkan peran owner"
    : null;
}

/** The roles an invite may carry for this actor. */
export function invitableRoles(actorRole: UserRole): UserRole[] {
  return ROLES.filter((role) => inviteError(actorRole, role) === null);
}

/** What the actor may do to one member: the roles it can switch to, and the status toggle. */
export function memberActions(
  actor: { id: string; role: UserRole },
  target: { id: string; role: UserRole },
): { roles: UserRole[]; canChangeStatus: boolean } {
  if (!canManageMembers(actor.role)) return { roles: [], canChangeStatus: false };
  const base = { actorRole: actor.role, isSelf: actor.id === target.id, targetRole: target.role };
  return {
    roles: ROLES.filter(
      (role) => role !== target.role && updateError({ ...base, newRole: role }) === null,
    ),
    canChangeStatus: updateError({ ...base, newRole: null }) === null,
  };
}
