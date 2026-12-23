"use client";

import Link from "next/link";
import { useState } from "react";
import { errorMessage } from "@/shared/api/client";
import { useGetAssessor } from "@/shared/api/generated";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import { PageHeader } from "@/shared/ui/page-header";
import { Panel } from "@/shared/ui/panel";
import { ErrorState, LoadingState } from "@/shared/ui/query-state";
import { Stat } from "@/shared/ui/stat";
import { Table } from "@/shared/ui/table";
import { loadPercent } from "../filters";
import { availabilityLabels, availabilityVariants } from "../types";
import { AssessorDialog } from "./assessor-dialog";
import { AssessorCvPanel } from "./cv-panel";

export function AssessorPage({ assessorId }: { assessorId: string }) {
  const detail = useGetAssessor(assessorId);
  const [editing, setEditing] = useState(false);
  const data = detail.data;

  return (
    <div className="flex flex-col gap-6">
      <Link href="/assessors" className="text-sm text-muted-foreground hover:underline">
        ← Semua asesor
      </Link>
      <PageHeader
        title={data?.assessor.name ?? "Profil asesor"}
        description={data?.assessor.specialization ?? "Keahlian dan beban asesor."}
        action={
          <Button disabled={!data} onClick={() => setEditing(true)}>
            Ubah data
          </Button>
        }
      />
      {detail.isPending && <LoadingState message="Memuat asesor…" />}
      {detail.isError && (
        <ErrorState
          message={errorMessage(detail.error, "Asesor gagal dimuat.")}
          onRetry={() => detail.refetch()}
        />
      )}
      {data && (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat
              label="Beban saat ini"
              value={`${data.assessor.current_candidates}/${data.assessor.max_candidates}`}
              note={`${loadPercent(data.assessor)}% terpakai`}
            />
            <Stat label="Kandidat cocok" value={data.statistics.matched} />
            <Stat label="Rata-rata skor" value={`${data.statistics.average}%`} />
            <Stat
              label="Industri terbanyak"
              value={data.statistics.top_industry ?? "-"}
              note={data.statistics.top_certification ?? undefined}
            />
          </div>
          <Panel
            title="Profil"
            action={
              <Badge variant={availabilityVariants[data.assessor.availability]}>
                {availabilityLabels[data.assessor.availability]}
              </Badge>
            }
          >
            <dl className="grid gap-2 text-sm sm:grid-cols-[12rem_1fr]">
              {[
                ["Email", data.assessor.email],
                ["Telepon", data.assessor.phone],
                ["Lokasi", data.assessor.location],
                ["Pengalaman", `${data.assessor.years_experience} tahun`],
                ["Sertifikasi", data.assessor.certifications],
                ["Keahlian industri", data.assessor.industry_expertise],
                ["Status", data.assessor.active ? "Aktif" : "Nonaktif"],
              ].map(([label, value]) => (
                <div key={label} className="contents">
                  <dt className="text-muted-foreground">{label}</dt>
                  <dd className="break-words">{value}</dd>
                </div>
              ))}
            </dl>
          </Panel>
          <AssessorCvPanel assessorId={assessorId} cv={data.cv} />
          <Panel title="Kandidat ditugaskan" description={`${data.candidates.length} kandidat`}>
            {data.candidates.length === 0 ? (
              <p className="text-sm text-muted-foreground">Belum ada penugasan.</p>
            ) : (
              <Table columns={["Kandidat", "Perusahaan", "Sertifikasi"]}>
                {data.candidates.map((candidate) => (
                  <tr key={candidate.id}>
                    <td>
                      <Link
                        className="font-medium hover:underline"
                        href={`/candidates/${candidate.id}`}
                      >
                        {candidate.name}
                      </Link>
                    </td>
                    <td>{candidate.company}</td>
                    <td>{candidate.certification_selected}</td>
                  </tr>
                ))}
              </Table>
            )}
          </Panel>
          {editing && <AssessorDialog assessor={data.assessor} onClose={() => setEditing(false)} />}
        </>
      )}
    </div>
  );
}
