"use client";

import { type FormEvent, useState } from "react";
import { toast } from "sonner";
import { activityLabels } from "@/features/activity/types";
import { errorMessage } from "@/shared/api/client";
import {
  useApproveMessageAction,
  useCreateMessageAction,
  useUpdateLead,
} from "@/shared/api/generated";
import type { ActionOut, Channel, LeadOut, LeadStatus } from "@/shared/api/generated/model";
import { formatDateTime } from "@/shared/lib/format";
import { Button } from "@/shared/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/shared/ui/dialog";
import { Field, FieldLabel } from "@/shared/ui/field";
import { Input } from "@/shared/ui/input";
import { NativeSelect } from "@/shared/ui/native-select";
import { Textarea } from "@/shared/ui/textarea";
import { channelLabels, channels, leadStatuses, leadStatusLabels } from "../types";

export function LeadSheet({ lead, onClose }: { lead: LeadOut; onClose: () => void }) {
  const { candidate } = lead;
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{candidate.name}</DialogTitle>
          <DialogDescription>
            {candidate.position} · {candidate.company}
          </DialogDescription>
        </DialogHeader>
        <p className="text-sm break-words">
          {candidate.email} · {candidate.phone}
        </p>
        <p className="rounded-lg bg-secondary p-3 text-sm">{candidate.summary}</p>
        {lead.last_activity && (
          <p className="text-xs text-muted-foreground">
            Terakhir: {activityLabels[lead.last_activity.action]} ·{" "}
            {formatDateTime(lead.last_activity.created_at)}
          </p>
        )}
        <Pipeline lead={lead} />
        <Composer lead={lead} />
      </DialogContent>
    </Dialog>
  );
}

function Pipeline({ lead }: { lead: LeadOut }) {
  const update = useUpdateLead();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    update.mutate(
      {
        leadId: lead.id,
        data: {
          status: form.get("status") as LeadStatus,
          assigned_to: String(form.get("assigned_to")),
        },
      },
      {
        onSuccess: () => toast.success("Lead diperbarui"),
        onError: (error) => toast.error(errorMessage(error, "Lead gagal diperbarui")),
      },
    );
  }

  return (
    // Remounts when a delivery moves the lead, so the select shows the new stage.
    <form key={lead.status} onSubmit={submit} className="grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
      <Field>
        <FieldLabel htmlFor="lead-status">Tahap</FieldLabel>
        <NativeSelect id="lead-status" name="status" defaultValue={lead.status}>
          {leadStatuses.map((value) => (
            <option key={value} value={value}>
              {leadStatusLabels[value]}
            </option>
          ))}
        </NativeSelect>
      </Field>
      <Field>
        <FieldLabel htmlFor="lead-owner">Penanggung jawab</FieldLabel>
        <Input id="lead-owner" name="assigned_to" maxLength={160} defaultValue={lead.assigned_to} />
      </Field>
      <Button type="submit" variant="outline" className="self-end" disabled={update.isPending}>
        Simpan
      </Button>
    </form>
  );
}

/** Two steps on purpose: review the exact text, then approve its delivery. */
function Composer({ lead }: { lead: LeadOut }) {
  const propose = useCreateMessageAction();
  const approve = useApproveMessageAction();
  const [channel, setChannel] = useState<Channel>(lead.channel);
  const [message, setMessage] = useState(lead.suggested_message);
  const [proposal, setProposal] = useState<ActionOut>();

  if (proposal)
    return (
      <div className="flex flex-col gap-3 rounded-lg border p-3">
        <h3 className="font-medium">Tinjau sebelum mengirim</h3>
        <p className="text-sm text-muted-foreground">
          {channelLabels[proposal.channel]} ke {proposal.recipient} · pengiriman simulasi
        </p>
        <p className="text-sm whitespace-pre-line">{proposal.message}</p>
        <div className="flex justify-end gap-2">
          <Button
            variant="outline"
            disabled={approve.isPending}
            onClick={() => setProposal(undefined)}
          >
            Ubah
          </Button>
          <Button
            disabled={approve.isPending}
            onClick={() =>
              approve.mutate(
                { actionId: proposal.id },
                {
                  onSuccess: (result) => {
                    if (result.state === "completed") toast.success("Pesan terkirim (simulasi)");
                    else toast.error("Pengiriman gagal");
                    setProposal(undefined);
                  },
                  onError: (error) => toast.error(errorMessage(error, "Pengiriman gagal")),
                },
              )
            }
          >
            {approve.isPending ? "Mengirim…" : "Setujui & kirim"}
          </Button>
        </div>
      </div>
    );

  return (
    <div className="flex flex-col gap-3 border-t pt-3">
      <Field>
        <FieldLabel htmlFor="message-channel">Kanal</FieldLabel>
        <NativeSelect
          id="message-channel"
          value={channel}
          onChange={(event) => setChannel(event.target.value as Channel)}
        >
          {channels.map((value) => (
            <option key={value} value={value}>
              {channelLabels[value]}
            </option>
          ))}
        </NativeSelect>
      </Field>
      <Field>
        <FieldLabel htmlFor="message-text">Pesan</FieldLabel>
        <Textarea
          id="message-text"
          rows={7}
          maxLength={5000}
          value={message}
          onChange={(event) => setMessage(event.target.value)}
        />
      </Field>
      <Button
        disabled={propose.isPending || message.trim().length < 10}
        onClick={() =>
          propose.mutate(
            { data: { lead_id: lead.id, channel, message } },
            {
              onSuccess: setProposal,
              onError: (error) => toast.error(errorMessage(error, "Pesan gagal disiapkan")),
            },
          )
        }
      >
        Tinjau pesan
      </Button>
    </div>
  );
}
