"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowUp } from "lucide-react";
import { useAppStore } from "@/store/useAppStore";
import { PromptResult } from "@/components/prompt/PromptResult";
import { ConfirmGenerate } from "@/components/brief/ConfirmGenerate";
import { isDynamicBriefReady } from "@/domain/workstation/schema";
import type { DynamicBrief } from "@/domain/workstation/schema";
import { cn } from "@/lib/utils";

export function ChatArea({ workstationId }: { workstationId: string }) {
  const workstation = useAppStore((s) =>
    s.workstations.find((w) => w.id === workstationId)
  );
  const conversation = useAppStore((s) => {
    const id = s.activeByWorkstation[workstationId];
    return (
      s.conversations.find(
        (c) => c.id === id && c.workstationId === workstationId
      ) ?? null
    );
  });
  const appendMessage = useAppStore((s) => s.appendMessage);
  const patchDynamicBrief = useAppStore((s) => s.patchDynamicBrief);
  const setConversationTitle = useAppStore((s) => s.setConversationTitle);
  const isSending = useAppStore((s) => s.isSending);
  const setSending = useAppStore((s) => s.setSending);

  const [input, setInput] = useState("");
  const [error, setError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [conversation?.messages.length, conversation?.generatedPrompt]);

  if (!workstation) {
    return (
      <div className="flex flex-1 items-center justify-center text-fg-muted text-sm">
        工作站不存在
      </div>
    );
  }

  if (!conversation) {
    return (
      <div className="flex flex-1 items-center justify-center text-fg-muted text-sm">
        创建或选择一个对话
      </div>
    );
  }

  const ready = isDynamicBriefReady(
    conversation.dynamicBrief,
    workstation.fields
  );

  async function send() {
    const text = input.trim();
    if (!text || isSending || !conversation || !workstation) return;

    setError(null);
    setInput("");
    setSending(true);

    await appendMessage(conversation.id, { role: "user", content: text });

    try {
      const latest = useAppStore
        .getState()
        .conversations.find((c) => c.id === conversation.id);
      if (!latest) throw new Error("会话不存在");

      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: text,
          agentMode: workstation.templateKey,
          fields: workstation.fields,
          brief: latest.dynamicBrief,
          messages: latest.messages.map((m) => ({
            role: m.role,
            content: m.content,
          })),
          systemPrompt: latest.systemPromptSnapshot,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "请求失败");

      if (data.briefPatch && Object.keys(data.briefPatch).length > 0) {
        await patchDynamicBrief(
          conversation.id,
          data.briefPatch as DynamicBrief,
          workstation.fields
        );
      }
      if (data.suggestedTitle) {
        await setConversationTitle(conversation.id, data.suggestedTitle);
      }
      await appendMessage(conversation.id, {
        role: "assistant",
        content: data.assistantMessage,
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : "发送失败");
      await appendMessage(conversation.id, {
        role: "assistant",
        content: "抱歉，这一轮处理失败了。请稍后再试。",
      });
    } finally {
      setSending(false);
    }
  }

  return (
    <section className="flex min-w-0 flex-1 flex-col">
      <header className="flex h-14 shrink-0 items-center gap-3 border-b border-line px-8">
        <h1 className="truncate font-[family-name:var(--font-display)] text-xl tracking-tight text-fg">
          {conversation.title}
        </h1>
      </header>

      <div className="flex-1 overflow-y-auto px-8 py-10">
        <div className="mx-auto max-w-[640px] space-y-8">
          {conversation.messages.length === 0 && (
            <div className="animate-fade-up pt-16">
              <p className="font-[family-name:var(--font-display)] text-3xl tracking-tight text-fg">
                {workstation.emptyTitle}
              </p>
              <p className="mt-4 max-w-md text-[15px] leading-relaxed text-fg-muted">
                {workstation.emptyBody}
              </p>
            </div>
          )}

          {conversation.messages.map((m) => (
            <div
              key={m.id}
              className={cn(
                "animate-fade-up text-[15px] leading-relaxed whitespace-pre-wrap",
                m.role === "user" ? "text-fg" : "text-fg-muted"
              )}
            >
              {m.role === "user" && (
                <span className="mb-1.5 block text-[11px] uppercase tracking-[0.12em] text-fg-faint">
                  You
                </span>
              )}
              {m.role === "assistant" && (
                <span className="mb-1.5 block text-[11px] uppercase tracking-[0.12em] text-fg-faint">
                  Agent
                </span>
              )}
              {m.content}
            </div>
          ))}

          {isSending && (
            <p className="animate-soft-in text-[13px] text-fg-faint">思考中…</p>
          )}

          {conversation.generatedPrompt && (
            <PromptResult prompt={conversation.generatedPrompt} />
          )}

          {ready && conversation.status !== "generated" && (
            <div className="border-t border-line pt-6 lg:hidden">
              <ConfirmGenerate workstationId={workstationId} />
            </div>
          )}

          {error && <p className="text-[13px] text-danger">{error}</p>}
          <div ref={bottomRef} />
        </div>
      </div>

      <div className="shrink-0 px-8 pb-6 pt-2">
        <div className="mx-auto flex max-w-[640px] items-end gap-2 rounded-xl border border-line bg-bg-elevated px-3 py-2 shadow-[0_4px_20px_rgba(26,26,24,0.08)]">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                void send();
              }
            }}
            rows={1}
            placeholder={workstation.placeholder}
            className="max-h-[120px] min-h-[40px] flex-1 resize-none bg-transparent py-2 text-[15px] leading-snug text-fg outline-none placeholder:text-fg-faint"
          />
          <button
            type="button"
            disabled={!input.trim() || isSending}
            onClick={() => void send()}
            className="mb-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-accent text-white transition-opacity disabled:opacity-30"
            aria-label="发送"
          >
            <ArrowUp className="size-3.5" strokeWidth={2} />
          </button>
        </div>
      </div>
    </section>
  );
}
