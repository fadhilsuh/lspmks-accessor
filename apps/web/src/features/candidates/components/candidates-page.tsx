"use client";

import { Plus } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { errorMessage } from "@/shared/api/client";
import { useListCandidates } from "@/shared/api/generated";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { NativeSelect } from "@/shared/ui/native-select";
import { PageHeader } from "@/shared/ui/page-header";
import { Panel } from "@/shared/ui/panel";
import { EmptyState, ErrorState, LoadingState } from "@/shared/ui/query-state";
import { Stat } from "@/shared/ui/stat";
import { Table } from "@/shared/ui/table";
import { filterCandidates } from "../filters";
import {
  certifications,
  industries,
  industryLabel,
  potentialLabels,
  potentialVariants,
  screeningLabels,
  screeningVariants,
} from "../types";
import { CandidateDialog } from "./candidate-dialog";

export function CandidatesPage() {
  const [filters, setFilters] = useState({
    search: "",
    industry: "",
    certification: "",
    status: "",
  });
  const [adding, setAdding] = useState(false);
  const list = useListCandidates();
  const all = list.data?.items ?? [];
  const visible = filterCandidates(all, filters);
  const set = (key: keyof typeof filters) => (event: { target: { value: string } }) =>
    setFilters({ ...filters, [key]: event.target.value });

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Kandidat"
        description="Pahami setiap profil dan temukan langkah berikutnya."
        action={
          <Button onClick={() => setAdding(true)}>
            <Plus aria-hidden />
            Tambah kandidat
          </Button>
        }
      />
      {list.isPending && <LoadingState message="Memuat kandidat…" />}
      {list.isError && (
        <ErrorState
          message={errorMessage(list.error, "Daftar kandidat gagal dimuat.")}
          onRetry={() => list.refetch()}
        />
      )}
      {list.isSuccess && (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat label="Total kandidat" value={all.length} />
            <Stat
              label="Layak"
              value={all.filter((c) => c.screening_status === "eligible").length}
            />
            <Stat
              label="Berpotensi tinggi"
              value={all.filter((c) => c.lead_score?.potential === "high").length}
            />
            <Stat label="Sudah punya asesor" value={all.filter((c) => c.assessor).length} />
          </div>
          <Panel title="Direktori kandidat" description={`${visible.length} kandidat ditampilkan`}>
            <div className="flex flex-wrap gap-2">
              <Input
                type="search"
                aria-label="Cari kandidat"
                placeholder="Cari nama, perusahaan, atau jabatan…"
                className="sm:max-w-72"
                value={filters.search}
                onChange={set("search")}
              />
              <NativeSelect
                aria-label="Industri"
                value={filters.industry}
                onChange={set("industry")}
              >
                <option value="">Semua industri</option>
                {industries.map((value) => (
                  <option key={value} value={value}>
                    {industryLabel(value)}
                  </option>
                ))}
              </NativeSelect>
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
              <NativeSelect aria-label="Kelayakan" value={filters.status} onChange={set("status")}>
                <option value="">Semua kelayakan</option>
                {Object.entries(screeningLabels).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </NativeSelect>
            </div>
            {visible.length === 0 ? (
              <EmptyState
                title="Tidak ada kandidat yang cocok"
                description="Ubah kata kunci atau kosongkan filter."
              />
            ) : (
              <Table
                columns={[
                  "Kandidat",
                  "Jabatan / industri",
                  "Pengalaman",
                  "Sertifikasi",
                  "Kelayakan",
                  "Skor AI",
                  "Asesor",
                  "Potensi lead",
                ]}
              >
                {visible.map((candidate) => (
                  <tr key={candidate.id}>
                    <td>
                      <Link
                        className="font-medium hover:underline"
                        href={`/candidates/${candidate.id}`}
                      >
                        {candidate.name}
                      </Link>
                      <p className="text-xs text-muted-foreground">{candidate.company}</p>
                    </td>
                    <td>
                      {candidate.position}
                      <p className="text-xs text-muted-foreground">
                        {industryLabel(candidate.industry)}
                      </p>
                    </td>
                    <td className="whitespace-nowrap">{candidate.years_experience} tahun</td>
                    <td>{candidate.certification_selected}</td>
                    <td>
                      <Badge variant={screeningVariants[candidate.screening_status]}>
                        {screeningLabels[candidate.screening_status]}
                      </Badge>
                    </td>
                    <td className="tabular-nums">{candidate.screening_score}%</td>
                    <td>{candidate.assessor?.name ?? "Belum ditugaskan"}</td>
                    <td>
                      {candidate.lead_score && (
                        <Badge variant={potentialVariants[candidate.lead_score.potential]}>
                          {potentialLabels[candidate.lead_score.potential]}
                        </Badge>
                      )}
                    </td>
                  </tr>
                ))}
              </Table>
            )}
          </Panel>
        </>
      )}
      {adding && <CandidateDialog onClose={() => setAdding(false)} />}
    </div>
  );
}
