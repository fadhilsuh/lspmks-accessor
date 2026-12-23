"use client";

import { Check, Copy } from "lucide-react";
import { type FormEvent, useState } from "react";
import { toast } from "sonner";
import { errorMessage } from "@/shared/api/client";
import { useCreateInvite } from "@/shared/api/generated";
import type { InviteOut, UserRole } from "@/shared/api/generated/model";
import { formatDateTime } from "@/shared/lib/format";
import { Alert, AlertDescription, AlertTitle } from "@/shared/ui/alert";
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
import { Field, FieldLabel } from "@/shared/ui/field";
import { Input } from "@/shared/ui/input";
import { invitableRoles } from "../rules";
import { roleLabels } from "../types";

// In development the email is only logged, so the link is always shown for testing.
const ALWAYS_SHOW_LINK = process.env.NODE_ENV === "development";

export function InviteDialog({ actorRole, onClose }: { actorRole: UserRole; onClose: () => void }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<UserRole>("certification");
  const invite = useCreateInvite();
  const ready = name.trim().length >= 2 && email.trim().length >= 5;

  function submit(event: FormEvent) {
    event.preventDefault();
    invite.mutate({ data: { name: name.trim(), email: email.trim(), role } });
  }

  return (
    <Dialog open onOpenChange={(open) => !open && !invite.isPending && onClose()}>
      <DialogContent showCloseButton={!invite.isPending}>
        {invite.data ? (
          <InviteResult invite={invite.data} />
        ) : (
          <form onSubmit={submit} className="grid gap-4" noValidate>
            <DialogHeader>
              <DialogTitle>Undang anggota</DialogTitle>
              <DialogDescription>
                Undangan dikirim lewat email dan berlaku 7 hari.
              </DialogDescription>
            </DialogHeader>
            <Field>
              <FieldLabel htmlFor="invite-name">Nama</FieldLabel>
              <Input
                id="invite-name"
                value={name}
                maxLength={100}
                disabled={invite.isPending}
                onChange={(event) => setName(event.target.value)}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="invite-email">Email</FieldLabel>
              <Input
                id="invite-email"
                type="email"
                value={email}
                maxLength={150}
                disabled={invite.isPending}
                onChange={(event) => setEmail(event.target.value)}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="invite-role">Peran</FieldLabel>
              <select
                id="invite-role"
                value={role}
                disabled={invite.isPending}
                onChange={(event) => setRole(event.target.value as UserRole)}
                className="h-8 w-full rounded-lg border border-input bg-transparent px-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50"
              >
                {invitableRoles(actorRole).map((value) => (
                  <option key={value} value={value}>
                    {roleLabels[value]}
                  </option>
                ))}
              </select>
            </Field>
            {invite.isError && (
              <Alert variant="destructive" aria-live="polite">
                <AlertTitle>Undangan gagal dibuat</AlertTitle>
                <AlertDescription>
                  {errorMessage(invite.error, "Coba lagi sebentar.")}
                </AlertDescription>
              </Alert>
            )}
            <DialogFooter>
              <DialogClose asChild>
                <Button type="button" variant="outline" disabled={invite.isPending}>
                  Batal
                </Button>
              </DialogClose>
              <Button type="submit" disabled={invite.isPending || !ready}>
                {invite.isPending ? "Mengirim…" : "Kirim undangan"}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

function InviteResult({ invite }: { invite: InviteOut }) {
  const failed = invite.email_status === "failed";
  return (
    <div className="grid gap-4">
      <DialogHeader>
        <DialogTitle>{failed ? "Undangan dibuat, email gagal" : "Undangan terkirim"}</DialogTitle>
        <DialogDescription>
          {failed
            ? `Email ke ${invite.email} gagal dikirim. Bagikan tautan di bawah secara langsung.`
            : `Tautan aktivasi sudah dikirim ke ${invite.email}.`}{" "}
          Berlaku sampai {formatDateTime(invite.expires_at)}.
        </DialogDescription>
      </DialogHeader>
      {(failed || ALWAYS_SHOW_LINK) && <CopyLink url={invite.invite_url} />}
      <DialogFooter>
        <DialogClose asChild>
          <Button>Selesai</Button>
        </DialogClose>
      </DialogFooter>
    </div>
  );
}

function CopyLink({ url }: { url: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      toast.error("Tautan gagal disalin. Salin secara manual.");
    }
  }

  return (
    <div className="flex gap-2">
      <label htmlFor="invite-url" className="sr-only">
        Tautan undangan
      </label>
      <Input id="invite-url" readOnly value={url} onFocus={(event) => event.target.select()} />
      <Button type="button" variant="outline" onClick={copy}>
        {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
        {copied ? "Tersalin" : "Salin"}
      </Button>
    </div>
  );
}
