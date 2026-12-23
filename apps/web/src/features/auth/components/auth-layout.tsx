import { ArrowLeft, Loader2 } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/shared/lib/cn";

/** Centred single column for every public auth page. */
export function AuthLayout({
  title,
  subtitle,
  back,
  children,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  /** "Kembali ke login" link above the title. */
  back?: boolean;
  children: ReactNode;
}) {
  return (
    <main className="flex min-h-dvh justify-center bg-muted/40 px-4 py-10 sm:items-center">
      <div className="flex w-full max-w-sm flex-col gap-6">
        <div className="flex flex-col gap-1">
          <Image
            src="/lsp-mks-logo.png"
            alt="LSP MKS"
            width={161}
            height={86}
            unoptimized
            className="mix-blend-multiply"
          />
          <p className="text-sm text-muted-foreground">
            Dari penyaringan CV hingga keterlibatan yang cerdas.
          </p>
        </div>
        {back && <BackToLogin className="self-start" />}
        <div className="flex flex-col gap-1.5">
          <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
          {subtitle && <p className="text-sm text-muted-foreground">{subtitle}</p>}
        </div>
        {children}
      </div>
    </main>
  );
}

export function BackToLogin({ className }: { className?: string }) {
  return (
    <Link
      href="/login"
      className={cn(
        "inline-flex items-center gap-1.5 rounded-md text-sm font-medium outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50",
        className,
      )}
    >
      <ArrowLeft aria-hidden className="size-4" />
      Kembali ke login
    </Link>
  );
}

/** Shown while a token link is being checked. */
export function AuthChecking({ message }: { message: string }) {
  return (
    <main
      role="status"
      className="flex min-h-dvh items-center justify-center gap-2 text-sm text-muted-foreground"
    >
      <Loader2 aria-hidden className="size-4 animate-spin" />
      {message}
    </main>
  );
}

/** A small text link inside auth forms ("Lupa kata sandi?", "Daftar"). */
export function AuthLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="rounded-md font-medium text-foreground underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      {children}
    </Link>
  );
}
