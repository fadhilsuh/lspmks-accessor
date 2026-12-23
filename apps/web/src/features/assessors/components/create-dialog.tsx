"use client";

import { type FormEvent, useState } from "react";
import { toast } from "sonner";
import { errorMessage } from "@/shared/api/client";
import { useCreateAssessor, useCreateAssessorCv } from "@/shared/api/generated";
import { CV_ACCEPT, cvFileError } from "@/shared/lib/cv-file";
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
import { assessorCreateError, assessorCreatePayload } from "../create";
import { assessorFieldLabels, availabilities, availabilityLabels } from "../types";

const TEXT_FIELDS = [
  "name",
  "email",
  "phone",
  "specialization",
  "industry_expertise",
  "certifications",
  "location",
] as const;

export function CreateAssessorDialog({ onClose }: { onClose: () => void }) {
  const create = useCreateAssessor();
  const attach = useCreateAssessorCv();
  const saving = create.isPending || attach.isPending;
  const [cvFile, setCvFile] = useState<File>();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const payload = assessorCreatePayload(new FormData(event.currentTarget));
    const problem = assessorCreateError(payload, cvFile);
    if (problem) {
      toast.error(problem);
      return;
    }
    create.mutate(
      { data: payload },
      {
        onSuccess: (created) => {
          if (!cvFile) {
            toast.success("Asesor ditambahkan");
            onClose();
            return;
          }
          attach.mutate(
            { assessorId: created.id, data: { file: cvFile } },
            {
              onSuccess: () => {
                toast.success("Asesor ditambahkan dan CV disimpan");
                onClose();
              },
              onError: (error) =>
                toast.error(errorMessage(error, "Asesor tersimpan, tetapi CV gagal diunggah")),
            },
          );
        },
        onError: (error) =>
          toast.error(errorMessage(error, "Asesor gagal disimpan. Periksa isian Anda.")),
      },
    );
  }

  return (
    <Dialog open onOpenChange={(open) => !open && !saving && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
        <form onSubmit={submit} className="grid gap-4">
          <DialogHeader>
            <DialogTitle>Tambah asesor</DialogTitle>
            <DialogDescription>
              Isi profil asesor. Anda dapat mengunggah CV PDF, DOCX, atau TXT sekaligus.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-3 sm:grid-cols-2">
            {TEXT_FIELDS.map((name) => (
              <Field key={name}>
                <FieldLabel htmlFor={`create-assessor-${name}`}>
                  {assessorFieldLabels[name]}
                </FieldLabel>
                <Input
                  id={`create-assessor-${name}`}
                  name={name}
                  type={name === "email" ? "email" : name === "phone" ? "tel" : "text"}
                  required
                  minLength={2}
                />
              </Field>
            ))}
            {(["years_experience", "max_candidates"] as const).map((name) => (
              <Field key={name}>
                <FieldLabel htmlFor={`create-assessor-${name}`}>
                  {assessorFieldLabels[name]}
                </FieldLabel>
                <Input
                  id={`create-assessor-${name}`}
                  name={name}
                  type="number"
                  min={name === "max_candidates" ? 1 : 0}
                  max={name === "max_candidates" ? 1000 : 60}
                  required
                  defaultValue={name === "max_candidates" ? 10 : 0}
                />
              </Field>
            ))}
            <Field>
              <FieldLabel htmlFor="create-assessor-availability">Ketersediaan</FieldLabel>
              <NativeSelect
                id="create-assessor-availability"
                name="availability"
                defaultValue="available"
              >
                {availabilities.map((value) => (
                  <option key={value} value={value}>
                    {availabilityLabels[value]}
                  </option>
                ))}
              </NativeSelect>
            </Field>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="active" className="accent-primary" defaultChecked />
              Aktif
            </label>
          </div>
          <Field>
            <FieldLabel htmlFor="create-assessor-cv">Unggah berkas CV (opsional)</FieldLabel>
            <Input
              id="create-assessor-cv"
              type="file"
              accept={CV_ACCEPT}
              disabled={saving}
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                if (!file) {
                  setCvFile(undefined);
                  return;
                }
                const problem = cvFileError(file);
                if (problem) {
                  toast.error(problem);
                  setCvFile(undefined);
                  return;
                }
                setCvFile(file);
              }}
            />
            {cvFile && <p className="text-xs text-muted-foreground">CV dipilih: {cvFile.name}</p>}
          </Field>
          <DialogFooter>
            <Button type="button" variant="outline" disabled={saving} onClick={onClose}>
              Batal
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Menyimpan…" : "Simpan"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
