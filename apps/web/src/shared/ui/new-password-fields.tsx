"use client";

import { Circle, CircleCheck } from "lucide-react";
import { useState } from "react";
import { cn } from "@/shared/lib/cn";
import { passwordRules, passwordValid } from "@/shared/lib/password";
import { Field, FieldError, FieldLabel } from "@/shared/ui/field";
import { PasswordInput } from "@/shared/ui/password-input";

/** State for NewPasswordFields; `ready` once the rules pass and both fields match. */
export function useNewPassword() {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const mismatch = confirm !== "" && confirm !== password;
  return {
    password,
    confirm,
    setPassword,
    setConfirm,
    mismatch,
    ready: passwordValid(password) && confirm === password,
    clear: () => {
      setPassword("");
      setConfirm("");
    },
  };
}

/** New password with a live rule checklist, plus its confirmation. */
export function NewPasswordFields({
  password,
  confirm,
  setPassword,
  setConfirm,
  mismatch,
  disabled,
  label = "Kata sandi baru",
}: Omit<ReturnType<typeof useNewPassword>, "ready" | "clear"> & {
  disabled: boolean;
  label?: string;
}) {
  return (
    <>
      <Field>
        <FieldLabel htmlFor="new-password">{label}</FieldLabel>
        <PasswordInput
          id="new-password"
          required
          autoComplete="new-password"
          value={password}
          disabled={disabled}
          aria-describedby="new-password-rules"
          onChange={(event) => setPassword(event.target.value)}
        />
        <ul id="new-password-rules" className="flex flex-col gap-1">
          {passwordRules(password).map((rule) => {
            const Icon = rule.met ? CircleCheck : Circle;
            return (
              <li
                key={rule.label}
                className={cn(
                  "flex items-center gap-2 text-sm",
                  rule.met ? "text-foreground" : "text-muted-foreground",
                )}
              >
                <Icon aria-hidden className="size-4" />
                {rule.label}
                <span className="sr-only">{rule.met ? ", terpenuhi" : ", belum terpenuhi"}</span>
              </li>
            );
          })}
        </ul>
      </Field>
      <Field data-invalid={mismatch || undefined}>
        <FieldLabel htmlFor="confirm-password">Ulangi kata sandi</FieldLabel>
        <PasswordInput
          id="confirm-password"
          required
          autoComplete="new-password"
          value={confirm}
          disabled={disabled}
          aria-invalid={mismatch || undefined}
          aria-describedby={mismatch ? "confirm-password-error" : undefined}
          onChange={(event) => setConfirm(event.target.value)}
        />
        {mismatch && <FieldError id="confirm-password-error">Kata sandi belum sama.</FieldError>}
      </Field>
    </>
  );
}
