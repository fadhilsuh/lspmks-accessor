"use client";

import { errorMessage } from "@/shared/api/client";
import { useListActivity } from "@/shared/api/generated";
import { formatDateTime } from "@/shared/lib/format";
import { Badge } from "@/shared/ui/badge";
import { PageHeader } from "@/shared/ui/page-header";
import { Panel } from "@/shared/ui/panel";
import { EmptyState, ErrorState, LoadingState } from "@/shared/ui/query-state";
import { Table } from "@/shared/ui/table";
import {
  activityLabels,
  activitySourceLabels,
  activityStatusLabels,
  activityStatusVariants,
} from "../types";

export function ActivityPage() {
  const list = useListActivity();
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Log aktivitas"
        description="Jejak setiap keputusan AI dan tindakan tim, 500 terbaru."
      />
      {list.isPending && <LoadingState message="Memuat aktivitas…" />}
      {list.isError && (
        <ErrorState
          message={errorMessage(list.error, "Aktivitas gagal dimuat.")}
          onRetry={() => list.refetch()}
        />
      )}
      {list.data?.items.length === 0 && (
        <EmptyState title="Belum ada aktivitas" description="Aktivitas baru akan muncul di sini." />
      )}
      {list.data && list.data.items.length > 0 && (
        <Panel title="Aktivitas">
          <Table columns={["Waktu", "Kandidat", "Kejadian", "Sumber", "Status"]}>
            {list.data.items.map((entry) => (
              <tr key={entry.id}>
                <td className="whitespace-nowrap">{formatDateTime(entry.created_at)}</td>
                <td>{entry.candidate_name ?? "Workspace"}</td>
                <td>{activityLabels[entry.action]}</td>
                <td>
                  {activitySourceLabels[entry.source]}
                  {entry.actor_name && (
                    <p className="text-xs text-muted-foreground">{entry.actor_name}</p>
                  )}
                </td>
                <td>
                  <Badge variant={activityStatusVariants[entry.status]}>
                    {activityStatusLabels[entry.status]}
                  </Badge>
                </td>
              </tr>
            ))}
          </Table>
        </Panel>
      )}
    </div>
  );
}
