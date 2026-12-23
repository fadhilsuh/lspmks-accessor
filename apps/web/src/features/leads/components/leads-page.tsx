"use client";

import { useState } from "react";
import { potentialLabels, potentialVariants } from "@/features/candidates/types";
import { errorMessage } from "@/shared/api/client";
import { useListLeads } from "@/shared/api/generated";
import { Badge } from "@/shared/ui/badge";
import { Input } from "@/shared/ui/input";
import { PageHeader } from "@/shared/ui/page-header";
import { ErrorState, LoadingState } from "@/shared/ui/query-state";
import { groupByStatus } from "../board";
import { leadStatusLabels } from "../types";
import { LeadSheet } from "./lead-sheet";

export function LeadsPage({ initialLead }: { initialLead?: string }) {
  const list = useListLeads();
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState(initialLead);
  const leads = list.data?.items ?? [];
  const current = leads.find((lead) => lead.id === selected);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Lead marketing"
        description="Ubah potensi menjadi percakapan yang berarti, satu langkah demi satu langkah."
      />
      <Input
        type="search"
        aria-label="Cari lead"
        placeholder="Cari nama atau perusahaan…"
        className="sm:max-w-72"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
      />
      {list.isPending && <LoadingState message="Memuat lead…" />}
      {list.isError && (
        <ErrorState
          message={errorMessage(list.error, "Lead gagal dimuat.")}
          onRetry={() => list.refetch()}
        />
      )}
      {list.isSuccess && (
        <div className="flex gap-3 overflow-x-auto pb-2">
          {groupByStatus(leads, search).map((column) => (
            <section key={column.status} className="flex w-64 shrink-0 flex-col gap-2">
              <h2 className="flex justify-between text-sm font-medium">
                {leadStatusLabels[column.status]}
                <span className="text-muted-foreground tabular-nums">{column.leads.length}</span>
              </h2>
              {column.leads.map((lead) => (
                <button
                  key={lead.id}
                  type="button"
                  onClick={() => setSelected(lead.id)}
                  className="flex flex-col gap-1 rounded-lg border bg-card p-3 text-left text-sm outline-none hover:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  <span className="font-medium">{lead.candidate.name}</span>
                  <span className="text-xs text-muted-foreground">{lead.candidate.company}</span>
                  <Badge variant={potentialVariants[lead.potential]}>
                    {potentialLabels[lead.potential]} · {lead.score}
                  </Badge>
                  <span className="text-xs">{lead.recommended_program}</span>
                  {lead.assigned_to && (
                    <span className="text-xs text-muted-foreground">{lead.assigned_to}</span>
                  )}
                </button>
              ))}
              {column.leads.length === 0 && (
                <p className="rounded-lg border border-dashed p-3 text-xs text-muted-foreground">
                  Belum ada lead
                </p>
              )}
            </section>
          ))}
        </div>
      )}
      {current && (
        <LeadSheet key={current.id} lead={current} onClose={() => setSelected(undefined)} />
      )}
    </div>
  );
}
