"use client";

import Link from "next/link";
import { roleLabels } from "@/features/members/types";
import { errorMessage } from "@/shared/api/client";
import { useGetMe } from "@/shared/api/generated";
import { Button } from "@/shared/ui/button";
import { PageHeader } from "@/shared/ui/page-header";
import { Panel } from "@/shared/ui/panel";
import { ErrorState, LoadingState } from "@/shared/ui/query-state";
import { type GuideSection, guideFor } from "../content";

export function GuidePage() {
  const me = useGetMe();
  const role = me.data?.user.role;
  const sections = role ? guideFor(role) : [];

  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <PageHeader
        title="Panduan penggunaan"
        description={
          role
            ? `Langkah demi langkah untuk peran Anda: ${roleLabels[role]}.`
            : "Langkah demi langkah memakai platform."
        }
      />
      {me.isPending && <LoadingState message="Memuat panduan…" />}
      {me.isError && (
        <ErrorState
          message={errorMessage(me.error, "Panduan gagal dimuat.")}
          onRetry={() => me.refetch()}
        />
      )}
      {role && (
        <>
          <Panel title="Daftar isi">
            <nav aria-label="Daftar isi panduan">
              <ul className="grid gap-1 text-sm sm:grid-cols-2">
                {sections.map((section) => (
                  <li key={section.id}>
                    <a className="hover:underline" href={`#${section.id}`}>
                      {section.title}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          </Panel>
          {sections.map((section) => (
            <Section key={section.id} section={section} />
          ))}
        </>
      )}
    </div>
  );
}

function Section({ section }: { section: GuideSection }) {
  return (
    <section id={section.id} className="scroll-mt-20">
      <Panel title={section.title} description={section.summary}>
        <ol className="list-decimal space-y-2 pl-5 text-sm">
          {section.steps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
        {section.notes && (
          <div className="rounded-lg bg-secondary p-3 text-sm">
            <p className="font-medium">Perlu diketahui</p>
            <ul className="mt-1 list-disc space-y-1 pl-5">
              {section.notes.map((note) => (
                <li key={note}>{note}</li>
              ))}
            </ul>
          </div>
        )}
        {section.link && (
          <Button asChild variant="outline" size="sm" className="self-start">
            <Link href={section.link.href}>{section.link.label}</Link>
          </Button>
        )}
      </Panel>
    </section>
  );
}
