"use client";

import { MessageCircle, Plus } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { leadStatusLabels } from "@/features/leads/types";
import { errorMessage } from "@/shared/api/client";
import { useGetMe, useHandoffLead } from "@/shared/api/generated";
import type { CandidateOut } from "@/shared/api/generated/model";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import { Meter } from "@/shared/ui/meter";
import { Panel } from "@/shared/ui/panel";
import { potentialLabels, potentialVariants } from "../types";
import { LeadDialog } from "./lead-dialog";

export function LeadPanel({ candidate }: { candidate: CandidateOut }) {
  const [creating, setCreating] = useState(false);
  const handoff = useHandoffLead();
  const role = useGetMe().data?.user.role;
  const score = candidate.lead_score;
  const lead = candidate.lead;
  if (!score) return null;

  return (
    <Panel
      title="Potensi bisnis"
      action={
        <Badge variant={potentialVariants[score.potential]}>
          {potentialLabels[score.potential]}
        </Badge>
      }
    >
      <p className="text-3xl font-semibold tabular-nums">
        {score.score}
        <span className="ml-2 text-sm font-normal text-muted-foreground">dari 100</span>
      </p>
      <div className="grid gap-2">
        {score.breakdown.map((part) => (
          <Meter key={part.label} label={part.label} value={part.points} max={part.max} />
        ))}
      </div>
      <p className="rounded-lg bg-secondary p-3 text-sm">{score.summary}</p>
      <h3 className="text-sm font-medium">Pelatihan lanjutan yang disarankan</h3>
      <ol className="list-inside list-decimal text-sm">
        {score.programs.map((program) => (
          <li key={program}>{program}</li>
        ))}
      </ol>
      {lead ? (
        <p className="text-sm">
          Lead marketing sudah dibuat · <strong>{leadStatusLabels[lead.status]}</strong>
        </p>
      ) : (
        <Button
          disabled={candidate.screening_status !== "eligible"}
          onClick={() => setCreating(true)}
        >
          <Plus aria-hidden />
          Buat lead marketing
        </Button>
      )}
      {lead && (lead.status === "new" || lead.status === "ai_qualified") && (
        <Button
          variant="outline"
          disabled={handoff.isPending}
          onClick={() =>
            handoff.mutate(
              { candidateId: candidate.id },
              {
                onSuccess: () => toast.success("Lead diteruskan ke marketing"),
                onError: (error) => toast.error(errorMessage(error, "Penyerahan gagal")),
              },
            )
          }
        >
          Teruskan ke marketing
        </Button>
      )}
      {lead && role !== "certification" && (
        <Button variant="outline" asChild>
          <Link href={`/leads?lead=${lead.id}`}>
            <MessageCircle aria-hidden />
            Hubungi kandidat
          </Link>
        </Button>
      )}
      <p className="text-xs text-muted-foreground">
        Setiap komunikasi Anda tinjau dan setujui sendiri.
      </p>
      {creating && <LeadDialog candidateId={candidate.id} onClose={() => setCreating(false)} />}
    </Panel>
  );
}
