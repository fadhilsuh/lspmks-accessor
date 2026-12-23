"use client";

import { type FormEvent, useState } from "react";
import { toast } from "sonner";
import { errorMessage } from "@/shared/api/client";
import { type ItemOut, ItemStatus } from "@/shared/api/generated/model";
import { Button } from "@/shared/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/ui/dialog";
import { Field, FieldError, FieldLabel } from "@/shared/ui/field";
import { Input } from "@/shared/ui/input";
import { Textarea } from "@/shared/ui/textarea";
import { useCreateItemAndRefresh, useUpdateItemAndRefresh } from "../api";
import { itemStatusLabels } from "../types";

/** Create (no `item`) or edit an item. */
export function ItemDialog({ item, onClose }: { item?: ItemOut; onClose: () => void }) {
  const [title, setTitle] = useState(item?.title ?? "");
  const [notes, setNotes] = useState(item?.notes ?? "");
  const [status, setStatus] = useState<ItemStatus>(item?.status ?? "todo");
  const [titleError, setTitleError] = useState<string | null>(null);
  const create = useCreateItemAndRefresh();
  const update = useUpdateItemAndRefresh();
  const saving = create.isPending || update.isPending;

  function submit(event: FormEvent) {
    event.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) {
      setTitleError("Judul wajib diisi.");
      return;
    }
    const data = { title: trimmed, notes: notes.trim(), status };
    const callbacks = {
      onSuccess: () => {
        toast.success(item ? "Item diperbarui" : "Item ditambahkan");
        onClose();
      },
      onError: (error: unknown) => toast.error(errorMessage(error, "Item gagal disimpan")),
    };
    if (item) update.mutate({ itemId: item.id, data }, callbacks);
    else create.mutate({ data }, callbacks);
  }

  return (
    // While saving, the dialog cannot be closed so the result is not lost from view.
    <Dialog open onOpenChange={(open) => !open && !saving && onClose()}>
      <DialogContent showCloseButton={!saving}>
        <form onSubmit={submit} className="grid gap-4" noValidate>
          <DialogHeader>
            <DialogTitle>{item ? "Ubah item" : "Item baru"}</DialogTitle>
            <DialogDescription>
              {item ? "Perubahan langsung terlihat oleh seluruh tim." : "Tambahkan pekerjaan tim."}
            </DialogDescription>
          </DialogHeader>
          <Field data-invalid={titleError ? true : undefined}>
            <FieldLabel htmlFor="item-title">Judul</FieldLabel>
            <Input
              id="item-title"
              maxLength={200}
              value={title}
              disabled={saving}
              aria-invalid={titleError ? true : undefined}
              aria-describedby={titleError ? "item-title-error" : undefined}
              onChange={(event) => {
                setTitle(event.target.value);
                setTitleError(null);
              }}
            />
            {titleError && <FieldError id="item-title-error">{titleError}</FieldError>}
          </Field>
          <Field>
            <FieldLabel htmlFor="item-status">Status</FieldLabel>
            <select
              id="item-status"
              value={status}
              disabled={saving}
              onChange={(event) => setStatus(event.target.value as ItemStatus)}
              className="h-8 w-full rounded-lg border border-input bg-transparent px-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50"
            >
              {Object.values(ItemStatus).map((value) => (
                <option key={value} value={value}>
                  {itemStatusLabels[value]}
                </option>
              ))}
            </select>
          </Field>
          <Field>
            <FieldLabel htmlFor="item-notes">Catatan</FieldLabel>
            <Textarea
              id="item-notes"
              rows={4}
              maxLength={5000}
              value={notes}
              disabled={saving}
              onChange={(event) => setNotes(event.target.value)}
            />
          </Field>
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="outline" disabled={saving}>
                Batal
              </Button>
            </DialogClose>
            <Button type="submit" disabled={saving}>
              {saving ? "Menyimpan…" : "Simpan"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
