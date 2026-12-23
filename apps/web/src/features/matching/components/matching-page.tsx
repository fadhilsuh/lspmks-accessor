"use client";

import { RotateCw } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { availabilities, availabilityLabels } from "@/features/assessors/types";
import { CvComparison } from "@/features/candidates/components/cv-comparison";
import { MatchBreakdown } from "@/features/candidates/components/recommendation-panel";
import { certifications, industries, industryLabel } from "@/features/candidates/types";
import { errorMessage } from "@/shared/api/client";
import {
  useAssignAssessor,
  useGetCandidate,
  useListMatching,
  useMatchCandidate,
} from "@/shared/api/generated";
import type {
  AssessorAvailability,
  Certification,
  MatchingRowOut,
} from "@/shared/api/generated/model";
import { formatDateTime } from "@/shared/lib/format";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import { ConfirmDialog } from "@/shared/ui/confirm-dialog";
import { Input } from "@/shared/ui/input";
import { NativeSelect } from "@/shared/ui/native-select";
import { PageHeader } from "@/shared/ui/page-header";
import { Panel } from "@/shared/ui/panel";
import { EmptyState, ErrorState, LoadingState } from "@/shared/ui/query-state";

const PAGE_SIZE = 10;

export function MatchingPage() {
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState({
    certification: "",
    industry: "",
    availability: "",
    minimum: "",
  });
  const list = useListMatching({
    page,
    page_size: PAGE_SIZE,
    certification: (filters.certification || undefined) as Certification | undefined,
    industry: filters.industry || undefined,
    availability: (filters.availability || undefined) as AssessorAvailability | undefined,
    minimum_score: Number(filters.minimum) || undefined,
  });
  const pages = Math.max(1, Math.ceil((list.data?.total ?? 0) / PAGE_SIZE));
  const set = (key: keyof typeof filters) => (event: { target: { value: string } }) => {
    setFilters({ ...filters, [key]: event.target.value });
    setPage(1);
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Pencocokan AI"
        description="Rekomendasi asesor yang transparan. Penugasan tetap keputusan Anda."
      />
      <div className="flex flex-wrap gap-2">
        <NativeSelect
          aria-label="Sertifikasi"
          value={filters.certification}
          onChange={set("certification")}
        >
          <option value="">Semua sertifikasi</option>
          {certifications.map((value) => (
            <option key={value}>{value}</option>
          ))}
        </NativeSelect>
        <NativeSelect aria-label="Industri" value={filters.industry} onChange={set("industry")}>
          <option value="">Semua industri</option>
          {industries.map((value) => (
            <option key={value} value={value}>
              {industryLabel(value)}
            </option>
          ))}
        </NativeSelect>
        <NativeSelect
          aria-label="Ketersediaan asesor"
          value={filters.availability}
          onChange={set("availability")}
        >
          <option value="">Semua ketersediaan</option>
          {availabilities.map((value) => (
            <option key={value} value={value}>
              {availabilityLabels[value]}
            </option>
          ))}
        </NativeSelect>
        <Input
          type="number"
          min={0}
          max={100}
          aria-label="Skor minimum"
          placeholder="Skor minimum"
          className="w-36"
          value={filters.minimum}
          onChange={set("minimum")}
        />
      </div>
      {list.isPending && <LoadingState message="Memuat pencocokan…" />}
      {list.isError && (
        <ErrorState
          message={errorMessage(list.error, "Pencocokan gagal dimuat.")}
          onRetry={() => list.refetch()}
        />
      )}
      {list.data?.items.length === 0 && (
        <EmptyState
          title="Tidak ada hasil"
          description="Kandidat yang layak akan muncul di sini. Coba longgarkan filter."
        />
      )}
      {list.data?.items.map((row) => (
        <MatchingRow key={row.id} row={row} />
      ))}
      {list.data && list.data.total > 0 && (
        <div className="flex items-center justify-between gap-3 text-sm">
          <Button variant="outline" disabled={page <= 1} onClick={() => setPage(page - 1)}>
            Sebelumnya
          </Button>
          <span>
            Halaman {page} dari {pages} · {list.data.total} kandidat
          </span>
          <Button variant="outline" disabled={page >= pages} onClick={() => setPage(page + 1)}>
            Berikutnya
          </Button>
        </div>
      )}
    </div>
  );
}

function MatchingRow({ row }: { row: MatchingRowOut }) {
  const match = useMatchCandidate();
  const assign = useAssignAssessor();
  const [open, setOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const top = row.matches[0];
  const assigned = top && row.assessor?.id === top.assessor_id;

  return (
    <Panel
      title={row.name}
      description={`${row.company} · ${row.certification_selected}`}
      action={
        <Button
          variant="outline"
          size="sm"
          disabled={match.isPending}
          onClick={() =>
            match.mutate(
              { candidateId: row.id },
              {
                onSuccess: () => toast.success("Pencocokan diperbarui"),
                onError: (error) => toast.error(errorMessage(error, "Pencocokan gagal")),
              },
            )
          }
        >
          <RotateCw aria-hidden />
          Hitung ulang
        </Button>
      }
    >
      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
        {row.stale && <Badge variant="warning">Data asesor berubah · hitung ulang</Badge>}
        {row.calculated_at && <span>Dihitung {formatDateTime(row.calculated_at)}</span>}
        <span>Ditugaskan: {row.assessor?.name ?? "belum ada"}</span>
      </div>
      {top ? (
        <ul className="grid gap-2 sm:grid-cols-2">
          {row.matches.map((item, index) => (
            <li key={item.assessor_id} className="rounded-lg border p-3">
              <p className="text-xs text-muted-foreground">
                {index === 0 ? "Kecocokan teratas" : "Alternatif"}
              </p>
              <div className="flex justify-between gap-2">
                <Link
                  className="font-medium hover:underline"
                  href={`/assessors/${item.assessor_id}`}
                >
                  {item.assessor.name}
                </Link>
                <span className="font-semibold tabular-nums">{item.score}%</span>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">
          Tidak ada asesor aktif dengan kapasitas tersisa.
        </p>
      )}
      {open && <Reasoning candidateId={row.id} />}
      <div className="flex flex-wrap gap-2">
        {top && (
          <Button variant="ghost" size="sm" aria-expanded={open} onClick={() => setOpen(!open)}>
            {open ? "Sembunyikan alasan" : "Lihat alasan"}
          </Button>
        )}
        {top && (
          <Button size="sm" disabled={assigned} onClick={() => setConfirming(true)}>
            {assigned ? "Sudah ditugaskan" : `Tugaskan ${top.assessor.name}`}
          </Button>
        )}
        <Button variant="link" size="sm" asChild>
          <Link href={`/candidates/${row.id}`}>Buka kandidat</Link>
        </Button>
      </div>
      {confirming && top && (
        <ConfirmDialog
          title="Tugaskan asesor?"
          description={`${top.assessor.name} akan ditugaskan untuk ${row.name}.`}
          confirmLabel="Tugaskan"
          pending={assign.isPending}
          onClose={() => setConfirming(false)}
          onConfirm={() =>
            assign.mutate(
              { candidateId: row.id, data: { assessor_id: top.assessor_id } },
              {
                onSuccess: () => {
                  toast.success("Asesor ditugaskan");
                  setConfirming(false);
                },
                onError: (error) => toast.error(errorMessage(error, "Penugasan gagal")),
              },
            )
          }
        />
      )}
    </Panel>
  );
}

/** The stored explanation of the top match, fetched only when asked for. */
function Reasoning({ candidateId }: { candidateId: string }) {
  const candidate = useGetCandidate(candidateId);
  const top = candidate.data?.matches[0];
  if (candidate.isError)
    return (
      <ErrorState
        message={errorMessage(candidate.error, "Alasan gagal dimuat.")}
        onRetry={() => candidate.refetch()}
      />
    );
  if (!top) return <LoadingState message="Memuat alasan…" />;
  return (
    <div className="grid gap-3 rounded-lg bg-muted p-3">
      <p className="text-sm">{top.reasoning}</p>
      <MatchBreakdown match={top} />
      <CvComparison
        candidateId={candidateId}
        assessorId={top.assessor_id}
        assessorName={top.assessor.name}
      />
    </div>
  );
}
