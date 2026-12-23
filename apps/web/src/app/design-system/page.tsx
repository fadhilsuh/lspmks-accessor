import { notFound } from "next/navigation";
import { DesignSystemPage } from "@/features/design-system/components/design-system-page";

// Component reference for the dev server only; a production build answers 404.
export default function Page() {
  if (process.env.NODE_ENV === "production") notFound();
  return <DesignSystemPage />;
}
