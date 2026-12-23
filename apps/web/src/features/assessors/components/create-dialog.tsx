"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
import { toast } from "sonner";
import { errorMessage } from "@/shared/api/client";
import {
  useCreateAssessor,
  useCreateAssessorCv,
  useCreateAssessorFromCv,
} from "@/shared/api/generated";
import { CV_ACCEPT, cvFileError } from "@/shared/lib/cv-file";
import {
  CREATE_TABS,
  type CreateTab,
  DEFAULT_CREATE_TAB,
  extractionToast,
} from "@/shared/lib/from-cv";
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
  const router = useRouter();
  const create = useCreateAssessor();
  const attach = useCreateAssessorCv();
  const fromCv = useCreateAssessorFromCv();
  const saving = create.isPending || attach.isPending || fromCv.isPending;
  const [tab, setTab] = useState<CreateTab>(DEFAULT_CREATE_TAB);
  const [cvFile, setCvFile] = useState<File>();
  const [uploadFile, setUploadFile] = useState<File>();

  function submitManual(event: FormEvent<HTMLFormElement>) {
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
            router.push(`/assessors/${created.id}`);
            return;
          }
          attach.mutate(
            { assessorId: created.id, data: { file: cvFile } },
            {
              onSuccess: () => {
                toast.success("Asesor ditambahkan dan CV disimpan");
                onClose();
                router.push(`/assessors/${created.id}`);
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

  function submitUpload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!uploadFile) {
      toast.error("Pilih berkas CV terlebih dahulu.");
      return;
    }
    const problem = cvFileError(uploadFile);
    if (problem) {
      toast.error(problem);
      return;
    }
    fromCv.mutate(
      { data: { file: uploadFile } },
      {
        onSuccess: (created) => {
          toast.success(extractionToast("assessor", created.extraction_engine));
          onClose();
          router.push(`/assessors/${created.assessor.id}`);
        },
        onError: (error) =>
          toast.error(errorMessage(error, "Asesor gagal dibuat dari CV. Coba lagi.")),
      },
    );
  }

  function chooseUpload(file: File | undefined) {
    if (!file) return;
    const problem = cvFileError(file);
    if (problem) {
      toast.error(problem);
      return;
    }
    setUploadFile(file);
  }

  return (
    <Dialog open onOpenChange={(open) => !open && !saving && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Tambah asesor</DialogTitle>
          <DialogDescription>
            Unggah CV untuk membuat asesor dalam satu langkah, atau isi profil secara manual. Impor
            Excel / CSV tetap tersedia di halaman ini.
          </DialogDescription>
        </DialogHeader>
        <div
          role="tablist"
          aria-label="Cara menambah asesor"
          className="flex gap-1 rounded-lg bg-muted p-1"
        >
          {CREATE_TABS.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={tab === item.id}
              className={`flex-1 rounded-md px-3 py-1.5 text-sm ${
                tab === item.id ? "bg-background font-medium shadow-sm" : "text-muted-foreground"
              }`}
              disabled={saving}
              onClick={() => setTab(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
        {tab === "upload" ? (
          <form onSubmit={submitUpload} className="grid gap-4">
            <Field>
              <FieldLabel htmlFor="assessor-cv-one-click">Berkas CV</FieldLabel>
              <label
                htmlFor="assessor-cv-one-click"
                className="grid cursor-pointer gap-2 rounded-lg border border-dashed border-border bg-muted/40 p-4 text-sm"
                onDragOver={(event) => event.preventDefault()}
                onDrop={(event) => {
                  event.preventDefault();
                  chooseUpload(event.dataTransfer.files[0]);
                }}
              >
                <span>Letakkan PDF, DOCX, atau TXT di sini, atau pilih berkas. Maksimal 5 MB.</span>
                <Input
                  id="assessor-cv-one-click"
                  type="file"
                  accept={CV_ACCEPT}
                  disabled={saving}
                  onChange={(event) => {
                    chooseUpload(event.target.files?.[0]);
                    event.target.value = "";
                  }}
                />
                {uploadFile && (
                  <span className="text-muted-foreground">CV dipilih: {uploadFile.name}</span>
                )}
              </label>
            </Field>
            {fromCv.isPending && <p role="status">Membaca CV dan membuat asesor…</p>}
            <DialogFooter>
              <Button type="button" variant="outline" disabled={saving} onClick={onClose}>
                Batal
              </Button>
              <Button type="submit" disabled={saving || !uploadFile}>
                {saving ? "Menyimpan…" : "Buat dari CV"}
              </Button>
            </DialogFooter>
          </form>
        ) : (
          <form onSubmit={submitManual} className="grid gap-4">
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
        )}
      </DialogContent>
    </Dialog>
  );
}
