"use client";

import { Building2, CircleAlert } from "lucide-react";
import { useSearchParams } from "next/navigation";
import type { FormEvent } from "react";
import { roleLabels } from "@/features/members/types";
import { errorMessage } from "@/shared/api/client";
import { useAcceptInvite } from "@/shared/api/generated";
import { formatDateTime } from "@/shared/lib/format";
import { Alert, AlertDescription, AlertTitle } from "@/shared/ui/alert";
import { Button } from "@/shared/ui/button";
import { NewPasswordFields, useNewPassword } from "@/shared/ui/new-password-fields";
import { useInvitePreview } from "../api";
import { isDeadLink } from "../auth";
import { useEnterApp } from "../use-enter-app";
import { AuthChecking, AuthLayout } from "./auth-layout";
import { DeadLink, PreviewFailed } from "./dead-link";

const TO_LOGIN = { href: "/login", label: "Ke halaman masuk" };

/** Opened from the invite email: preview the invite, then activate with a password. */
export function InvitePage() {
  const token = useSearchParams().get("token") ?? "";
  const preview = useInvitePreview(token);
  const accept = useAcceptInvite();
  const fields = useNewPassword();
  const { entering, enterApp } = useEnterApp();

  const dead = !token
    ? "Tautan undangan tidak lengkap. Buka lagi tautan dari email undangan."
    : preview.isError && isDeadLink(preview.error)
      ? errorMessage(preview.error, "Undangan sudah tidak berlaku.")
      : accept.isError && isDeadLink(accept.error)
        ? errorMessage(accept.error, "Undangan sudah tidak berlaku.")
        : null;
  if (dead) return <DeadLink title="Undangan tidak berlaku" message={dead} action={TO_LOGIN} />;
  if (preview.isPending) return <AuthChecking message="Memeriksa undangan…" />;
  if (preview.isError)
    return (
      <PreviewFailed
        title="Undangan belum bisa diperiksa"
        error={preview.error}
        onRetry={() => preview.refetch()}
      />
    );

  function submit(event: FormEvent) {
    event.preventDefault();
    accept.mutate({ data: { token, password: fields.password } }, { onSuccess: enterApp });
  }

  const invite = preview.data;
  const busy = accept.isPending || entering;
  return (
    <AuthLayout
      title={`Halo ${invite.name}, aktifkan akun Anda`}
      subtitle={`Buat kata sandi untuk ${invite.email}.`}
    >
      <div className="flex items-center gap-3 rounded-xl border bg-card p-4">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted">
          <Building2 aria-hidden className="size-5" />
        </span>
        <span className="flex min-w-0 flex-col">
          <span className="font-medium">{invite.company}</span>
          <span className="text-sm text-muted-foreground">
            {roleLabels[invite.role]}
            {invite.invited_by && ` · diundang oleh ${invite.invited_by}`} · berlaku sampai{" "}
            {formatDateTime(invite.expires_at)}
          </span>
        </span>
      </div>
      <form className="flex flex-col gap-4" onSubmit={submit} noValidate>
        <NewPasswordFields {...fields} disabled={busy} />
        {accept.isError && (
          <Alert variant="destructive" aria-live="polite">
            <CircleAlert aria-hidden />
            <AlertTitle>Akun belum aktif</AlertTitle>
            <AlertDescription>{errorMessage(accept.error, "Coba lagi sebentar.")}</AlertDescription>
          </Alert>
        )}
        <Button type="submit" size="lg" className="w-full" disabled={busy || !fields.ready}>
          {busy ? "Mengaktifkan…" : "Aktifkan akun"}
        </Button>
      </form>
    </AuthLayout>
  );
}
