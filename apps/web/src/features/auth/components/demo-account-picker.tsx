// DEMO-ONLY: picks a seeded account (apps/api `app.seed`). Shown by `next dev` only.
import { Button } from "@/shared/ui/button";

const DEMO_PASSWORD = "Demo@123!";
const ACCOUNTS = [
  { label: "Owner", email: "owner@demo.test" },
  { label: "Admin", email: "admin@demo.test" },
  { label: "Tim Sertifikasi", email: "certification@demo.test" },
  { label: "Marketing", email: "marketing@demo.test" },
];

export const showDemoAccounts = process.env.NODE_ENV === "development";

export function DemoAccountPicker({
  email,
  disabled,
  onPick,
}: {
  email: string;
  disabled: boolean;
  onPick: (credentials: { email: string; password: string }) => void;
}) {
  return (
    <section
      aria-label="Akun demo"
      className="flex flex-col gap-2 rounded-lg border border-dashed p-3"
    >
      <p className="text-sm font-medium">Pilih akun demo</p>
      <div className="flex flex-wrap gap-1.5">
        {ACCOUNTS.map((account) => (
          <Button
            key={account.email}
            type="button"
            size="sm"
            variant={email === account.email ? "default" : "secondary"}
            aria-pressed={email === account.email}
            disabled={disabled}
            onClick={() => onPick({ email: account.email, password: DEMO_PASSWORD })}
          >
            {account.label}
          </Button>
        ))}
      </div>
      <p className="text-xs text-muted-foreground">Semua akun memakai kata sandi {DEMO_PASSWORD}</p>
    </section>
  );
}
