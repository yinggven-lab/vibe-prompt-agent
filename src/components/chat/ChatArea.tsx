"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowUp } from "lucide-react";
import { useAppStore } from "@/store/useAppStore";
import { PromptResult } from "@/components/prompt/PromptResult";
import { ConfirmGenerate } from "@/components/brief/ConfirmGenerate";
import { isBriefReady } from "@/domain/brief/schema";
import { cn } from "@/lib/utils";

export function ChatArea() {
  const conversation = useAppStore((s) =>
    s.conversations.find((c) => c.id === s.activeConversationId) ?? null
  );
  const appendMessage = useAppStore((s) => s.appendMessage);
  const patchBrief = useAppStore((s) => s.patchBrief);
  const setConversationTitle = useAppStore((s) => s.setConversationTitle);
  const isSending = useAppStore((s) => s.isSending);
  const setSending = useAppStore((s) => s.setSending);

  const [input, setInput] = useState("");
  const [error, setError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [conversation?.messages.length, conversation?.generatedPrompt]);

  if (!conversation) {
    return (
      <div className="flex flex-1 items-center justify-center text-fg-muted text-sm">
        创建或选择一个对话
      </div>
    );
  }

  async function send() {
    const text = input.trim();
    if (!text || isSending || !conversation) return;

    setError(null);
    setInput("");
    setSending(true);

    await appendMessage(conversation.id, { role: "user", content: text });

    try {
      const latest = useAppStore.getState().conversations.find(
        (c) => c.id === conversation.id
      );
      if (!latest) throw new Error("会话不存在");

      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: text,
          brief: latest.brief,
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
        await patchBrief(conversation.id, data.briefPatch);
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
      <header className="flex h-14 shrink-0 items-center border-b border-line px-8">
        <h1 className="truncate font-[family-name:var(--font-display)] text-xl tracking-tight text-fg">
          {conversation.title}
        </h1>
      </header>

      <div className="flex-1 overflow-y-auto px-8 py-10">
        <div className="mx-auto max-w-[640px] space-y-8">
          {conversation.messages.length === 0 && (
            <div className="animate-fade-up pt-16">
              <p className="font-[family-name:var(--font-display)] text-3xl tracking-tight text-fg">
                想做点什么？
              </p>
              <p className="mt-4 max-w-md text-[15px] leading-relaxed text-fg-muted">
                用几句话描述你的产品或功能。我会逐步整理成结构化需求，齐全后生成可复制的
                vibecoding prompt。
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

          {isBriefReady(conversation.brief) &&
            conversation.status !== "generated" && (
              <div className="border-t border-line pt-6 lg:hidden">
                <ConfirmGenerate />
              </div>
            )}

          {error && (
            <p className="text-[13px] text-danger">{error}</p>
          )}

          <div ref={bottomRef} />
        </div>
      </div>

      <div className="shrink-0 border-t border-line px-8 py-4">
        <div className="mx-auto flex max-w-[640px] items-end gap-3">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                void send();
              }
            }}
            rows={2}
            placeholder="描述目标、功能、风格参考…"
            className="min-h-[52px] flex-1 resize-none bg-transparent py-3 text-[15px] text-fg outline-none placeholder:text-fg-faint"
          />
          <button
            type="button"
            disabled={!input.trim() || isSending}
            onClick={() => void send()}
            className="mb-1 flex size-9 items-center justify-center rounded-full bg-accent text-white transition-opacity disabled:opacity-30"
            aria-label="发送"
          >
            <ArrowUp className="size-4" strokeWidth={2} />
          </button>
        </div>
      </div>
    </section>
  );
}
