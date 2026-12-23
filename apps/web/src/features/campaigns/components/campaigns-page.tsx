"use client";

import { type FormEvent, useState } from "react";
import { toast } from "sonner";
import {
  certifications,
  industries,
  industryLabel,
  potentialLabels,
} from "@/features/candidates/types";
import { channelLabels, channels } from "@/features/leads/types";
import { errorMessage } from "@/shared/api/client";
import {
  useCreateCampaign,
  useListCampaigns,
  usePreviewCampaign,
  useSendCampaign,
} from "@/shared/api/generated";
import type {
  CampaignIn,
  CampaignOut,
  Certification,
  Channel,
  LeadPotential,
} from "@/shared/api/generated/model";
import { formatDateTime } from "@/shared/lib/format";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import { ConfirmDialog } from "@/shared/ui/confirm-dialog";
import { Field, FieldLabel } from "@/shared/ui/field";
import { Input } from "@/shared/ui/input";
import { NativeSelect } from "@/shared/ui/native-select";
import { PageHeader } from "@/shared/ui/page-header";
import { Panel } from "@/shared/ui/panel";
import { EmptyState, ErrorState, LoadingState } from "@/shared/ui/query-state";
import { campaignStatusLabels, campaignStatusVariants } from "../types";

export function CampaignsPage() {
  const list = useListCampaigns();
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Kampanye"
        description="Pilih audiens, tinjau setiap pesan, lalu setujui pengirimannya."
      />
      <Builder />
      {list.isPending && <LoadingState message="Memuat kampanye…" />}
      {list.isError && (
        <ErrorState
          message={errorMessage(list.error, "Kampanye gagal dimuat.")}
          onRetry={() => list.refetch()}
        />
      )}
      {list.data?.items.length === 0 && (
        <EmptyState title="Belum ada kampanye" description="Buat yang pertama di atas." />
      )}
      {list.data?.items.map((campaign) => (
        <Campaign key={campaign.id} campaign={campaign} />
      ))}
    </div>
  );
}

function Builder() {
  const preview = usePreviewCampaign();
  const create = useCreateCampaign();
  // The request that was previewed: what gets generated is exactly what was shown.
  const [request, setRequest] = useState<CampaignIn>();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const text = (name: string) => String(form.get(name) ?? "");
    const data: CampaignIn = {
      name: text("name"),
      channel: text("channel") as Channel,
      audience_filter: {
        potential: (text("potential") || null) as LeadPotential | null,
        certification: (text("certification") || null) as Certification | null,
        industry: text("industry") || null,
      },
    };
    preview.mutate(
      { data },
      {
        onSuccess: () => setRequest(data),
        onError: (error) => toast.error(errorMessage(error, "Pratinjau gagal")),
      },
    );
  }

  const recipients = request ? (preview.data?.items ?? []) : [];

  return (
    <Panel title="Kampanye baru">
      {/* Any edit discards the preview. */}
      <form
        onSubmit={submit}
        onChange={() => setRequest(undefined)}
        className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5"
      >
        <Field>
          <FieldLabel htmlFor="campaign-name">Nama kampanye</FieldLabel>
          <Input id="campaign-name" name="name" required minLength={3} maxLength={200} />
        </Field>
        <Field>
          <FieldLabel htmlFor="campaign-channel">Kanal</FieldLabel>
          <NativeSelect id="campaign-channel" name="channel">
            {channels.map((value) => (
              <option key={value} value={value}>
                {channelLabels[value]}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field>
          <FieldLabel htmlFor="campaign-potential">Potensi</FieldLabel>
          <NativeSelect id="campaign-potential" name="potential">
            <option value="">Semua</option>
            {Object.entries(potentialLabels).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field>
          <FieldLabel htmlFor="campaign-certification">Sertifikasi</FieldLabel>
          <NativeSelect id="campaign-certification" name="certification">
            <option value="">Semua</option>
            {certifications.map((value) => (
              <option key={value}>{value}</option>
            ))}
          </NativeSelect>
        </Field>
        <Field>
          <FieldLabel htmlFor="campaign-industry">Industri</FieldLabel>
          <NativeSelect id="campaign-industry" name="industry">
            <option value="">Semua</option>
            {industries.map((value) => (
              <option key={value} value={value}>
                {industryLabel(value)}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Button type="submit" variant="outline" disabled={preview.isPending}>
          {preview.isPending ? "Memuat…" : "Pratinjau audiens"}
        </Button>
      </form>
      {request && (
        <div className="flex flex-col gap-3">
          <p role="status" className="text-sm font-medium">
            {recipients.length} penerima
          </p>
          <ul className="flex max-h-72 flex-col gap-2 overflow-y-auto">
            {recipients.map((person) => (
              <li key={person.lead_id} className="rounded-lg border p-3 text-sm">
                <p className="font-medium">
                  {person.name} · {person.company}
                </p>
                <p className="text-muted-foreground whitespace-pre-line">{person.message}</p>
              </li>
            ))}
          </ul>
          <Button
            className="self-start"
            disabled={recipients.length === 0 || create.isPending}
            onClick={() =>
              create.mutate(
                { data: request },
                {
                  onSuccess: () => {
                    toast.success("Draf pesan kampanye dibuat");
                    setRequest(undefined);
                  },
                  onError: (error) => toast.error(errorMessage(error, "Kampanye gagal dibuat")),
                },
              )
            }
          >
            Buat draf pesan
          </Button>
        </div>
      )}
    </Panel>
  );
}

function Campaign({ campaign }: { campaign: CampaignOut }) {
  const send = useSendCampaign();
  const [confirming, setConfirming] = useState(false);
  const count = campaign.actions.length;

  return (
    <Panel
      title={campaign.name}
      description={`${channelLabels[campaign.channel]} · ${count} penerima · ${formatDateTime(campaign.created_at)}`}
      action={
        <Badge variant={campaignStatusVariants[campaign.status]}>
          {campaignStatusLabels[campaign.status]}
        </Badge>
      }
    >
      <details>
        <summary className="cursor-pointer text-sm">Lihat pesan</summary>
        <ul className="mt-2 flex max-h-72 flex-col gap-2 overflow-y-auto">
          {campaign.actions.map((action) => (
            <li key={action.id} className="rounded-lg border p-3 text-sm">
              <p className="font-medium">{action.recipient}</p>
              <p className="text-muted-foreground whitespace-pre-line">{action.message}</p>
            </li>
          ))}
        </ul>
      </details>
      {campaign.status === "proposed" && (
        <Button className="self-start" onClick={() => setConfirming(true)}>
          Setujui & kirim
        </Button>
      )}
      {confirming && (
        <ConfirmDialog
          title="Kirim kampanye?"
          description={`${count} pesan akan dikirim melalui penyedia simulasi.`}
          confirmLabel="Setujui & kirim"
          pending={send.isPending}
          onClose={() => setConfirming(false)}
          onConfirm={() =>
            send.mutate(
              { campaignId: campaign.id },
              {
                onSuccess: (result) => {
                  if (result.status === "completed") toast.success("Kampanye terkirim (simulasi)");
                  else toast.error("Sebagian pesan gagal dikirim");
                  setConfirming(false);
                },
                onError: (error) => toast.error(errorMessage(error, "Pengiriman gagal")),
              },
            )
          }
        />
      )}
    </Panel>
  );
}
