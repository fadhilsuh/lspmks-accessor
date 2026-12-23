import { Suspense } from "react";
import { InvitePage } from "@/features/auth/components/invite-page";

// useSearchParams needs a Suspense boundary so the rest of the page can prerender.
export default function Page() {
  return (
    <Suspense>
      <InvitePage />
    </Suspense>
  );
}
