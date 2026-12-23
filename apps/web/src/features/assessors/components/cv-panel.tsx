"use client";

import { useState } from "react";
import { toast } from "sonner";
import { errorMessage } from "@/shared/api/client";
import { useCreateAssessorCv, useDeleteAssessorCv } from "@/shared/api/generated";
import type { CvFileOut } from "@/shared/api/generated/model";
import { CV_ACCEPT, cvFileError, downloadCv, formatBytes } from "@/shared/lib/cv-file";
import { formatDateTime } from "@/shared/lib/format";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import { ConfirmDialog } from "@/shared/ui/confirm-dialog";
import { Field, FieldLabel } from "@/shared/ui/field";
import { Input } from "@/shared/ui/input";
import { Panel } from "@/shared/ui/panel";

export function AssessorCvPanel({ assessorId, cv }: { assessorId: string; cv: CvFileOut | null }) {
  const upload = useCreateAssessorCv();
  const remove = useDeleteAssessorCv();
  const [confirming, setConfirming] = useState(false);
  const busy = upload.isPending || remove.isPending;

  function choose(file: File | undefined) {
    if (!file) return;
    const problem = cvFileError(file);
    if (problem) {
      toast.error(problem);
      return;
    }
    upload.mutate(
      { assessorId, data: { file } },
      {
        onSuccess: () => toast.success(cv ? "CV asesor diganti" : "CV asesor diunggah"),
        onError: (error) => toast.error(errorMessage(error, "CV gagal diunggah")),
      },
    );
  }

  return (
    <Panel
      title="CV asesor"
      description="PDF, DOCX, atau TXT, maksimal 5 MB. Teks diekstrak untuk perbandingan."
      action={
        <Badge variant={cv ? "success" : "warning"}>{cv ? "CV tersedia" : "Belum ada CV"}</Badge>
      }
    >
      {cv ? (
        <>
          <dl className="grid gap-2 text-sm sm:grid-cols-[10rem_1fr]">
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
          <p className="max-h-48 overflow-y-auto whitespace-pre-line rounded-lg bg-muted p-3 text-sm">
            {cv.extracted_text}
          </p>
        </>
      ) : (
        <p className="text-sm text-muted-foreground">
          Unggah CV agar staf sertifikasi dapat membandingkannya dengan CV kandidat.
        </p>
      )}
      <Field>
        <FieldLabel htmlFor="assessor-cv">{cv ? "Ganti berkas CV" : "Unggah berkas CV"}</FieldLabel>
        <Input
          id="assessor-cv"
          type="file"
          accept={CV_ACCEPT}
          disabled={busy}
          onChange={(event) => {
            choose(event.target.files?.[0]);
            event.target.value = "";
          }}
        />
      </Field>
      {upload.isPending && <p role="status">Membaca dan mengekstrak CV…</p>}
      <div className="flex flex-wrap gap-2">
        {cv && (
          <Button
            variant="outline"
            disabled={busy}
            onClick={() =>
              downloadCv(`/api/v1/assessors/${assessorId}/cv-file`, cv.filename).catch((error) =>
                toast.error(errorMessage(error, "Berkas CV gagal diunduh.")),
              )
            }
          >
            Unduh CV
          </Button>
        )}
        {cv && (
          <Button variant="destructive" disabled={busy} onClick={() => setConfirming(true)}>
            Hapus CV
          </Button>
        )}
      </div>
      {confirming && (
        <ConfirmDialog
          title="Hapus CV asesor?"
          description="Berkas dan teks yang diekstrak akan dihapus. Anda dapat mengunggah CV baru setelahnya."
          confirmLabel="Hapus"
          pending={remove.isPending}
          onClose={() => setConfirming(false)}
          onConfirm={() =>
            remove.mutate(
              { assessorId },
              {
                onSuccess: () => {
                  toast.success("CV asesor dihapus");
                  setConfirming(false);
                },
                onError: (error) => toast.error(errorMessage(error, "CV gagal dihapus")),
              },
            )
          }
        />
      )}
    </Panel>
  );
}
