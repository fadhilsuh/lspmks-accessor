import { CircleAlert, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { errorMessage } from "@/shared/api/client";
import { Alert, AlertDescription, AlertTitle } from "@/shared/ui/alert";
import { Button } from "@/shared/ui/button";
import { AuthLayout } from "./auth-layout";

/** The token link is unknown, used, or expired. */
export function DeadLink({
  title,
  message,
  action,
}: {
  title: string;
  message: string;
  action: { href: string; label: string };
}) {
  return (
    <AuthLayout title={title}>
      <Alert>
        <TriangleAlert aria-hidden />
        <AlertTitle>Tautan tidak berlaku</AlertTitle>
        <AlertDescription>{message}</AlertDescription>
      </Alert>
      <Button asChild size="lg" className="w-full">
        <Link href={action.href}>{action.label}</Link>
      </Button>
    </AuthLayout>
  );
}

/** The token preview failed for another reason (network, 5xx). */
export function PreviewFailed({
  title,
  error,
  onRetry,
}: {
  title: string;
  error: unknown;
  onRetry: () => void;
}) {
  return (
    <AuthLayout title={title}>
      <Alert variant="destructive">
        <CircleAlert aria-hidden />
        <AlertTitle>Gagal memuat</AlertTitle>
        <AlertDescription>{errorMessage(error, "Coba lagi sebentar.")}</AlertDescription>
      </Alert>
      <Button size="lg" variant="outline" onClick={onRetry}>
        Coba lagi
      </Button>
    </AuthLayout>
  );
}
