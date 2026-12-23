"use client";

import { CircleAlert } from "lucide-react";
import { type FormEvent, useState } from "react";
import { useLogin } from "@/shared/api/generated";
import { Alert, AlertDescription, AlertTitle } from "@/shared/ui/alert";
import { Button } from "@/shared/ui/button";
import { Field, FieldLabel } from "@/shared/ui/field";
import { Input } from "@/shared/ui/input";
import { PasswordInput } from "@/shared/ui/password-input";
import { loginAlert } from "../auth";
import { useEnterApp } from "../use-enter-app";
import { AuthLayout, AuthLink } from "./auth-layout";
import { DemoAccountPicker, showDemoAccounts } from "./demo-account-picker";

export function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const login = useLogin();
  const { entering, enterApp } = useEnterApp();
  const busy = login.isPending || entering;

  function submit(event: FormEvent) {
    event.preventDefault();
    login.mutate({ data: { email: email.trim(), password } }, { onSuccess: enterApp });
  }

  const alert = login.isError ? loginAlert(login.error) : null;
  const edit = (set: (value: string) => void) => (event: React.ChangeEvent<HTMLInputElement>) => {
    set(event.target.value);
    if (login.isError) login.reset();
  };

  return (
    <AuthLayout title="Masuk" subtitle="Masuk ke workspace perusahaan Anda.">
      <form className="flex flex-col gap-4" onSubmit={submit} noValidate>
        <Field>
          <FieldLabel htmlFor="login-email">Email</FieldLabel>
          <Input
            id="login-email"
            type="email"
            required
            autoComplete="username"
            placeholder="nama@perusahaan.com"
            value={email}
            disabled={busy}
            aria-invalid={alert ? true : undefined}
            aria-describedby={alert ? "login-alert" : undefined}
            onChange={edit(setEmail)}
          />
        </Field>
        <Field>
          <div className="flex items-center justify-between">
            <FieldLabel htmlFor="login-password">Kata sandi</FieldLabel>
            <span className="text-sm">
              <AuthLink href="/forgot-password">Lupa kata sandi?</AuthLink>
            </span>
          </div>
          <PasswordInput
            id="login-password"
            required
            autoComplete="current-password"
            value={password}
            disabled={busy}
            aria-invalid={alert ? true : undefined}
            aria-describedby={alert ? "login-alert" : undefined}
            onChange={edit(setPassword)}
          />
        </Field>
        {alert && (
          <Alert id="login-alert" variant="destructive" aria-live="polite">
            <CircleAlert aria-hidden />
            <AlertTitle>{alert.title}</AlertTitle>
            <AlertDescription>{alert.body}</AlertDescription>
          </Alert>
        )}
        <Button type="submit" size="lg" className="w-full" disabled={busy || !email || !password}>
          {busy ? "Memeriksa…" : "Masuk"}
        </Button>
      </form>

      <p className="text-sm text-muted-foreground">
        Belum punya workspace? <AuthLink href="/signup">Daftarkan perusahaan</AuthLink>
      </p>

      {showDemoAccounts && (
        <DemoAccountPicker
          email={email}
          disabled={busy}
          onPick={(credentials) => {
            setEmail(credentials.email);
            setPassword(credentials.password);
            login.reset();
          }}
        />
      )}
    </AuthLayout>
  );
}
