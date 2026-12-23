"use client";

import type { FormEvent } from "react";
import { toast } from "sonner";
import { errorMessage } from "@/shared/api/client";
import { useCreateCandidate } from "@/shared/api/generated";
import type { Certification } from "@/shared/api/generated/model";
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
  const create = useCreateCandidate();
  const saving = create.isPending;

  function submit(event: FormEvent<HTMLFormElement>) {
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
          cv_text: text("cv_text"),
        },
      },
      {
        onSuccess: () => {
          toast.success("Kandidat disaring dan diproses");
          onClose();
        },
        onError: (error) =>
          toast.error(errorMessage(error, "Kandidat gagal disimpan. Periksa isian Anda.")),
      },
    );
  }

  return (
    <Dialog open onOpenChange={(open) => !open && !saving && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
        <form onSubmit={submit} className="grid gap-4">
          <DialogHeader>
            <DialogTitle>Tambah kandidat</DialogTitle>
            <DialogDescription>
              Isi profil dan teks CV. Mesin AI akan menyaring dan mencocokkannya.
            </DialogDescription>
          </DialogHeader>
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
            <FieldLabel htmlFor="candidate-cv">Teks CV</FieldLabel>
            <Textarea
              id="candidate-cv"
              name="cv_text"
              rows={5}
              minLength={20}
              required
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
      </DialogContent>
    </Dialog>
  );
}
