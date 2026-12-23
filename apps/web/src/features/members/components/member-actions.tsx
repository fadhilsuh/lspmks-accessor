"use client";

import { MoreHorizontal } from "lucide-react";
import { toast } from "sonner";
import { errorMessage } from "@/shared/api/client";
import { useUpdateMember } from "@/shared/api/generated";
import type { MemberUpdateIn, UserOut, UserRole } from "@/shared/api/generated/model";
import { Button } from "@/shared/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/shared/ui/dropdown-menu";
import { roleLabels } from "../types";

/** Role and status changes for one member; only the actions the rules allow are passed in. */
export function MemberActions({
  member,
  roles,
  canChangeStatus,
}: {
  member: UserOut;
  roles: UserRole[];
  canChangeStatus: boolean;
}) {
  const update = useUpdateMember();

  function change(data: MemberUpdateIn, done: string) {
    update.mutate(
      { memberId: member.id, data },
      {
        onSuccess: () => toast.success(done),
        onError: (error) => toast.error(errorMessage(error, "Perubahan gagal disimpan")),
      },
    );
  }

  const suspended = member.status === "suspended";
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          size="icon-sm"
          variant="ghost"
          aria-label={`Aksi untuk ${member.name}`}
          disabled={update.isPending}
        >
          <MoreHorizontal aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {roles.length > 0 && <DropdownMenuLabel>Ubah peran</DropdownMenuLabel>}
        {roles.map((role) => (
          <DropdownMenuItem
            key={role}
            onSelect={() => change({ role }, `${member.name} kini ${roleLabels[role]}`)}
          >
            Jadikan {roleLabels[role]}
          </DropdownMenuItem>
        ))}
        {roles.length > 0 && canChangeStatus && <DropdownMenuSeparator />}
        {canChangeStatus && (
          <DropdownMenuItem
            variant={suspended ? "default" : "destructive"}
            onSelect={() =>
              change(
                { status: suspended ? "active" : "suspended" },
                suspended ? `${member.name} diaktifkan` : `${member.name} dinonaktifkan`,
              )
            }
          >
            {suspended ? "Aktifkan akun" : "Nonaktifkan akun"}
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
