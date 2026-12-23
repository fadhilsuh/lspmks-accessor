"use client";

import { toast } from "sonner";
import { errorMessage } from "@/shared/api/client";
import type { ItemOut } from "@/shared/api/generated/model";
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
import { useDeleteItemAndRefresh } from "../api";

export function DeleteItemDialog({ item, onClose }: { item: ItemOut; onClose: () => void }) {
  const remove = useDeleteItemAndRefresh();

  function confirm() {
    remove.mutate(
      { itemId: item.id },
      {
        onSuccess: () => {
          toast.success("Item dihapus");
          onClose();
        },
        onError: (error) => toast.error(errorMessage(error, "Item gagal dihapus")),
      },
    );
  }

  return (
    <Dialog open onOpenChange={(open) => !open && !remove.isPending && onClose()}>
      <DialogContent showCloseButton={!remove.isPending}>
        <DialogHeader>
          <DialogTitle>Hapus item ini?</DialogTitle>
          <DialogDescription>
            “{item.title}” akan dihapus permanen dan tidak bisa dikembalikan.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose asChild>
            <Button type="button" variant="outline" disabled={remove.isPending}>
              Batal
            </Button>
          </DialogClose>
          <Button variant="destructive" onClick={confirm} disabled={remove.isPending}>
            {remove.isPending ? "Menghapus…" : "Hapus"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
