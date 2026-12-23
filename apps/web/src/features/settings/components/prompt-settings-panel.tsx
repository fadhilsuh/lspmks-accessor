"use client";

import { useState } from "react";
import { toast } from "sonner";
import { errorMessage } from "@/shared/api/client";
import {
  useListPromptSettings,
  useResetPromptSetting,
  useUpdatePromptSetting,
} from "@/shared/api/generated";
import type { PromptSettingOut } from "@/shared/api/generated/model";
import { formatDateTime } from "@/shared/lib/format";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import { ConfirmDialog } from "@/shared/ui/confirm-dialog";
import { Field, FieldLabel } from "@/shared/ui/field";
import { Panel } from "@/shared/ui/panel";
import { ErrorState, LoadingState } from "@/shared/ui/query-state";
import { Textarea } from "@/shared/ui/textarea";

export function PromptSettingsPanel() {
  const list = useListPromptSettings();

  return (
    <Panel
      title="Instruksi AI"
      description="Teks ini dipakai saat model menjelaskan penyaringan, menilai kecocokan asesor, dan membandingkan CV. Tanpa kunci API, mesin aturan yang menjawab."
    >
      {list.isPending && <LoadingState message="Memuat instruksi…" />}
      {list.isError && (
        <ErrorState
          message={errorMessage(list.error, "Instruksi gagal dimuat.")}
          onRetry={() => list.refetch()}
        />
      )}
      {list.data?.items.map((item) => (
        <PromptEditor key={item.key} setting={item} />
      ))}
    </Panel>
  );
}

function PromptEditor({ setting }: { setting: PromptSettingOut }) {
  const update = useUpdatePromptSetting();
  const reset = useResetPromptSetting();
  const [text, setText] = useState(setting.instructions);
  const [confirming, setConfirming] = useState(false);
  const dirty = text.trim() !== setting.instructions;
  const busy = update.isPending || reset.isPending;

  return (
    <div className="grid gap-3 rounded-lg border p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-medium">{setting.title}</h3>
        <Badge variant={setting.is_default ? "outline" : "secondary"}>
          {setting.is_default ? "Bawaan" : "Disesuaikan"}
        </Badge>
      </div>
      {!setting.is_default && setting.updated_at && (
        <p className="text-xs text-muted-foreground">
          Diubah {formatDateTime(setting.updated_at)}
          {setting.updated_by_name ? ` oleh ${setting.updated_by_name}` : ""}
        </p>
      )}
      <Field>
        <FieldLabel htmlFor={`prompt-${setting.key}`}>Instruksi</FieldLabel>
        <Textarea
          id={`prompt-${setting.key}`}
          rows={6}
          value={text}
          disabled={busy}
          onChange={(event) => setText(event.target.value)}
        />
      </Field>
      <p className="text-xs text-muted-foreground">
        Sistem selalu menambahkan pengaman: teks CV diperlakukan sebagai data, dan bentuk keluaran
        model tetap divalidasi.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          disabled={busy || !dirty || text.trim().length < 20}
          onClick={() =>
            update.mutate(
              { key: setting.key, data: { instructions: text.trim() } },
              {
                onSuccess: (saved) => {
                  setText(saved.instructions);
                  toast.success("Instruksi disimpan");
                },
                onError: (error) => toast.error(errorMessage(error, "Instruksi gagal disimpan")),
              },
            )
          }
        >
          Simpan
        </Button>
        <Button
          size="sm"
          variant="outline"
          disabled={busy || setting.is_default}
          onClick={() => setConfirming(true)}
        >
          Kembalikan bawaan
        </Button>
      </div>
      {confirming && (
        <ConfirmDialog
          title="Kembalikan instruksi bawaan?"
          description="Teks yang disesuaikan untuk instruksi ini akan dihapus."
          confirmLabel="Kembalikan"
          pending={reset.isPending}
          onClose={() => setConfirming(false)}
          onConfirm={() =>
            reset.mutate(
              { key: setting.key },
              {
                onSuccess: (saved) => {
                  setText(saved.instructions);
                  toast.success("Instruksi dikembalikan ke bawaan");
                  setConfirming(false);
                },
                onError: (error) => toast.error(errorMessage(error, "Reset instruksi gagal")),
              },
            )
          }
        />
      )}
    </div>
  );
}
