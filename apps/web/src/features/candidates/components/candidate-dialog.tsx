"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
import { toast } from "sonner";
import { errorMessage } from "@/shared/api/client";
import {
  useCreateCandidate,
  useCreateCandidateCv,
  useCreateCandidateFromCv,
  useCreateCvExtraction,
} from "@/shared/api/generated";
import type { Certification } from "@/shared/api/generated/model";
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
import { Textarea } from "@/shared/ui/textarea";
import { certifications, industries, industryLabel } from "../types";

const TEXT_FIELDS = [
  ["name", "Nama lengkap", "text"],
  ["email", "Email", "email"],
  ["phone", "Telepon (+62)", "tel"],
  ["company", "Perusahaan", "text"],
  ["position", "Jabatan", "text"],
  ["education", "Pendidikan", "text"],
] as const;

export function CandidateDialog({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const create = useCreateCandidate();
  const extract = useCreateCvExtraction();
  const attach = useCreateCandidateCv();
  const fromCv = useCreateCandidateFromCv();
  const saving = create.isPending || extract.isPending || attach.isPending || fromCv.isPending;
  const [tab, setTab] = useState<CreateTab>(DEFAULT_CREATE_TAB);
  const [cvText, setCvText] = useState("");
  const [cvFile, setCvFile] = useState<File>();
  const [uploadFile, setUploadFile] = useState<File>();

  function submitManual(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const text = (name: string) => String(form.get(name) ?? "").trim();
    create.mutate(
      {
        data: {
          name: text("name"),
          email: text("email"),
          phone: text("phone"),
          company: text("company"),
          position: text("position"),
          education: text("education"),
          industry: text("industry"),
          years_experience: Number(form.get("years_experience")),
          certification_selected: text("certification_selected") as Certification,
          previous_training: form.get("previous_training") === "on",
          cv_text: cvText.trim() || text("cv_text"),
        },
      },
      {
        onSuccess: (created) => {
          if (!cvFile) {
            toast.success("Kandidat disaring dan diproses");
            onClose();
            router.push(`/candidates/${created.id}`);
            return;
          }
          attach.mutate(
            { candidateId: created.id, data: { file: cvFile } },
            {
              onSuccess: () => {
                toast.success("Kandidat disaring dan CV disimpan");
                onClose();
                router.push(`/candidates/${created.id}`);
              },
              onError: (error) =>
                toast.error(errorMessage(error, "Kandidat tersimpan, tetapi CV gagal diunggah")),
            },
          );
        },
        onError: (error) =>
          toast.error(errorMessage(error, "Kandidat gagal disimpan. Periksa isian Anda.")),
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
          toast.success(extractionToast("candidate", created.extraction_engine));
          onClose();
          router.push(`/candidates/${created.candidate.id}`);
        },
        onError: (error) =>
          toast.error(errorMessage(error, "Kandidat gagal dibuat dari CV. Coba lagi.")),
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
          <DialogTitle>Tambah kandidat</DialogTitle>
          <DialogDescription>
            Unggah CV untuk membuat dan menyaring kandidat dalam satu langkah, atau isi profil
            secara manual.
          </DialogDescription>
        </DialogHeader>
        <div
          role="tablist"
          aria-label="Cara menambah kandidat"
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
              <FieldLabel htmlFor="candidate-cv-one-click">Berkas CV</FieldLabel>
              <label
                htmlFor="candidate-cv-one-click"
                className="grid cursor-pointer gap-2 rounded-lg border border-dashed border-border bg-muted/40 p-4 text-sm"
                onDragOver={(event) => event.preventDefault()}
                onDrop={(event) => {
                  event.preventDefault();
                  chooseUpload(event.dataTransfer.files[0]);
                }}
              >
                <span>Letakkan PDF, DOCX, atau TXT di sini, atau pilih berkas. Maksimal 5 MB.</span>
                <Input
                  id="candidate-cv-one-click"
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
            {fromCv.isPending && (
              <p role="status">Membaca CV, membuat kandidat, lalu menyaring dan mencocokkan…</p>
            )}
            <DialogFooter>
              <Button type="button" variant="outline" disabled={saving} onClick={onClose}>
                Batal
              </Button>
              <Button type="submit" disabled={saving || !uploadFile}>
                {saving ? "Memproses…" : "Buat & saring"}
              </Button>
            </DialogFooter>
          </form>
        ) : (
          <form onSubmit={submitManual} className="grid gap-4">
            <div className="grid gap-3 sm:grid-cols-2">
              {TEXT_FIELDS.map(([name, label, type]) => (
                <Field key={name}>
                  <FieldLabel htmlFor={`candidate-${name}`}>{label}</FieldLabel>
                  <Input id={`candidate-${name}`} name={name} type={type} required minLength={2} />
                </Field>
              ))}
              <Field>
                <FieldLabel htmlFor="candidate-industry">Industri</FieldLabel>
                <NativeSelect id="candidate-industry" name="industry">
                  {industries.map((value) => (
                    <option key={value} value={value}>
                      {industryLabel(value)}
                    </option>
                  ))}
                </NativeSelect>
              </Field>
              <Field>
                <FieldLabel htmlFor="candidate-years">Lama pengalaman (tahun)</FieldLabel>
                <Input
                  id="candidate-years"
                  name="years_experience"
                  type="number"
                  min={0}
                  max={60}
                  required
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="candidate-certification">Sertifikasi</FieldLabel>
                <NativeSelect id="candidate-certification" name="certification_selected">
                  {certifications.map((value) => (
                    <option key={value}>{value}</option>
                  ))}
                </NativeSelect>
              </Field>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" name="previous_training" className="accent-primary" />
                Pernah mengikuti sertifikasi / pelatihan
              </label>
            </div>
            <Field>
              <FieldLabel htmlFor="candidate-cv-upload">Unggah berkas CV (opsional)</FieldLabel>
              <Input
                id="candidate-cv-upload"
                type="file"
                accept={CV_ACCEPT}
                disabled={saving}
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  event.target.value = "";
                  if (!file) return;
                  const problem = cvFileError(file);
                  if (problem) {
                    toast.error(problem);
                    return;
                  }
                  extract.mutate(
                    { data: { file } },
                    {
                      onSuccess: (result) => {
                        setCvFile(file);
                        setCvText(result.text);
                        toast.success("Teks CV diekstrak. Tinjau sebelum menyimpan.");
                      },
                      onError: (error) => toast.error(errorMessage(error, "CV gagal dibaca")),
                    },
                  );
                }}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="candidate-cv">Teks CV</FieldLabel>
              <Textarea
                id="candidate-cv"
                name="cv_text"
                rows={5}
                minLength={20}
                required
                value={cvText}
                onChange={(event) => setCvText(event.target.value)}
                placeholder="Tempel pengalaman, keahlian, dan kualifikasi kandidat…"
              />
            </Field>
            <DialogFooter>
              <Button type="button" variant="outline" disabled={saving} onClick={onClose}>
                Batal
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? "Memproses…" : "Simpan & saring"}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
