"use client";

import { useState } from "react";
import { channelLabels, leadStatusLabels } from "@/features/leads/types";
import { errorMessage } from "@/shared/api/client";
import { useListConversations } from "@/shared/api/generated";
import { cn } from "@/shared/lib/cn";
import { formatDateTime } from "@/shared/lib/format";
import { Badge } from "@/shared/ui/badge";
import { Input } from "@/shared/ui/input";
import { PageHeader } from "@/shared/ui/page-header";
import { EmptyState, ErrorState, LoadingState } from "@/shared/ui/query-state";
import type { Draft } from "../draft";
import { Thread } from "./thread";

// TanStack Query pauses the interval while the tab is hidden.
export const POLL_MS = 10_000;

export function InboxPage() {
  const list = useListConversations({ query: { refetchInterval: POLL_MS } });
  const [selected, setSelected] = useState<string>();
  const [search, setSearch] = useState("");
  // Kept here so switching conversations does not lose what was typed.
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const all = list.data?.items ?? [];
  const needle = search.trim().toLowerCase();
  const visible = all.filter((c) => `${c.name} ${c.company}`.toLowerCase().includes(needle));
  const current = all.find((c) => c.lead_id === selected);
  const unread = all.reduce((sum, c) => sum + c.unread, 0);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Kotak masuk"
        description={`Balasan kandidat dan percakapan lead · ${unread} belum dibaca.`}
      />
      {list.isPending && <LoadingState message="Memuat percakapan…" />}
      {list.isError && (
        <ErrorState
          message={errorMessage(list.error, "Kotak masuk gagal dimuat.")}
          onRetry={() => list.refetch()}
        />
      )}
      {list.isSuccess && all.length === 0 && (
        <EmptyState
          title="Belum ada percakapan"
          description="Percakapan muncul setelah lead dibuat."
        />
      )}
      {all.length > 0 && (
        <div className="grid items-start gap-4 lg:grid-cols-[20rem_1fr]">
          <div className={cn("flex flex-col gap-2", current && "hidden lg:flex")}>
            <Input
              type="search"
              aria-label="Cari percakapan"
              placeholder="Cari nama atau perusahaan…"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
            <ul className="flex max-h-[70dvh] flex-col gap-1 overflow-y-auto">
              {visible.map((c) => (
                <li key={c.lead_id}>
                  <button
                    type="button"
                    aria-current={c.lead_id === selected ? "true" : undefined}
                    onClick={() => setSelected(c.lead_id)}
                    className="flex w-full flex-col gap-0.5 rounded-lg border bg-card p-3 text-left text-sm outline-none hover:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-[current]:border-primary"
                  >
                    <span className="flex justify-between gap-2 font-medium">
                      {c.name}
                      {c.unread > 0 && <Badge>{c.unread} baru</Badge>}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {c.company} · {leadStatusLabels[c.status]}
                    </span>
                    <span className="truncate">{c.last_message || "Belum ada pesan"}</span>
                    <span className="text-xs text-muted-foreground">
                      {channelLabels[c.last_channel]} · {formatDateTime(c.last_at)}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
          {current ? (
            <Thread
              key={current.lead_id}
              conversation={current}
              demo={list.data?.demo_mode ?? false}
              draft={drafts[current.lead_id]}
              onDraft={(draft) =>
                setDrafts(({ [current.lead_id]: _, ...rest }) =>
                  draft ? { ...rest, [current.lead_id]: draft } : rest,
                )
              }
              onBack={() => setSelected(undefined)}
            />
          ) : (
            <p className="hidden text-sm text-muted-foreground lg:block">
              Pilih percakapan untuk membaca dan membalas.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
