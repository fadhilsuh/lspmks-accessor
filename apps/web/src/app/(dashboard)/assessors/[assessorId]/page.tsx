import { AssessorPage } from "@/features/assessors/components/assessor-page";

export default async function Page({ params }: { params: Promise<{ assessorId: string }> }) {
  const { assessorId } = await params;
  return <AssessorPage assessorId={assessorId} />;
}
