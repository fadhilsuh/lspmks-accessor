"use client";

import { CircleAlert } from "lucide-react";
import { type FormEvent, useState } from "react";
import { errorMessage } from "@/shared/api/client";
import { useSignup } from "@/shared/api/generated";
import { Alert, AlertDescription, AlertTitle } from "@/shared/ui/alert";
import { Button } from "@/shared/ui/button";
import { Field, FieldLabel } from "@/shared/ui/field";
import { Input } from "@/shared/ui/input";
import { NewPasswordFields, useNewPassword } from "@/shared/ui/new-password-fields";
import { useEnterApp } from "../use-enter-app";
import { AuthLayout, AuthLink } from "./auth-layout";

/** A new company (tenant) with its first user as owner. */
export function SignupPage() {
  const [companyName, setCompanyName] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const fields = useNewPassword();
  const signup = useSignup();
  const { entering, enterApp } = useEnterApp();
  const busy = signup.isPending || entering;
  const ready =
    companyName.trim().length >= 2 &&
    name.trim().length >= 2 &&
    email.trim().length >= 5 &&
    fields.ready;

  function submit(event: FormEvent) {
    event.preventDefault();
    signup.mutate(
      {
        data: {
          company_name: companyName.trim(),
          name: name.trim(),
          email: email.trim(),
          password: fields.password,
        },
      },
      { onSuccess: enterApp },
    );
  }

  return (
    <AuthLayout
      title="Daftarkan perusahaan"
      subtitle="Buat workspace baru. Anda menjadi owner dan dapat mengundang anggota tim."
    >
      <form className="flex flex-col gap-4" onSubmit={submit} noValidate>
        <Field>
          <FieldLabel htmlFor="signup-company">Nama perusahaan</FieldLabel>
          <Input
            id="signup-company"
            required
            autoComplete="organization"
            value={companyName}
            disabled={busy}
            onChange={(event) => setCompanyName(event.target.value)}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="signup-name">Nama Anda</FieldLabel>
          <Input
            id="signup-name"
            required
            autoComplete="name"
            value={name}
            disabled={busy}
            onChange={(event) => setName(event.target.value)}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="signup-email">Email</FieldLabel>
          <Input
            id="signup-email"
            type="email"
            required
            autoComplete="email"
            placeholder="nama@perusahaan.com"
            value={email}
            disabled={busy}
            onChange={(event) => setEmail(event.target.value)}
          />
        </Field>
        <NewPasswordFields {...fields} disabled={busy} label="Kata sandi" />
        {signup.isError && (
          <Alert variant="destructive" aria-live="polite">
            <CircleAlert aria-hidden />
            <AlertTitle>Pendaftaran gagal</AlertTitle>
            <AlertDescription>{errorMessage(signup.error, "Coba lagi sebentar.")}</AlertDescription>
          </Alert>
        )}
        <Button type="submit" size="lg" className="w-full" disabled={busy || !ready}>
          {busy ? "Membuat workspace…" : "Buat workspace"}
        </Button>
      </form>
      <p className="text-sm text-muted-foreground">
        Sudah punya akun? <AuthLink href="/login">Masuk</AuthLink>
      </p>
    </AuthLayout>
  );
}
