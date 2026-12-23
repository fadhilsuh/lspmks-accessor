"use client";

import { type FormEvent, useState } from "react";
import { toast } from "sonner";
import { errorMessage } from "@/shared/api/client";
import { useChangePassword } from "@/shared/api/generated";
import { Alert, AlertDescription, AlertTitle } from "@/shared/ui/alert";
import { Button } from "@/shared/ui/button";
import { Field, FieldLabel } from "@/shared/ui/field";
import { NewPasswordFields, useNewPassword } from "@/shared/ui/new-password-fields";
import { PasswordInput } from "@/shared/ui/password-input";

export function ChangePasswordForm() {
  const [current, setCurrent] = useState("");
  const fields = useNewPassword();
  const change = useChangePassword();

  function submit(event: FormEvent) {
    event.preventDefault();
    change.mutate(
      { data: { current_password: current, new_password: fields.password } },
      {
        onSuccess: () => {
          toast.success("Kata sandi diganti", {
            description: "Sesi di perangkat lain sudah ditutup.",
          });
          setCurrent("");
          fields.clear();
        },
      },
    );
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
      <Field>
        <FieldLabel htmlFor="current-password">Kata sandi saat ini</FieldLabel>
        <PasswordInput
          id="current-password"
          autoComplete="current-password"
          value={current}
          disabled={change.isPending}
          aria-invalid={change.isError || undefined}
          aria-describedby={change.isError ? "change-password-error" : undefined}
          onChange={(event) => {
            setCurrent(event.target.value);
            if (change.isError) change.reset();
          }}
        />
      </Field>
      <NewPasswordFields {...fields} disabled={change.isPending} />
      {change.isError && (
        <Alert id="change-password-error" variant="destructive" aria-live="polite">
          <AlertTitle>Kata sandi belum diganti</AlertTitle>
          <AlertDescription>{errorMessage(change.error, "Coba lagi sebentar.")}</AlertDescription>
        </Alert>
      )}
      <Button
        type="submit"
        className="self-start"
        disabled={change.isPending || !current || !fields.ready}
      >
        {change.isPending ? "Menyimpan…" : "Ganti kata sandi"}
      </Button>
    </form>
  );
}
