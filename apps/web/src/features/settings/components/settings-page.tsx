"use client";

import { canManageMembers } from "@/features/members/rules";
import { roleLabels } from "@/features/members/types";
import { errorMessage } from "@/shared/api/client";
import { useGetMe } from "@/shared/api/generated";
import { formatDateTime } from "@/shared/lib/format";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/ui/card";
import { PageHeader } from "@/shared/ui/page-header";
import { ErrorState, LoadingState } from "@/shared/ui/query-state";
import { AuditLogList } from "./audit-log-list";
import { ChangePasswordForm } from "./change-password-form";
import { PromptSettingsPanel } from "./prompt-settings-panel";
import { WorkspacePanel } from "./workspace-panel";

export function SettingsPage() {
  const me = useGetMe();

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Pengaturan"
        description="Profil, keamanan akun, instruksi AI, dan aktivitas workspace."
      />
      {me.isPending && <LoadingState message="Memuat profil…" />}
      {me.isError && (
        <ErrorState
          message={errorMessage(me.error, "Profil gagal dimuat.")}
          onRetry={() => me.refetch()}
        />
      )}
      {me.data && (
        <>
          <Card>
            <CardHeader>
              <CardTitle>Profil</CardTitle>
              <CardDescription>Data akun Anda di workspace ini.</CardDescription>
            </CardHeader>
            <CardContent>
              <dl className="grid gap-3 text-sm sm:grid-cols-[10rem_1fr]">
                <dt className="text-muted-foreground">Nama</dt>
                <dd>{me.data.user.name}</dd>
                <dt className="text-muted-foreground">Email</dt>
                <dd className="break-all">{me.data.user.email}</dd>
                <dt className="text-muted-foreground">Peran</dt>
                <dd>{roleLabels[me.data.user.role]}</dd>
                <dt className="text-muted-foreground">Perusahaan</dt>
                <dd>{me.data.tenant.name}</dd>
                <dt className="text-muted-foreground">Bergabung</dt>
                <dd>{formatDateTime(me.data.user.created_at)}</dd>
              </dl>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Ganti kata sandi</CardTitle>
              <CardDescription>Sesi di perangkat lain akan ditutup.</CardDescription>
            </CardHeader>
            <CardContent>
              <ChangePasswordForm />
            </CardContent>
          </Card>
          {canManageMembers(me.data.user.role) && <PromptSettingsPanel />}
          {canManageMembers(me.data.user.role) && (
            <Card>
              <CardHeader>
                <CardTitle>Log audit</CardTitle>
                <CardDescription>Perubahan akun dan keamanan terbaru.</CardDescription>
              </CardHeader>
              <CardContent>
                <AuditLogList />
              </CardContent>
            </Card>
          )}
          <WorkspacePanel canReset={canManageMembers(me.data.user.role)} />
        </>
      )}
    </div>
  );
}
