"use client";

import { UserPlus } from "lucide-react";
import { useState } from "react";
import { errorMessage } from "@/shared/api/client";
import { useGetMe, useListMembers } from "@/shared/api/generated";
import { initials } from "@/shared/lib/format";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import { PageHeader } from "@/shared/ui/page-header";
import { EmptyState, ErrorState, LoadingState } from "@/shared/ui/query-state";
import { canManageMembers, memberActions } from "../rules";
import { roleLabels, userStatusLabels } from "../types";
import { InviteDialog } from "./invite-dialog";
import { MemberActions } from "./member-actions";

export function MembersPage() {
  const me = useGetMe();
  const members = useListMembers();
  const [inviting, setInviting] = useState(false);
  const actor = me.data?.user;
  const manage = actor ? canManageMembers(actor.role) : false;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Anggota"
        description="Semua orang di workspace ini beserta peran dan statusnya."
        action={
          manage && (
            <Button onClick={() => setInviting(true)}>
              <UserPlus aria-hidden />
              Undang anggota
            </Button>
          )
        }
      />

      {members.isPending && <LoadingState message="Memuat anggota…" />}
      {members.isError && (
        <ErrorState
          message={errorMessage(members.error, "Daftar anggota gagal dimuat.")}
          onRetry={() => members.refetch()}
        />
      )}
      {members.isSuccess && members.data.items.length === 0 && (
        <EmptyState title="Belum ada anggota" />
      )}
      {members.isSuccess && members.data.items.length > 0 && (
        <ul className="flex flex-col divide-y rounded-xl border">
          {members.data.items.map((member) => {
            const actions = actor ? memberActions(actor, member) : null;
            return (
              <li key={member.id} className="flex items-center gap-3 p-4">
                <span
                  aria-hidden
                  className="flex size-9 shrink-0 items-center justify-center rounded-full bg-muted text-sm font-medium"
                >
                  {initials(member.name)}
                </span>
                <div className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate font-medium">
                    {member.name}
                    {member.id === actor?.id && (
                      <span className="font-normal text-muted-foreground"> (Anda)</span>
                    )}
                  </span>
                  <span className="truncate text-sm text-muted-foreground">{member.email}</span>
                </div>
                <div className="flex flex-wrap justify-end gap-1.5">
                  <Badge
                    variant={
                      member.role === "owner" || member.role === "admin" ? "secondary" : "outline"
                    }
                  >
                    {roleLabels[member.role]}
                  </Badge>
                  {member.status === "suspended" && (
                    <Badge variant="destructive">{userStatusLabels[member.status]}</Badge>
                  )}
                </div>
                {actions && (actions.roles.length > 0 || actions.canChangeStatus) ? (
                  <MemberActions member={member} {...actions} />
                ) : (
                  manage && <span className="size-7 shrink-0" />
                )}
              </li>
            );
          })}
        </ul>
      )}

      {inviting && actor && (
        <InviteDialog actorRole={actor.role} onClose={() => setInviting(false)} />
      )}
    </div>
  );
}
