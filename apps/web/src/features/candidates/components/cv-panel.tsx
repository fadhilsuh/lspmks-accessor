"use client";

import { useState } from "react";
import { toast } from "sonner";
import { errorMessage } from "@/shared/api/client";
import { useCreateCandidateCv, useDeleteCandidateCv } from "@/shared/api/generated";
import type { CandidateOut } from "@/shared/api/generated/model";
import { CV_ACCEPT, cvFileError, downloadCv, formatBytes } from "@/shared/lib/cv-file";
import { formatDateTime } from "@/shared/lib/format";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import { ConfirmDialog } from "@/shared/ui/confirm-dialog";
import { Field, FieldLabel } from "@/shared/ui/field";
import { Input } from "@/shared/ui/input";
import { Panel } from "@/shared/ui/panel";

export function CandidateCvPanel({ candidate }: { candidate: CandidateOut }) {
  const upload = useCreateCandidateCv();
  const remove = useDeleteCandidateCv();
  const [confirming, setConfirming] = useState(false);
  const cv = candidate.cv_file;
  const busy = upload.isPending || remove.isPending;

  function choose(file: File | undefined) {
    if (!file) return;
    const problem = cvFileError(file);
    if (problem) {
      toast.error(problem);
      return;
    }
    upload.mutate(
      { candidateId: candidate.id, data: { file } },
      {
        onSuccess: () => toast.success("CV kandidat diproses dan disaring ulang"),
        onError: (error) => toast.error(errorMessage(error, "CV gagal diunggah")),
      },
    );
  }

  return (
    <Panel
      title="Berkas CV"
      description="Unggah PDF, DOCX, atau TXT. Teks hasil ekstraksi menggantikan ringkasan CV."
      action={
        <Badge variant={cv ? "success" : "outline"}>
          {cv ? "Berkas tersimpan" : "Teks tempel"}
        </Badge>
      }
    >
      {cv ? (
        <dl className="grid gap-2 text-sm sm:grid-cols-[8rem_1fr]">
          <dt className="text-muted-foreground">Berkas</dt>
          <dd className="break-all">{cv.filename}</dd>
          <dt className="text-muted-foreground">Ukuran</dt>
          <dd>{formatBytes(cv.size_bytes)}</dd>
          <dt className="text-muted-foreground">Diunggah</dt>
          <dd>
            {formatDateTime(cv.uploaded_at)}
            {cv.uploaded_by_name ? ` · ${cv.uploaded_by_name}` : ""}
          </dd>
        </dl>
      ) : (
        <p className="text-sm text-muted-foreground">
          CV saat ini berasal dari teks yang ditempel. Anda dapat mengunggah berkas untuk
          mengekstrak teks baru.
        </p>
      )}
      <Field>
        <FieldLabel htmlFor="candidate-cv-file">
          {cv ? "Ganti berkas CV" : "Unggah berkas CV"}
        </FieldLabel>
        <Input
          id="candidate-cv-file"
          type="file"
          accept={CV_ACCEPT}
          disabled={busy}
          onChange={(event) => {
            choose(event.target.files?.[0]);
            event.target.value = "";
          }}
        />
      </Field>
      {upload.isPending && <p role="status">Membaca CV dan menjalankan penyaringan…</p>}
      <div className="flex flex-wrap gap-2">
        {cv && (
          <Button
            variant="outline"
            disabled={busy}
            onClick={() =>
              downloadCv(`/api/v1/candidates/${candidate.id}/cv-file`, cv.filename).catch((error) =>
                toast.error(errorMessage(error, "Berkas CV gagal diunduh.")),
              )
            }
          >
            Unduh CV
          </Button>
        )}
        {cv && (
          <Button variant="destructive" disabled={busy} onClick={() => setConfirming(true)}>
            Hapus berkas
          </Button>
        )}
      </div>
      {confirming && (
        <ConfirmDialog
          title="Hapus berkas CV kandidat?"
          description="Berkas dihapus. Teks CV yang sudah diekstrak tetap dipakai untuk penyaringan."
          confirmLabel="Hapus"
          pending={remove.isPending}
          onClose={() => setConfirming(false)}
          onConfirm={() =>
            remove.mutate(
              { candidateId: candidate.id },
              {
                onSuccess: () => {
                  toast.success("Berkas CV dihapus");
                  setConfirming(false);
                },
                onError: (error) => toast.error(errorMessage(error, "Berkas gagal dihapus")),
              },
            )
          }
        />
      )}
    </Panel>
  );
}
