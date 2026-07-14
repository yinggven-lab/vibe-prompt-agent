"use client";

import { useState } from "react";
import { useAppStore } from "@/store/useAppStore";
import { isBriefReady } from "@/domain/brief/schema";

export function ConfirmGenerate() {
  const conversation = useAppStore((s) =>
    s.conversations.find((c) => c.id === s.activeConversationId) ?? null
  );
  const setStatus = useAppStore((s) => s.setStatus);
  const setGeneratedPrompt = useAppStore((s) => s.setGeneratedPrompt);
  const appendMessage = useAppStore((s) => s.appendMessage);
  const isGenerating = useAppStore((s) => s.isGenerating);
  const setGenerating = useAppStore((s) => s.setGenerating);
  const [error, setError] = useState<string | null>(null);

  if (!conversation || !isBriefReady(conversation.brief)) return null;

  async function generate() {
    if (!conversation || isGenerating) return;
    setError(null);
    setGenerating(true);
    await setStatus(conversation.id, "confirmed");

    try {
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          brief: conversation.brief,
          systemPrompt: conversation.systemPromptSnapshot,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "生成失败");

      await setGeneratedPrompt(conversation.id, data.prompt);
      await appendMessage(conversation.id, {
        role: "assistant",
        content: "已根据确认的需求生成 vibecoding prompt，可在下方复制。",
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : "生成失败");
      await setStatus(conversation.id, "ready");
    } finally {
      setGenerating(false);
    }
  }

  return (
    <div>
      <p className="mb-3 text-[12px] leading-relaxed text-fg-muted">
        请确认右侧摘要无误，再生成可复制的 prompt。
      </p>
      <button
        type="button"
        disabled={isGenerating}
        onClick={() => void generate()}
        className="w-full rounded-md bg-accent px-3 py-2.5 text-[13px] text-white transition-opacity hover:opacity-90 disabled:opacity-40"
      >
        {isGenerating ? "生成中…" : "确认需求并生成"}
      </button>
      {error && <p className="mt-2 text-[12px] text-danger">{error}</p>}
    </div>
  );
}
