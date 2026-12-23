"use client";

import { CircleAlert } from "lucide-react";
import { useSearchParams } from "next/navigation";
import type { FormEvent } from "react";
import { errorMessage } from "@/shared/api/client";
import { useResetPassword } from "@/shared/api/generated";
import { Alert, AlertDescription, AlertTitle } from "@/shared/ui/alert";
import { Button } from "@/shared/ui/button";
import { NewPasswordFields, useNewPassword } from "@/shared/ui/new-password-fields";
import { useResetPreview } from "../api";
import { isDeadLink } from "../auth";
import { useEnterApp } from "../use-enter-app";
import { AuthChecking, AuthLayout } from "./auth-layout";
import { DeadLink, PreviewFailed } from "./dead-link";

const NEW_LINK = { href: "/forgot-password", label: "Minta tautan baru" };

/** Opened from the reset email: preview the token, then set a new password. */
export function ResetPasswordPage() {
  const token = useSearchParams().get("token") ?? "";
  const preview = useResetPreview(token);
  const reset = useResetPassword();
  const fields = useNewPassword();
  const { entering, enterApp } = useEnterApp();

  const dead = !token
    ? "Tautan tidak lengkap. Buka lagi tautan dari email."
    : preview.isError && isDeadLink(preview.error)
      ? errorMessage(preview.error, "Tautan ini sudah tidak berlaku.")
      : reset.isError && isDeadLink(reset.error)
        ? errorMessage(reset.error, "Tautan ini sudah tidak berlaku.")
        : null;
  if (dead) return <DeadLink title="Tautan reset tidak berlaku" message={dead} action={NEW_LINK} />;
  if (preview.isPending) return <AuthChecking message="Memeriksa tautan…" />;
  if (preview.isError)
    return (
      <PreviewFailed
        title="Tautan belum bisa diperiksa"
        error={preview.error}
        onRetry={() => preview.refetch()}
      />
    );

  function submit(event: FormEvent) {
    event.preventDefault();
    reset.mutate({ data: { token, password: fields.password } }, { onSuccess: enterApp });
  }

  const busy = reset.isPending || entering;
  return (
    <AuthLayout title="Buat kata sandi baru" subtitle={`Untuk ${preview.data.email}`}>
      <form className="flex flex-col gap-4" onSubmit={submit} noValidate>
        <NewPasswordFields {...fields} disabled={busy} />
        {reset.isError && (
          <Alert variant="destructive" aria-live="polite">
            <CircleAlert aria-hidden />
            <AlertTitle>Kata sandi belum tersimpan</AlertTitle>
            <AlertDescription>{errorMessage(reset.error, "Coba lagi sebentar.")}</AlertDescription>
          </Alert>
        )}
        <Button type="submit" size="lg" className="w-full" disabled={busy || !fields.ready}>
          {busy ? "Menyimpan…" : "Simpan & masuk"}
        </Button>
      </form>
      <p className="text-sm text-muted-foreground">
        Setelah disimpan, sesi di perangkat lain akan ditutup.
      </p>
    </AuthLayout>
  );
}
