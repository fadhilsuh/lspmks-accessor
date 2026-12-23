import { LeadsPage } from "@/features/leads/components/leads-page";

export default async function Page({ searchParams }: { searchParams: Promise<{ lead?: string }> }) {
  const { lead } = await searchParams;
  return <LeadsPage initialLead={lead} />;
}
