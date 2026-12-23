import { CandidatePage } from "@/features/candidates/components/candidate-page";

export default async function Page({ params }: { params: Promise<{ candidateId: string }> }) {
  const { candidateId } = await params;
  return <CandidatePage candidateId={candidateId} />;
}
