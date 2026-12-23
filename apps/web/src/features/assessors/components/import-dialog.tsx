"use client";

import { useState } from "react";
import { toast } from "sonner";
import { errorMessage } from "@/shared/api/client";
import {
  useConfirmAssessorImport,
  useCreateAssessorImport,
  useValidateAssessorImport,
} from "@/shared/api/generated";
import type { AssessorImportOut, ImportValidationOut } from "@/shared/api/generated/model";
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
import { Stat } from "@/shared/ui/stat";
import { Table } from "@/shared/ui/table";
import { guessMapping } from "../mapping";
import { assessorFieldLabels } from "../types";

/** Upload -> map columns -> validate -> confirm. Nothing is saved before the last step. */
export function ImportDialog({ onClose }: { onClose: () => void }) {
  const upload = useCreateAssessorImport();
  const validate = useValidateAssessorImport();
  const confirm = useConfirmAssessorImport();
  const [batch, setBatch] = useState<AssessorImportOut>();
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [report, setReport] = useState<ImportValidationOut>();
  const busy = upload.isPending || validate.isPending || confirm.isPending;
  const failed = (error: unknown) => toast.error(errorMessage(error, "Impor gagal"));

  function choose(file: File | undefined) {
    if (!file) return;
    upload.mutate(
      { data: { file } },
      {
        onSuccess: (result) => {
          setBatch(result);
          setMapping(guessMapping(result.fields, result.headers));
          setReport(undefined);
        },
        onError: failed,
      },
    );
  }

  const chosen = () => Object.fromEntries(Object.entries(mapping).filter(([, value]) => value));

  return (
    <Dialog open onOpenChange={(open) => !open && !busy && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>Impor database asesor</DialogTitle>
          <DialogDescription>
            File XLSX atau CSV, maksimal 5 MB dan 1.000 baris. Data baru disimpan setelah
            konfirmasi.
          </DialogDescription>
        </DialogHeader>
        <Field>
          <FieldLabel htmlFor="import-file">File</FieldLabel>
          <Input
            id="import-file"
            type="file"
            accept=".xlsx,.csv"
            disabled={busy}
            onChange={(event) => choose(event.target.files?.[0])}
          />
        </Field>
        {upload.isPending && <p role="status">Membaca file…</p>}
        {batch && (
          <>
            <h3 className="font-medium">Petakan kolom</h3>
            <div className="grid gap-3 sm:grid-cols-2">
              {batch.fields.map((field) => (
                <Field key={field}>
                  <FieldLabel htmlFor={`map-${field}`}>
                    {assessorFieldLabels[field] ?? field}
                  </FieldLabel>
                  <NativeSelect
                    id={`map-${field}`}
                    value={mapping[field] ?? ""}
                    onChange={(event) => {
                      setMapping({ ...mapping, [field]: event.target.value });
                      setReport(undefined);
                    }}
                  >
                    <option value="">Tidak dipetakan</option>
                    {batch.headers.map((header) => (
                      <option key={header}>{header}</option>
                    ))}
                  </NativeSelect>
                </Field>
              ))}
            </div>
            <h3 className="font-medium">Pratinjau ({batch.row_count} baris)</h3>
            <Table columns={batch.headers}>
              {batch.preview.map((row, index) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: preview rows never reorder
                <tr key={index}>
                  {batch.headers.map((header) => (
                    <td key={header}>{String(row[header] ?? "")}</td>
                  ))}
                </tr>
              ))}
            </Table>
          </>
        )}
        {report && (
          <div role="status" className="flex flex-col gap-3">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Stat label="Baris terbaca" value={report.rows_detected} />
              <Stat label="Valid" value={report.valid_rows} />
              <Stat label="Tidak valid" value={report.invalid_rows} />
              <Stat label="Duplikat" value={report.duplicates} />
            </div>
            {report.errors.length > 0 && (
              <ul className="max-h-40 overflow-y-auto text-sm text-destructive">
                {report.errors.map((error) => (
                  <li key={error.row}>
                    Baris {error.row}: {error.message}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
        <DialogFooter>
          <Button variant="ghost" disabled={busy} onClick={onClose}>
            Batal
          </Button>
          {batch && (
            <Button
              variant="outline"
              disabled={busy}
              onClick={() =>
                validate.mutate(
                  { importId: batch.id, data: { mapping: chosen() } },
                  { onSuccess: setReport, onError: failed },
                )
              }
            >
              {validate.isPending ? "Memeriksa…" : "Validasi"}
            </Button>
          )}
          {batch && (
            <Button
              disabled={busy || !report || report.errors.length > 0 || !report.valid_rows}
              onClick={() =>
                confirm.mutate(
                  { importId: batch.id, data: { mapping: chosen() } },
                  {
                    onSuccess: (result) => {
                      toast.success(`${result.imported} asesor diimpor`);
                      onClose();
                    },
                    onError: failed,
                  },
                )
              }
            >
              Konfirmasi impor
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
