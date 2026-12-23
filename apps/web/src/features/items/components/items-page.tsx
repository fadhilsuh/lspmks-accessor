"use client";

import { Pencil, Plus, Search, Trash2 } from "lucide-react";
import { useDeferredValue, useState } from "react";
import { errorMessage } from "@/shared/api/client";
import { useGetMe } from "@/shared/api/generated";
import { type ItemOut, ItemStatus } from "@/shared/api/generated/model";
import { cn } from "@/shared/lib/cn";
import { formatDateTime } from "@/shared/lib/format";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { PageHeader } from "@/shared/ui/page-header";
import { EmptyState, ErrorState, LoadingState } from "@/shared/ui/query-state";
import { useItemList } from "../api";
import { canDeleteItem, type StatusFilter } from "../items";
import { itemStatusLabels } from "../types";
import { DeleteItemDialog } from "./delete-item-dialog";
import { ItemDialog } from "./item-dialog";

const STATUS_VARIANT = { todo: "outline", doing: "secondary", done: "default" } as const;

type Editing =
  | { mode: "create" }
  | { mode: "edit"; item: ItemOut }
  | { mode: "delete"; item: ItemOut };

export function ItemsPage() {
  const me = useGetMe();
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<StatusFilter>("all");
  const [editing, setEditing] = useState<Editing | null>(null);
  const items = useItemList(useDeferredValue(search.trim()), filter);

  const visible = items.data?.items ?? [];
  const counts = items.data?.counts;
  const tabs: [StatusFilter, string, number | undefined][] = [
    ["all", "Semua", counts && counts.todo + counts.doing + counts.done],
    ...Object.values(ItemStatus).map(
      (status) =>
        [status, itemStatusLabels[status], counts?.[status]] as [
          StatusFilter,
          string,
          number | undefined,
        ],
    ),
  ];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Item"
        description="Daftar pekerjaan tim. Semua anggota dapat menambah dan mengubah item."
        action={
          <Button onClick={() => setEditing({ mode: "create" })}>
            <Plus aria-hidden />
            Tambah item
          </Button>
        }
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div role="tablist" aria-label="Filter status" className="flex flex-wrap gap-1.5">
          {tabs.map(([key, label, count]) => (
            <Button
              key={key}
              role="tab"
              size="sm"
              aria-selected={filter === key}
              variant={filter === key ? "default" : "outline"}
              onClick={() => setFilter(key)}
            >
              {label}
              <span className={cn("tabular-nums", filter !== key && "text-muted-foreground")}>
                {count ?? "–"}
              </span>
            </Button>
          ))}
        </div>
        <div className="relative sm:w-64">
          <label htmlFor="item-search" className="sr-only">
            Cari item
          </label>
          <Search
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            id="item-search"
            type="search"
            placeholder="Cari judul…"
            className="pl-8"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>
      </div>

      {items.isPending && <LoadingState message="Memuat item…" />}
      {items.isError && (
        <ErrorState
          message={errorMessage(items.error, "Daftar item gagal dimuat.")}
          onRetry={() => items.refetch()}
        />
      )}
      {items.isSuccess && visible.length === 0 && (
        <EmptyState
          title={search || filter !== "all" ? "Tidak ada item yang cocok" : "Belum ada item"}
          description={
            search || filter !== "all"
              ? "Ubah kata kunci atau filter status."
              : "Tambahkan item pertama untuk tim Anda."
          }
        />
      )}
      {visible.length > 0 && (
        <ul
          className={cn(
            "flex flex-col divide-y rounded-xl border",
            items.isPlaceholderData && "opacity-60",
          )}
        >
          {visible.map((item) => (
            <li key={item.id} className="flex items-start gap-3 p-4">
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium">{item.title}</span>
                  <Badge variant={STATUS_VARIANT[item.status]}>
                    {itemStatusLabels[item.status]}
                  </Badge>
                </div>
                {item.notes && (
                  <p className="line-clamp-2 text-sm text-muted-foreground">{item.notes}</p>
                )}
                <p className="text-xs text-muted-foreground">
                  Diperbarui {formatDateTime(item.updated_at)}
                </p>
              </div>
              <div className="flex shrink-0 gap-1">
                <Button
                  size="icon-sm"
                  variant="ghost"
                  aria-label={`Ubah ${item.title}`}
                  onClick={() => setEditing({ mode: "edit", item })}
                >
                  <Pencil aria-hidden />
                </Button>
                {me.data && canDeleteItem(item, me.data.user) && (
                  <Button
                    size="icon-sm"
                    variant="ghost"
                    aria-label={`Hapus ${item.title}`}
                    onClick={() => setEditing({ mode: "delete", item })}
                  >
                    <Trash2 aria-hidden />
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      {editing?.mode === "create" && <ItemDialog onClose={() => setEditing(null)} />}
      {editing?.mode === "edit" && (
        <ItemDialog item={editing.item} onClose={() => setEditing(null)} />
      )}
      {editing?.mode === "delete" && (
        <DeleteItemDialog item={editing.item} onClose={() => setEditing(null)} />
      )}
    </div>
  );
}
