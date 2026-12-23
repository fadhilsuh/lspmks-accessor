"use client";

import { useState } from "react";
import { toast } from "sonner";
import { errorMessage } from "@/shared/api/client";
import { useGetWorkspace, useResetDemo } from "@/shared/api/generated";
import { Button } from "@/shared/ui/button";
import { ConfirmDialog } from "@/shared/ui/confirm-dialog";
import { Panel } from "@/shared/ui/panel";
import { ErrorState, LoadingState } from "@/shared/ui/query-state";

const INTEGRATIONS = [
  [
    "Mesin AI",
    "Kelayakan ditentukan aturan deterministik; pencocokan asesor, narasi, dan perbandingan CV dibantu OpenAI jika kunci API tersedia.",
  ],
  ["WhatsApp & email", "Penyedia simulasi. Tidak ada pesan yang benar-benar dikirim."],
  ["Persetujuan", "Setiap pengiriman memerlukan tinjauan dan persetujuan manusia."],
  ["Data", "PostgreSQL, terisolasi per perusahaan."],
];

export function WorkspacePanel({ canReset }: { canReset: boolean }) {
  const workspace = useGetWorkspace();
  const reset = useResetDemo();
  const [confirming, setConfirming] = useState(false);

  return (
    <Panel title="Sistem & integrasi" description="Bagaimana aplikasi ini terhubung.">
      {workspace.isPending && <LoadingState message="Memuat informasi sistem…" />}
      {workspace.isError && (
        <ErrorState
          message={errorMessage(workspace.error, "Informasi sistem gagal dimuat.")}
          onRetry={() => workspace.refetch()}
        />
      )}
      {workspace.data && (
        <p className="text-sm">
          Mesin: <strong>{workspace.data.ai_engine}</strong> · Pengiriman:{" "}
          <strong>{workspace.data.provider}</strong> · Mode demo:{" "}
          <strong>{workspace.data.demo_mode ? "aktif" : "nonaktif"}</strong>
        </p>
      )}
      <dl className="grid gap-2 text-sm sm:grid-cols-[10rem_1fr]">
        {INTEGRATIONS.map(([label, body]) => (
          <div key={label} className="contents">
            <dt className="text-muted-foreground">{label}</dt>
            <dd>{body}</dd>
          </div>
        ))}
      </dl>
      {canReset && workspace.data?.demo_mode && (
        <Button variant="outline" className="self-start" onClick={() => setConfirming(true)}>
          Reset data demo
        </Button>
      )}
      {confirming && (
        <ConfirmDialog
          title="Reset data demo?"
          description="Semua kandidat, asesor, lead, pesan, dan aktivitas perusahaan ini dihapus permanen lalu diisi ulang dengan data contoh. Akun pengguna tetap ada."
          confirmLabel="Hapus & isi ulang"
          pending={reset.isPending}
          onClose={() => setConfirming(false)}
          onConfirm={() =>
            reset.mutate(undefined, {
              onSuccess: () => {
                toast.success("Data demo diisi ulang");
                setConfirming(false);
              },
              onError: (error) => toast.error(errorMessage(error, "Reset gagal")),
            })
          }
        />
      )}
    </Panel>
  );
}
