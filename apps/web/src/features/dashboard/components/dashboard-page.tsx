"use client";

import Link from "next/link";
import {
  industryLabel,
  potentialLabels,
  potentialVariants,
  screeningLabels,
  screeningVariants,
} from "@/features/candidates/types";
import { errorMessage } from "@/shared/api/client";
import { useGetDashboard, useGetMe } from "@/shared/api/generated";
import type { DashboardOut } from "@/shared/api/generated/model";
import { Badge } from "@/shared/ui/badge";
import { PageHeader } from "@/shared/ui/page-header";
import { Panel } from "@/shared/ui/panel";
import { ErrorState, LoadingState } from "@/shared/ui/query-state";
import { Stat } from "@/shared/ui/stat";
import { Table } from "@/shared/ui/table";

export function DashboardPage() {
  const dashboard = useGetDashboard();
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Ringkasan"
        description="Pandangan yang jelas atas setiap kandidat dan langkah berikutnya."
      />
      {dashboard.isPending && <LoadingState message="Memuat ringkasan…" />}
      {dashboard.isError && (
        <ErrorState
          message={errorMessage(dashboard.error, "Ringkasan gagal dimuat.")}
          onRetry={() => dashboard.refetch()}
        />
      )}
      {dashboard.data && <Overview data={dashboard.data} />}
    </div>
  );
}

function Overview({ data }: { data: DashboardOut }) {
  const role = useGetMe().data?.user.role;
  const certification = role !== "marketing";
  const marketing = role !== "certification";
  const { metrics, insights, recent } = data;
  const rate = metrics.screened ? Math.round((metrics.eligible / metrics.screened) * 100) : 0;
  const cards = [
    { label: "CV disaring", value: metrics.screened, note: "Profil dianalisis" },
    { label: "Kandidat layak", value: metrics.eligible, note: `${rate}% tingkat kelayakan` },
    { label: "Cocok dengan asesor", value: metrics.matched, note: "Rekomendasi tersedia" },
    { label: "Lead potensial", value: metrics.leads, note: "Siap untuk langkah berikutnya" },
    { label: "WhatsApp terkirim", value: metrics.whatsapp, note: "Pengiriman simulasi" },
  ];
  const stages = [
    ["Penyaringan CV", metrics.screened],
    ["Kelayakan", metrics.eligible],
    ["Pencocokan asesor", metrics.matched],
    ["Deteksi lead", metrics.leads],
    ["Keterlibatan", metrics.contacted],
  ] as const;
  const next = [
    {
      title: `${insights.high_potential} profil berpotensi tinggi`,
      body: "Peluang kuat untuk program manajemen risiko lanjutan.",
      href: "/candidates",
      show: certification,
    },
    {
      title: `${insights.awaiting_assessor} kandidat memerlukan asesor`,
      body: "Tinjau rekomendasi dan setujui penugasan.",
      href: "/matching",
      show: certification,
    },
    {
      title: `${insights.ready_for_follow_up} lead siap ditindaklanjuti`,
      body: "Percakapan yang personal mengubah potensi menjadi kemajuan.",
      href: "/leads",
      show: marketing,
    },
  ].filter((item) => item.show);

  return (
    <>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        {cards.map((card) => (
          <Stat key={card.label} {...card} />
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-[3fr_2fr]">
        <Panel title="Alur kerja AI" description="Dari profil menjadi percakapan yang berarti">
          <ol className="grid grid-cols-2 gap-3 sm:grid-cols-3 2xl:grid-cols-5">
            {stages.map(([label, count], index) => (
              <li key={label} className="rounded-lg bg-secondary p-3">
                <p className="text-xs text-muted-foreground">Tahap {index + 1}</p>
                <p className="text-xl font-semibold tabular-nums">{count}</p>
                <p className="text-xs font-medium">{label}</p>
              </li>
            ))}
          </ol>
          <p className="text-xs text-muted-foreground">
            Persetujuan manusia menjaga Anda tetap memegang kendali.
          </p>
        </Panel>
        <Panel title="Wawasan AI" description="Peluang berikutnya">
          <ul className="flex flex-col gap-2">
            {next.map((item) => (
              <li key={item.href}>
                <Link href={item.href} className="block rounded-lg border p-3 hover:bg-muted">
                  <p className="font-medium">{item.title}</p>
                  <p className="text-xs text-muted-foreground">{item.body}</p>
                </Link>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
      <Panel title="Keputusan AI terbaru" description="Rekomendasi yang transparan">
        <Table columns={["Kandidat", "Sertifikasi", "Kelayakan", "Asesor cocok", "Potensi lead"]}>
          {recent.map((candidate) => (
            <tr key={candidate.id}>
              <td>
                {certification ? (
                  <Link
                    className="font-medium hover:underline"
                    href={`/candidates/${candidate.id}`}
                  >
                    {candidate.name}
                  </Link>
                ) : (
                  <span className="font-medium">{candidate.name}</span>
                )}
                <p className="text-xs text-muted-foreground">
                  {candidate.company} · {industryLabel(candidate.industry)}
                </p>
              </td>
              <td>{candidate.certification_selected}</td>
              <td>
                <Badge variant={screeningVariants[candidate.screening_status]}>
                  {screeningLabels[candidate.screening_status]}
                </Badge>
              </td>
              <td>
                {candidate.matches[0] ? (
                  <>
                    {candidate.matches[0].assessor.name}
                    <p className="text-xs text-muted-foreground">
                      {candidate.matches[0].score}% cocok
                    </p>
                  </>
                ) : (
                  "Menunggu kelayakan"
                )}
              </td>
              <td>
                {candidate.lead_score && (
                  <Badge variant={potentialVariants[candidate.lead_score.potential]}>
                    {potentialLabels[candidate.lead_score.potential]} · {candidate.lead_score.score}
                  </Badge>
                )}
              </td>
            </tr>
          ))}
        </Table>
      </Panel>
    </>
  );
}
