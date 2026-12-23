"use client";

import { useState } from "react";
import { errorMessage } from "@/shared/api/client";
import { useCreateCvComparison } from "@/shared/api/generated";
import type { CvComparisonOut } from "@/shared/api/generated/model";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import { ErrorState } from "@/shared/ui/query-state";

export function CvComparison({
  candidateId,
  assessorId,
  assessorName,
}: {
  candidateId: string;
  assessorId: string;
  assessorName: string;
}) {
  const compare = useCreateCvComparison();
  const [result, setResult] = useState<CvComparisonOut>();

  return (
    <div className="grid gap-3 rounded-lg border p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-medium">Perbandingan CV · {assessorName}</p>
        <Button
          size="sm"
          variant="outline"
          disabled={compare.isPending}
          onClick={() =>
            compare.mutate(
              { candidateId, data: { assessor_id: assessorId } },
              {
                onSuccess: setResult,
                onError: () => setResult(undefined),
              },
            )
          }
        >
          {compare.isPending ? "Membandingkan…" : result ? "Bandingkan ulang" : "Bandingkan CV"}
        </Button>
      </div>
      {compare.isError && (
        <ErrorState
          title="Perbandingan gagal"
          message={errorMessage(compare.error, "CV gagal dibandingkan.")}
          onRetry={() =>
            compare.mutate(
              { candidateId, data: { assessor_id: assessorId } },
              { onSuccess: setResult },
            )
          }
        />
      )}
      {result && <ComparisonResult result={result} />}
    </div>
  );
}

function ComparisonResult({ result }: { result: CvComparisonOut }) {
  return (
    <div className="grid gap-2 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-2xl font-semibold tabular-nums">{result.score}%</span>
        <Badge variant={result.scheme_match ? "success" : "warning"}>
          {result.scheme_match ? "Skema sesuai" : "Skema belum sesuai"}
        </Badge>
        {!result.assessor_has_cv && <Badge variant="warning">CV asesor belum diunggah</Badge>}
      </div>
      <p className="rounded-lg bg-secondary p-3">{result.explanation}</p>
      {!result.explanation.includes(result.experience_summary) && (
        <p className="text-muted-foreground">{result.experience_summary}</p>
      )}
      {result.competency_overlap.length > 0 && (
        <>
          <h3 className="font-medium">Kompetensi yang beririsan</h3>
          <ul className="flex flex-wrap gap-1.5">
            {result.competency_overlap.map((item) => (
              <li key={item}>
                <Badge variant="secondary">{item}</Badge>
              </li>
            ))}
          </ul>
        </>
      )}
      {result.gaps.length > 0 && (
        <>
          <h3 className="font-medium">Celah</h3>
          <ul>
            {result.gaps.map((item) => (
              <li key={item} className="text-warning">
                ! {item}
              </li>
            ))}
          </ul>
        </>
      )}
      <p className="text-xs text-muted-foreground">
        {result.engine}
        {result.engine !== "Dibantu OpenAI"
          ? " · perbandingan aturan, tanpa atau sebagai cadangan model"
          : ""}
      </p>
    </div>
  );
}
