"use client";

import { RotateCw } from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";
import { errorMessage } from "@/shared/api/client";
import { useGetCandidate, useScreenCandidate } from "@/shared/api/generated";
import type { CandidateOut } from "@/shared/api/generated/model";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import { PageHeader } from "@/shared/ui/page-header";
import { Panel } from "@/shared/ui/panel";
import { ErrorState, LoadingState } from "@/shared/ui/query-state";
import { industryLabel, screeningLabels, screeningVariants } from "../types";
import { CandidateCvPanel } from "./cv-panel";
import { LeadPanel } from "./lead-panel";
import { RecommendationPanel } from "./recommendation-panel";

export function CandidatePage({ candidateId }: { candidateId: string }) {
  const candidate = useGetCandidate(candidateId);
  const screen = useScreenCandidate();

  return (
    <div className="flex flex-col gap-6">
      <Link href="/candidates" className="text-sm text-muted-foreground hover:underline">
        ← Semua kandidat
      </Link>
      <PageHeader
        title="Inteligensi kandidat"
        description="Gambaran lengkap tentang orang, kecocokan, dan peluangnya."
        action={
          <Button
            variant="outline"
            disabled={screen.isPending || !candidate.data}
            onClick={() =>
              screen.mutate(
                { candidateId },
                {
                  onSuccess: () => toast.success("Analisis diperbarui"),
                  onError: (error) => toast.error(errorMessage(error, "Analisis gagal")),
                },
              )
            }
          >
            <RotateCw aria-hidden />
            Jalankan ulang analisis
          </Button>
        }
      />
      {candidate.isPending && <LoadingState message="Memuat kandidat…" />}
      {candidate.isError && (
        <ErrorState
          message={errorMessage(candidate.error, "Kandidat gagal dimuat.")}
          onRetry={() => candidate.refetch()}
        />
      )}
      {candidate.data && (
        <div className="grid items-start gap-4 xl:grid-cols-3">
          <div className="flex min-w-0 flex-col gap-4">
            <Profile candidate={candidate.data} />
            <CandidateCvPanel candidate={candidate.data} />
          </div>
          <div className="flex min-w-0 flex-col gap-4">
            <Screening candidate={candidate.data} />
            <RecommendationPanel candidate={candidate.data} />
          </div>
          <LeadPanel candidate={candidate.data} />
        </div>
      )}
    </div>
  );
}

function Profile({ candidate }: { candidate: CandidateOut }) {
  const facts = [
    ["Industri", industryLabel(candidate.industry)],
    ["Pengalaman", `${candidate.years_experience} tahun`],
    ["Pendidikan", candidate.education],
    ["Email", candidate.email],
    ["Telepon", candidate.phone],
    ["Sertifikasi dipilih", candidate.certification_selected],
  ];
  return (
    <>
      <Panel title={candidate.name} description={`${candidate.position} · ${candidate.company}`}>
        <dl className="grid gap-2 text-sm">
          {facts.map(([label, value]) => (
            <div key={label} className="flex justify-between gap-3">
              <dt className="text-muted-foreground">{label}</dt>
              <dd className="text-right break-all">{value}</dd>
            </div>
          ))}
        </dl>
      </Panel>
      <Panel title="Ringkasan CV">
        <p className="text-sm whitespace-pre-line">{candidate.cv_text}</p>
        <ul className="flex flex-wrap gap-1.5" aria-label="Keahlian dan paparan">
          {candidate.screening?.skills.map((skill) => (
            <li key={skill}>
              <Badge variant="secondary">{skill}</Badge>
            </li>
          ))}
        </ul>
        <p className="text-sm text-muted-foreground">
          {candidate.screening?.managerial
            ? "Jabatan saat ini menunjukkan tanggung jawab manajerial."
            : "Belum terlihat tanggung jawab manajerial pada jabatan saat ini."}
        </p>
      </Panel>
    </>
  );
}

function Screening({ candidate }: { candidate: CandidateOut }) {
  const screening = candidate.screening;
  return (
    <Panel
      title="Hasil penyaringan AI"
      action={
        <Badge variant={screeningVariants[candidate.screening_status]}>
          {screeningLabels[candidate.screening_status]}
        </Badge>
      }
    >
      <p className="text-3xl font-semibold tabular-nums">
        {candidate.screening_score}%
        <span className="ml-2 text-sm font-normal text-muted-foreground">skor kelayakan</span>
      </p>
      {screening && (
        <>
          <p className="rounded-lg bg-secondary p-3 text-sm">{screening.reasoning}</p>
          <h3 className="text-sm font-medium">Persyaratan terpenuhi</h3>
          <ul className="text-sm">
            {screening.matched.map((item) => (
              <li key={item} className="text-success">
                ✓ {item}
              </li>
            ))}
          </ul>
          {screening.weak.length > 0 && (
            <>
              <h3 className="text-sm font-medium">Kurang atau lemah</h3>
              <ul className="text-sm">
                {screening.weak.map((item) => (
                  <li key={item} className="text-warning">
                    ! {item}
                  </li>
                ))}
              </ul>
            </>
          )}
        </>
      )}
      <p className="text-xs text-muted-foreground">{candidate.engine} · berbasis bukti profil</p>
    </Panel>
  );
}
