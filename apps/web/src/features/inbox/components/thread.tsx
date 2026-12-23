"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { channelLabels, channels } from "@/features/leads/types";
import { errorMessage } from "@/shared/api/client";
import {
  useListThreadMessages,
  useMarkConversationRead,
  useSendReply,
  useSimulateReply,
} from "@/shared/api/generated";
import type { Channel, ConversationOut } from "@/shared/api/generated/model";
import { cn } from "@/shared/lib/cn";
import { formatDateTime } from "@/shared/lib/format";
import { Button } from "@/shared/ui/button";
import { NativeSelect } from "@/shared/ui/native-select";
import { Panel } from "@/shared/ui/panel";
import { ErrorState, LoadingState } from "@/shared/ui/query-state";
import { Textarea } from "@/shared/ui/textarea";
import { type Draft, editDraft } from "../draft";
import { POLL_MS } from "./inbox-page";

export function Thread({
  conversation,
  demo,
  draft,
  onDraft,
  onBack,
}: {
  conversation: ConversationOut;
  demo: boolean;
  draft: Draft | undefined;
  onDraft: (draft: Draft | undefined) => void;
  onBack: () => void;
}) {
  const leadId = conversation.lead_id;
  const thread = useListThreadMessages(leadId, { query: { refetchInterval: POLL_MS } });
  const { mutate: markRead } = useMarkConversationRead();
  const send = useSendReply();
  const simulate = useSimulateReply();
  const [channel, setChannel] = useState<Channel>(conversation.last_channel);
  const [reply, setReply] = useState("Saya tertarik. Bisa kirim jadwal dan biayanya?");
  const messages = thread.data?.items ?? [];
  const lastUnread = messages.findLast((message) => message.unread)?.id;

  // Keep the newest message in view; only the list scrolls, not the page.
  const list = useRef<HTMLOListElement>(null);
  const newest = messages.at(-1)?.id;
  useEffect(() => {
    if (newest && list.current) list.current.scrollTop = list.current.scrollHeight;
  }, [newest]);

  useEffect(() => {
    if (lastUnread) markRead({ leadId, data: { up_to_id: lastUnread } });
  }, [lastUnread, leadId, markRead]);

  function submit() {
    if (!draft) return;
    send.mutate(
      { leadId, data: { channel, message: draft.text, request_id: draft.requestId } },
      {
        onSuccess: (result) => {
          if (result.state !== "completed") {
            toast.error("Pengiriman gagal. Ubah pesan untuk mencoba lagi.");
            return;
          }
          onDraft(undefined);
          toast.success("Balasan terkirim (simulasi)");
        },
        onError: (error) => toast.error(errorMessage(error, "Balasan gagal dikirim")),
      },
    );
  }

  return (
    <Panel
      title={conversation.name}
      description={`${conversation.company} · ${conversation.program}`}
      action={
        <Button variant="ghost" size="sm" className="lg:hidden" onClick={onBack}>
          Kembali
        </Button>
      }
    >
      <p className="text-xs text-muted-foreground break-words">
        {conversation.email} · {conversation.phone}
      </p>
      {thread.isPending && <LoadingState message="Memuat pesan…" />}
      {thread.isError && (
        <ErrorState
          message={errorMessage(thread.error, "Pesan gagal dimuat.")}
          onRetry={() => thread.refetch()}
        />
      )}
      {thread.isSuccess && messages.length === 0 && (
        <p className="text-sm text-muted-foreground">Belum ada pesan.</p>
      )}
      <ol ref={list} className="flex max-h-[45dvh] flex-col gap-2 overflow-y-auto">
        {messages.map((message) => (
          <li
            key={message.id}
            className={cn(
              "max-w-[85%] rounded-lg p-3 text-sm",
              message.direction === "incoming"
                ? "self-start bg-muted"
                : "self-end bg-primary text-primary-foreground",
            )}
          >
            <p className="whitespace-pre-line break-words">{message.message}</p>
            <p className="mt-1 text-xs opacity-70">
              {message.direction === "incoming" ? conversation.name : "Tim"} ·{" "}
              {channelLabels[message.channel]} · {formatDateTime(message.created_at)}
            </p>
          </li>
        ))}
      </ol>
      <NativeSelect
        aria-label="Kanal balasan"
        className="self-start"
        value={channel}
        onChange={(event) => setChannel(event.target.value as Channel)}
      >
        {channels.map((value) => (
          <option key={value} value={value}>
            {channelLabels[value]}
          </option>
        ))}
      </NativeSelect>
      <Textarea
        aria-label="Balasan"
        placeholder="Tulis balasan…"
        rows={3}
        maxLength={5000}
        value={draft?.text ?? ""}
        onChange={(event) =>
          onDraft(event.target.value ? editDraft(event.target.value) : undefined)
        }
      />
      <Button
        className="self-end"
        disabled={send.isPending || !draft?.text.trim()}
        onClick={submit}
      >
        {send.isPending ? "Mengirim…" : "Kirim balasan"}
      </Button>
      {demo && (
        <details className="rounded-lg border border-dashed p-3 text-sm">
          <summary className="cursor-pointer">Simulasi balasan kandidat (demo)</summary>
          <div className="mt-2 flex flex-col gap-2">
            <Textarea
              aria-label="Isi balasan simulasi"
              rows={2}
              maxLength={5000}
              value={reply}
              onChange={(event) => setReply(event.target.value)}
            />
            <Button
              variant="outline"
              className="self-start"
              disabled={simulate.isPending || !reply.trim()}
              onClick={() =>
                simulate.mutate(
                  {
                    leadId,
                    data: { channel, message: reply, request_id: crypto.randomUUID() },
                  },
                  {
                    onSuccess: () => toast.success("Balasan simulasi diterima"),
                    onError: (error) => toast.error(errorMessage(error, "Simulasi gagal")),
                  },
                )
              }
            >
              Terima balasan
            </Button>
          </div>
        </details>
      )}
    </Panel>
  );
}
