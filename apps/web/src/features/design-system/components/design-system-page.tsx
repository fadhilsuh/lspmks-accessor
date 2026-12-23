"use client";

import { CircleAlert, Info, Plus } from "lucide-react";
import type { ReactNode } from "react";
import { toast } from "sonner";
import { Alert, AlertDescription, AlertTitle } from "@/shared/ui/alert";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/shared/ui/card";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/shared/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/shared/ui/dropdown-menu";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/shared/ui/field";
import { Input } from "@/shared/ui/input";
import { Label } from "@/shared/ui/label";
import { NewPasswordFields, useNewPassword } from "@/shared/ui/new-password-fields";
import { PageHeader } from "@/shared/ui/page-header";
import { PageSkeleton } from "@/shared/ui/page-skeleton";
import { PasswordInput } from "@/shared/ui/password-input";
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/ui/popover";
import { EmptyState, ErrorState, LoadingState } from "@/shared/ui/query-state";
import { Separator } from "@/shared/ui/separator";
import { Skeleton } from "@/shared/ui/skeleton";
import { Textarea } from "@/shared/ui/textarea";

const BUTTON_VARIANTS = [
  "default",
  "secondary",
  "outline",
  "ghost",
  "destructive",
  "link",
] as const;
const BADGE_VARIANTS = ["default", "secondary", "outline", "destructive"] as const;

/** Living reference of every shared/ui component (dev server only, see app/design-system). */
export function DesignSystemPage() {
  const password = useNewPassword();
  return (
    <main className="mx-auto flex max-w-4xl flex-col gap-10 px-4 py-10">
      <PageHeader
        title="Design system"
        description="Semua komponen di src/shared/ui dengan token bawaan shadcn."
        action={<Badge variant="outline">Hanya dev</Badge>}
      />

      <Section title="Button">
        <div className="flex flex-wrap gap-2">
          {BUTTON_VARIANTS.map((variant) => (
            <Button key={variant} variant={variant}>
              {variant}
            </Button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button size="xs">xs</Button>
          <Button size="sm">sm</Button>
          <Button>default</Button>
          <Button size="lg">lg</Button>
          <Button size="icon" aria-label="Tambah">
            <Plus aria-hidden />
          </Button>
          <Button disabled>disabled</Button>
        </div>
      </Section>

      <Section title="Badge">
        <div className="flex flex-wrap gap-2">
          {BADGE_VARIANTS.map((variant) => (
            <Badge key={variant} variant={variant}>
              {variant}
            </Badge>
          ))}
        </div>
      </Section>

      <Section title="Alert">
        <Alert>
          <Info aria-hidden />
          <AlertTitle>Informasi</AlertTitle>
          <AlertDescription>Pesan netral untuk pengguna.</AlertDescription>
        </Alert>
        <Alert variant="destructive">
          <CircleAlert aria-hidden />
          <AlertTitle>Terjadi kesalahan</AlertTitle>
          <AlertDescription>Pesan error dari API tampil di sini.</AlertDescription>
        </Alert>
      </Section>

      <Section title="Card">
        <Card>
          <CardHeader>
            <CardTitle>Judul kartu</CardTitle>
            <CardDescription>Deskripsi singkat.</CardDescription>
            <CardAction>
              <Badge variant="secondary">Baru</Badge>
            </CardAction>
          </CardHeader>
          <CardContent>Isi kartu.</CardContent>
          <CardFooter>
            <Button size="sm">Aksi</Button>
          </CardFooter>
        </Card>
      </Section>

      <Section title="Form: Field, Label, Input, PasswordInput, Textarea, NewPasswordFields">
        <Field>
          <FieldLabel htmlFor="ds-name">Nama</FieldLabel>
          <Input id="ds-name" placeholder="Nama lengkap" />
          <FieldDescription>Teks bantuan di bawah input.</FieldDescription>
        </Field>
        <Field data-invalid>
          <FieldLabel htmlFor="ds-email">Email</FieldLabel>
          <Input
            id="ds-email"
            aria-invalid
            aria-describedby="ds-email-error"
            defaultValue="salah@"
          />
          <FieldError id="ds-email-error">Format email belum benar.</FieldError>
        </Field>
        <Field>
          <FieldLabel htmlFor="ds-password">Kata sandi</FieldLabel>
          <PasswordInput id="ds-password" />
        </Field>
        <Field>
          <FieldLabel htmlFor="ds-notes">Catatan</FieldLabel>
          <Textarea id="ds-notes" rows={3} />
        </Field>
        <div className="flex items-center gap-2">
          <input id="ds-check" type="checkbox" className="size-4" />
          <Label htmlFor="ds-check">Label primitive</Label>
        </div>
        <Separator />
        <NewPasswordFields {...password} disabled={false} />
      </Section>

      <Section title="Overlay: Dialog, DropdownMenu, Popover, toast (sonner)">
        <div className="flex flex-wrap gap-2">
          <Dialog>
            <DialogTrigger asChild>
              <Button variant="outline">Buka dialog</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Judul dialog</DialogTitle>
                <DialogDescription>Fokus, Escape, dan overlay sudah ditangani.</DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <DialogClose asChild>
                  <Button variant="outline">Batal</Button>
                </DialogClose>
                <DialogClose asChild>
                  <Button>Simpan</Button>
                </DialogClose>
              </DialogFooter>
            </DialogContent>
          </Dialog>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline">Menu</Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuLabel>Aksi</DropdownMenuLabel>
              <DropdownMenuItem>Ubah</DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem variant="destructive">Hapus</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="outline">Popover</Button>
            </PopoverTrigger>
            <PopoverContent>Konten popover.</PopoverContent>
          </Popover>
          <Button variant="outline" onClick={() => toast.success("Tersimpan")}>
            Toast sukses
          </Button>
          <Button variant="outline" onClick={() => toast.error("Gagal menyimpan")}>
            Toast error
          </Button>
        </div>
      </Section>

      <Section title="Query states: LoadingState, ErrorState, EmptyState">
        <LoadingState />
        <ErrorState message="Server tidak merespons." onRetry={() => toast("Coba lagi")} />
        <EmptyState title="Belum ada data" description="State kosong tampil setelah isSuccess." />
      </Section>

      <Section title="Skeleton, PageSkeleton">
        <Skeleton className="h-4 w-48" />
        <PageSkeleton />
      </Section>
    </main>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-4">
      <h2 className="border-b pb-2 text-lg font-semibold">{title}</h2>
      {children}
    </section>
  );
}
