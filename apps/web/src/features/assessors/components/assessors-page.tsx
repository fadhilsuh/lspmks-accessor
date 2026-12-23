"use client";

import { Download, Plus, Upload } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { errorMessage } from "@/shared/api/client";
import { getGetAssessorTemplateUrl, useListAssessors } from "@/shared/api/generated";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { NativeSelect } from "@/shared/ui/native-select";
import { PageHeader } from "@/shared/ui/page-header";
import { Panel } from "@/shared/ui/panel";
import { EmptyState, ErrorState, LoadingState } from "@/shared/ui/query-state";
import { Stat } from "@/shared/ui/stat";
import { Table } from "@/shared/ui/table";
import { filterAssessors, loadPercent } from "../filters";
import { availabilities, availabilityLabels, availabilityVariants } from "../types";
import { CreateAssessorDialog } from "./create-dialog";
import { ImportDialog } from "./import-dialog";

export function AssessorsPage() {
  const [search, setSearch] = useState("");
  const [availability, setAvailability] = useState("");
  const [importing, setImporting] = useState(false);
  const [adding, setAdding] = useState(false);
  const list = useListAssessors();
  const all = list.data?.items ?? [];
  const visible = filterAssessors(all, search, availability);
  const filtered = Boolean(search.trim() || availability);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Database asesor"
        description="Keahlian dan kapasitas yang tepat untuk kandidat Anda."
        action={
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => setImporting(true)}>
              <Upload aria-hidden />
              Impor Excel / CSV
            </Button>
            <Button onClick={() => setAdding(true)}>
              <Plus aria-hidden />
              Tambah asesor
            </Button>
          </div>
        }
      />
      <Button asChild variant="link" className="self-start px-0">
        <a href={getGetAssessorTemplateUrl()} download>
          <Download aria-hidden />
          Unduh template impor
        </a>
      </Button>
      {list.isPending && <LoadingState message="Memuat asesor…" />}
      {list.isError && (
        <ErrorState
          message={errorMessage(list.error, "Database asesor gagal dimuat.")}
          onRetry={() => list.refetch()}
        />
      )}
      {list.isSuccess && (
        <>
          <div className="grid grid-cols-3 gap-3">
            <Stat label="Total asesor" value={all.length} />
            <Stat
              label="Siap ditugaskan"
              value={all.filter((a) => a.active && a.availability === "available").length}
            />
            <Stat
              label="Slot tersisa"
              value={all
                .filter((a) => a.active && a.availability !== "unavailable")
                .reduce((sum, a) => sum + Math.max(0, a.max_candidates - a.current_candidates), 0)}
            />
          </div>
          <Panel title="Daftar asesor" description={`${visible.length} asesor ditampilkan`}>
            <div className="flex flex-wrap gap-2">
              <Input
                type="search"
                aria-label="Cari asesor"
                placeholder="Cari nama, spesialisasi, atau lokasi…"
                className="sm:max-w-72"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
              <NativeSelect
                aria-label="Ketersediaan"
                value={availability}
                onChange={(event) => setAvailability(event.target.value)}
              >
                <option value="">Semua ketersediaan</option>
                {availabilities.map((value) => (
                  <option key={value} value={value}>
                    {availabilityLabels[value]}
                  </option>
                ))}
              </NativeSelect>
            </div>
            {visible.length === 0 ? (
              <EmptyState
                title="Tidak ada asesor"
                description={
                  filtered
                    ? "Ubah filter untuk melihat asesor lain."
                    : "Unggah CV, tambah satu asesor, atau impor file Excel / CSV."
                }
                action={
                  filtered ? undefined : (
                    <div className="mt-2 flex flex-wrap justify-center gap-2">
                      <Button variant="outline" onClick={() => setImporting(true)}>
                        <Upload aria-hidden />
                        Impor Excel / CSV
                      </Button>
                      <Button onClick={() => setAdding(true)}>
                        <Plus aria-hidden />
                        Tambah asesor
                      </Button>
                    </div>
                  )
                }
              />
            ) : (
              <Table
                columns={["Asesor", "Spesialisasi", "Sertifikasi", "Pengalaman", "Beban", "Status"]}
              >
                {visible.map((assessor) => (
                  <tr key={assessor.id}>
                    <td>
                      <Link
                        className="font-medium hover:underline"
                        href={`/assessors/${assessor.id}`}
                      >
                        {assessor.name}
                      </Link>
                      <p className="text-xs text-muted-foreground">{assessor.location}</p>
                    </td>
                    <td>
                      {assessor.specialization}
                      <p className="text-xs text-muted-foreground">{assessor.industry_expertise}</p>
                    </td>
                    <td>{assessor.certifications}</td>
                    <td className="whitespace-nowrap">{assessor.years_experience} tahun</td>
                    <td className="whitespace-nowrap tabular-nums">
                      {assessor.current_candidates}/{assessor.max_candidates} (
                      {loadPercent(assessor)}%)
                    </td>
                    <td>
                      <Badge
                        variant={
                          assessor.active ? availabilityVariants[assessor.availability] : "outline"
                        }
                      >
                        {assessor.active ? availabilityLabels[assessor.availability] : "Nonaktif"}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </Table>
            )}
          </Panel>
        </>
      )}
      {importing && <ImportDialog onClose={() => setImporting(false)} />}
      {adding && <CreateAssessorDialog onClose={() => setAdding(false)} />}
    </div>
  );
}
