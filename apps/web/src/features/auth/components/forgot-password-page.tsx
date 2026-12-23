"use client";

import { CircleAlert, MailCheck } from "lucide-react";
import { type FormEvent, useState } from "react";
import { errorMessage } from "@/shared/api/client";
import { useForgotPassword } from "@/shared/api/generated";
import { Alert, AlertDescription, AlertTitle } from "@/shared/ui/alert";
import { Button } from "@/shared/ui/button";
import { Field, FieldLabel } from "@/shared/ui/field";
import { Input } from "@/shared/ui/input";
import { AuthLayout, BackToLogin } from "./auth-layout";

/** Always answers the same way, whether or not the email exists (no account enumeration). */
export function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const forgot = useForgotPassword();

  function submit(event: FormEvent) {
    event.preventDefault();
    forgot.mutate({ data: { email: email.trim() } });
  }

  if (forgot.isSuccess)
    return (
      <AuthLayout
        title="Cek email Anda"
        subtitle={`Jika ${email.trim()} terdaftar, tautan untuk membuat kata sandi baru sudah kami kirim.`}
      >
        <Alert>
          <MailCheck aria-hidden />
          <AlertTitle>Tautan berlaku 1 jam</AlertTitle>
          <AlertDescription>Periksa juga folder Spam bila email belum masuk.</AlertDescription>
        </Alert>
        <BackToLogin />
      </AuthLayout>
    );

  return (
    <AuthLayout
      back
      title="Lupa kata sandi?"
      subtitle="Masukkan email Anda. Kami kirim tautan untuk membuat kata sandi baru."
    >
      <form className="flex flex-col gap-4" onSubmit={submit} noValidate>
        <Field>
          <FieldLabel htmlFor="forgot-email">Email</FieldLabel>
          <Input
            id="forgot-email"
            type="email"
            required
            autoComplete="email"
            placeholder="nama@perusahaan.com"
            value={email}
            disabled={forgot.isPending}
            onChange={(event) => setEmail(event.target.value)}
          />
        </Field>
        {forgot.isError && (
          <Alert variant="destructive" aria-live="polite">
            <CircleAlert aria-hidden />
            <AlertTitle>Permintaan belum terkirim</AlertTitle>
            <AlertDescription>{errorMessage(forgot.error, "Coba lagi sebentar.")}</AlertDescription>
          </Alert>
        )}
        <Button
          type="submit"
          size="lg"
          className="w-full"
          disabled={forgot.isPending || email.trim().length < 5}
        >
          {forgot.isPending ? "Mengirim…" : "Kirim tautan reset"}
        </Button>
      </form>
    </AuthLayout>
  );
}
