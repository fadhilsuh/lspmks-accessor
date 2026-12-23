"use client";

import { UserCheck } from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";
import { errorMessage } from "@/shared/api/client";
import { useAssignAssessor } from "@/shared/api/generated";
import type { CandidateOut, MatchOut } from "@/shared/api/generated/model";
import { Button } from "@/shared/ui/button";
import { Meter } from "@/shared/ui/meter";
import { Panel } from "@/shared/ui/panel";
import { CvComparison } from "./cv-comparison";

const DIMENSIONS = [
  ["Spesialisasi", "specialization_score", 30],
  ["Industri", "industry_score", 20],
  ["Sertifikasi", "certification_score", 20],
  ["Pengalaman", "experience_score", 10],
  ["Ketersediaan", "availability_score", 10],
  ["Kapasitas", "capacity_score", 10],
] as const;

export function MatchBreakdown({ match }: { match: MatchOut }) {
  return (
    <div className="grid gap-2">
      {DIMENSIONS.map(([label, key, max]) => (
        <Meter key={key} label={label} value={match[key]} max={max} />
      ))}
    </div>
  );
}

export function RecommendationPanel({ candidate }: { candidate: CandidateOut }) {
  const assign = useAssignAssessor();
  const [top, ...others] = candidate.matches;

  if (!top)
    return (
      <Panel title="Rekomendasi asesor">
        <p className="text-sm text-muted-foreground">
          Belum ada yang cocok. Hanya kandidat layak yang dicocokkan dengan asesor aktif yang masih
          punya kapasitas.
        </p>
      </Panel>
    );

  const assigned = candidate.assessor?.id === top.assessor_id;
  return (
    <Panel title="Rekomendasi asesor" description="Kecocokan teratas">
      <div className="flex items-start justify-between gap-3">
        <Link className="font-medium hover:underline" href={`/assessors/${top.assessor_id}`}>
          {top.assessor.name}
        </Link>
        <span className="text-2xl font-semibold tabular-nums">{top.score}%</span>
      </div>
      <p className="text-sm text-muted-foreground">{top.reasoning}</p>
      <MatchBreakdown match={top} />
      <CvComparison
        candidateId={candidate.id}
        assessorId={top.assessor_id}
        assessorName={top.assessor.name}
      />
      {candidate.assessor && candidate.assessor.id !== top.assessor_id && (
        <CvComparison
          candidateId={candidate.id}
          assessorId={candidate.assessor.id}
          assessorName={candidate.assessor.name}
        />
      )}
      <Button
        variant={assigned ? "outline" : "default"}
        disabled={assigned || assign.isPending}
        onClick={() =>
          assign.mutate(
            { candidateId: candidate.id, data: { assessor_id: top.assessor_id } },
            {
              onSuccess: () => toast.success("Asesor ditugaskan"),
              onError: (error) => toast.error(errorMessage(error, "Penugasan gagal")),
            },
          )
        }
      >
        <UserCheck aria-hidden />
        {assigned ? "Asesor sudah ditugaskan" : "Tugaskan asesor ini"}
      </Button>
      {candidate.assessor && !assigned && (
        <p className="text-xs text-muted-foreground">
          Saat ini ditugaskan: {candidate.assessor.name}
        </p>
      )}
      {others.length > 0 && (
        <>
          <h3 className="text-sm font-medium">Alternatif</h3>
          <ul className="text-sm">
            {others.slice(0, 2).map((match) => (
              <li key={match.id} className="flex justify-between gap-3">
                <Link className="hover:underline" href={`/assessors/${match.assessor_id}`}>
                  {match.assessor.name}
                </Link>
                <span className="tabular-nums">{match.score}%</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </Panel>
  );
}
