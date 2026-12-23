import { Suspense } from "react";
import { ResetPasswordPage } from "@/features/auth/components/reset-password-page";

// useSearchParams needs a Suspense boundary so the rest of the page can prerender.
export default function Page() {
  return (
    <Suspense>
      <ResetPasswordPage />
    </Suspense>
  );
}
