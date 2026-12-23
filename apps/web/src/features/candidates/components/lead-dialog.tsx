"use client";

import { type FormEvent, useEffect } from "react";
import { toast } from "sonner";
import { channelLabels, channels } from "@/features/leads/types";
import { errorMessage } from "@/shared/api/client";
import { useCreateLead, usePreviewLead } from "@/shared/api/generated";
import type { Channel } from "@/shared/api/generated/model";
import { Button } from "@/shared/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/ui/dialog";
import { Field, FieldLabel } from "@/shared/ui/field";
import { Input } from "@/shared/ui/input";
import { NativeSelect } from "@/shared/ui/native-select";
import { ErrorState, LoadingState } from "@/shared/ui/query-state";
import { Textarea } from "@/shared/ui/textarea";

export function LeadDialog({ candidateId, onClose }: { candidateId: string; onClose: () => void }) {
  const preview = usePreviewLead();
  const create = useCreateLead();
  const { mutate: load } = preview;
  useEffect(() => load({ candidateId }), [load, candidateId]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const button = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    create.mutate(
      {
        data: {
          candidate_id: candidateId,
          recommended_program: String(form.get("recommended_program")),
          channel: form.get("channel") as Channel,
          suggested_message: String(form.get("suggested_message")),
          send_to_marketing: button?.value === "marketing",
        },
      },
      {
        onSuccess: () => {
          toast.success("Lead marketing dibuat");
          onClose();
        },
        onError: (error) => toast.error(errorMessage(error, "Lead gagal dibuat")),
      },
    );
  }

  return (
    <Dialog open onOpenChange={(open) => !open && !create.isPending && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Buat lead marketing</DialogTitle>
          <DialogDescription>
            Menyimpan draf saja. Pesan ditinjau dan disetujui secara terpisah.
          </DialogDescription>
        </DialogHeader>
        {preview.isError && (
          <ErrorState
            message={errorMessage(preview.error, "Saran gagal dimuat.")}
            onRetry={() => load({ candidateId })}
          />
        )}
        {!preview.data && !preview.isError && <LoadingState message="Menyiapkan saran…" />}
        {preview.data && (
          <form onSubmit={submit} className="grid gap-4">
            <Field>
              <FieldLabel htmlFor="lead-program">Program rekomendasi</FieldLabel>
              <Input
                id="lead-program"
                name="recommended_program"
                required
                minLength={2}
                defaultValue={preview.data.programs[0]}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="lead-channel">Kanal</FieldLabel>
              <NativeSelect id="lead-channel" name="channel">
                {channels.map((value) => (
                  <option key={value} value={value}>
                    {channelLabels[value]}
                  </option>
                ))}
              </NativeSelect>
            </Field>
            <Field>
              <FieldLabel htmlFor="lead-message">Pesan yang disarankan</FieldLabel>
              <Textarea
                id="lead-message"
                name="suggested_message"
                rows={8}
                maxLength={5000}
                defaultValue={preview.data.suggested_message}
              />
            </Field>
            <DialogFooter>
              <Button type="button" variant="ghost" disabled={create.isPending} onClick={onClose}>
                Batal
              </Button>
              <Button type="submit" variant="outline" value="only" disabled={create.isPending}>
                Buat lead saja
              </Button>
              <Button type="submit" value="marketing" disabled={create.isPending}>
                Buat & teruskan ke marketing
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
