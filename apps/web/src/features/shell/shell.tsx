"use client";

import { Loader2 } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { errorMessage } from "@/shared/api/client";
import { useGetMe } from "@/shared/api/generated";
import { cn } from "@/shared/lib/cn";
import { HOME } from "@/shared/lib/routes";
import { Button } from "@/shared/ui/button";
import { AccountMenu } from "./components/account-menu";
import { activeItem, navFor } from "./nav";
import { useLogout } from "./use-logout";

/** Sidebar on desktop (lg+); top bar + bottom tab bar on smaller screens. */
export function Shell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const me = useGetMe();
  const { logout, signingOut } = useLogout();
  const current = activeItem(pathname);

  // Gate on missing data: a failed background refetch keeps the last good `me`.
  if (!me.data)
    return me.isError ? (
      <div className="flex min-h-dvh items-center justify-center px-4">
        <div role="alert" className="flex max-w-sm flex-col gap-4 rounded-xl border p-6">
          <h1 className="text-lg font-semibold">Workspace belum dapat dimuat</h1>
          <p className="text-sm text-muted-foreground">
            {errorMessage(me.error, "Coba lagi sebentar.")}
          </p>
          <div className="flex gap-2">
            <Button onClick={() => me.refetch()}>Coba lagi</Button>
            <Button variant="outline" onClick={logout}>
              Kembali ke login
            </Button>
          </div>
        </div>
      </div>
    ) : (
      <FullScreenStatus message="Memuat workspace…" />
    );

  const items = navFor(me.data.user.role);

  return (
    <div className="flex min-h-dvh">
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col gap-6 border-r bg-sidebar p-4 text-sidebar-foreground lg:flex">
        <Link
          href={HOME}
          className="rounded-md px-2 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <Image src="/lsp-mks-logo.png" alt="LSP MKS" width={136} height={73} unoptimized />
          <span className="block truncate text-xs text-muted-foreground">
            {me.data.tenant.name}
          </span>
        </Link>
        <nav aria-label="Navigasi utama">
          <ul className="flex flex-col gap-1">
            {items.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={item === current ? "page" : undefined}
                  className={cn(
                    "flex h-9 items-center gap-3 rounded-lg px-2 text-sm outline-none hover:bg-sidebar-accent focus-visible:ring-3 focus-visible:ring-ring/50",
                    item === current &&
                      "bg-sidebar-accent font-medium text-sidebar-accent-foreground",
                  )}
                >
                  <item.icon aria-hidden className="size-4" />
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="mt-auto">
          <AccountMenu me={me.data} onLogout={logout} />
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b bg-background/95 px-4 backdrop-blur lg:hidden">
          <p className="truncate font-semibold">{current?.label ?? me.data.tenant.name}</p>
          <AccountMenu me={me.data} onLogout={logout} compact />
        </header>
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 pt-6 pb-24 sm:px-6 lg:px-10 lg:py-10">
          {children}
        </main>
      </div>

      <nav
        aria-label="Navigasi utama"
        className="fixed inset-x-0 bottom-0 z-30 border-t bg-background pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        <ul className="flex h-16 overflow-x-auto">
          {items.map((item) => (
            <li key={item.href} className="flex min-w-20 flex-1">
              <Link
                href={item.href}
                aria-current={item === current ? "page" : undefined}
                className={cn(
                  "flex flex-1 flex-col items-center justify-center gap-1 text-xs outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                  item === current ? "font-medium text-foreground" : "text-muted-foreground",
                )}
              >
                <item.icon aria-hidden className="size-5" />
                {item.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      {signingOut && <FullScreenStatus message="Mengakhiri sesi…" overlay />}
    </div>
  );
}

function FullScreenStatus({ message, overlay = false }: { message: string; overlay?: boolean }) {
  return (
    <div
      role="status"
      className={cn(
        "flex min-h-dvh items-center justify-center gap-2 text-sm text-muted-foreground",
        overlay && "fixed inset-0 z-50 bg-background/90",
      )}
    >
      <Loader2 aria-hidden className="size-4 animate-spin" />
      {message}
    </div>
  );
}
