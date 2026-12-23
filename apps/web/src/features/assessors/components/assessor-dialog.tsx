"use client";

import type { FormEvent } from "react";
import { toast } from "sonner";
import { errorMessage } from "@/shared/api/client";
import { useUpdateAssessor } from "@/shared/api/generated";
import type { AssessorAvailability, AssessorOut } from "@/shared/api/generated/model";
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

export function AssessorDialog({
  assessor,
  onClose,
}: {
  assessor: AssessorOut;
  onClose: () => void;
}) {
  const update = useUpdateAssessor();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const text = (name: string) => String(form.get(name) ?? "").trim();
    update.mutate(
      {
        assessorId: assessor.id,
        data: {
          name: text("name"),
          email: text("email"),
          phone: text("phone"),
          specialization: text("specialization"),
          industry_expertise: text("industry_expertise"),
          certifications: text("certifications"),
          location: text("location"),
          years_experience: Number(form.get("years_experience")),
          max_candidates: Number(form.get("max_candidates")),
          availability: text("availability") as AssessorAvailability,
          active: form.get("active") === "on",
        },
      },
      {
        onSuccess: () => {
          toast.success("Data asesor diperbarui");
          onClose();
        },
        onError: (error) => toast.error(errorMessage(error, "Data gagal disimpan")),
      },
    );
  }

  return (
    <Dialog open onOpenChange={(open) => !open && !update.isPending && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
        <form onSubmit={submit} className="grid gap-4">
          <DialogHeader>
            <DialogTitle>Ubah data asesor</DialogTitle>
            <DialogDescription>Perubahan menandai pencocokan lama sebagai usang.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-3 sm:grid-cols-2">
            {TEXT_FIELDS.map((name) => (
              <Field key={name}>
                <FieldLabel htmlFor={`assessor-${name}`}>{assessorFieldLabels[name]}</FieldLabel>
                <Input
                  id={`assessor-${name}`}
                  name={name}
                  type={name === "email" ? "email" : "text"}
                  required
                  defaultValue={assessor[name]}
                />
              </Field>
            ))}
            {(["years_experience", "max_candidates"] as const).map((name) => (
              <Field key={name}>
                <FieldLabel htmlFor={`assessor-${name}`}>{assessorFieldLabels[name]}</FieldLabel>
                <Input
                  id={`assessor-${name}`}
                  name={name}
                  type="number"
                  min={name === "max_candidates" ? 1 : 0}
                  required
                  defaultValue={assessor[name]}
                />
              </Field>
            ))}
            <Field>
              <FieldLabel htmlFor="assessor-availability">Ketersediaan</FieldLabel>
              <NativeSelect
                id="assessor-availability"
                name="availability"
                defaultValue={assessor.availability}
              >
                {availabilities.map((value) => (
                  <option key={value} value={value}>
                    {availabilityLabels[value]}
                  </option>
                ))}
              </NativeSelect>
            </Field>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                name="active"
                className="accent-primary"
                defaultChecked={assessor.active}
              />
              Aktif
            </label>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" disabled={update.isPending} onClick={onClose}>
              Batal
            </Button>
            <Button type="submit" disabled={update.isPending}>
              {update.isPending ? "Menyimpan…" : "Simpan"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
