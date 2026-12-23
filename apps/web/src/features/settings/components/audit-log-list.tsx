"use client";

import { errorMessage } from "@/shared/api/client";
import { useListAuditLogs, useListMembers } from "@/shared/api/generated";
import { formatDateTime } from "@/shared/lib/format";
import { EmptyState, ErrorState, LoadingState } from "@/shared/ui/query-state";
import { auditActionLabels } from "../types";

const LATEST = 20;

/** The newest audit entries (owner/admin only); actor and target ids shown as member names. */
export function AuditLogList() {
  const logs = useListAuditLogs();
  const members = useListMembers();
  const names = new Map(members.data?.items.map((member) => [member.id, member.name]));

  if (logs.isPending) return <LoadingState message="Memuat log aktivitas…" />;
  if (logs.isError)
    return (
      <ErrorState
        message={errorMessage(logs.error, "Log aktivitas gagal dimuat.")}
        onRetry={() => logs.refetch()}
      />
    );
  if (logs.data.items.length === 0) return <EmptyState title="Belum ada aktivitas" />;

  return (
    <ul className="flex flex-col divide-y">
      {logs.data.items.slice(0, LATEST).map((log) => (
        <li
          key={log.id}
          className="flex flex-col gap-0.5 py-3 first:pt-0 last:pb-0 sm:flex-row sm:gap-4"
        >
          <time dateTime={log.at} className="shrink-0 text-sm text-muted-foreground sm:w-40">
            {formatDateTime(log.at)}
          </time>
          <p className="min-w-0 text-sm">
            <span className="font-medium">{names.get(log.actor_id) ?? "Pengguna"}</span>{" "}
            {(auditActionLabels[log.action] ?? log.action).toLowerCase()}
            {log.target && log.target !== log.actor_id && (
              <span className="break-all text-muted-foreground">
                {" "}
                · {names.get(log.target) ?? log.target}
              </span>
            )}
          </p>
        </li>
      ))}
    </ul>
  );
}
