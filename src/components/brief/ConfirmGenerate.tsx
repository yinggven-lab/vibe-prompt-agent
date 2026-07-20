"use client";

import { useState } from "react";
import { useAppStore } from "@/store/useAppStore";
import { isDynamicBriefReady } from "@/domain/workstation/schema";

export function ConfirmGenerate({ workstationId }: { workstationId: string }) {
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
  const setStatus = useAppStore((s) => s.setStatus);
  const setGeneratedPrompt = useAppStore((s) => s.setGeneratedPrompt);
  const appendMessage = useAppStore((s) => s.appendMessage);
  const isGenerating = useAppStore((s) => s.isGenerating);
  const setGenerating = useAppStore((s) => s.setGenerating);
  const [error, setError] = useState<string | null>(null);

  const ready =
    workstation &&
    conversation &&
    isDynamicBriefReady(conversation.dynamicBrief, workstation.fields);

  if (!workstation || !conversation || !ready) return null;

  async function generate() {
    if (!conversation || !workstation || isGenerating) return;
    setError(null);
    setGenerating(true);
    await setStatus(conversation.id, "confirmed");

    try {
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          agentMode: workstation.templateKey,
          fields: workstation.fields,
          outputGuide: workstation.outputGuide,
          brief: conversation.dynamicBrief,
          systemPrompt: conversation.systemPromptSnapshot,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "生成失败");

      await setGeneratedPrompt(conversation.id, data.prompt);
      await appendMessage(conversation.id, {
        role: "assistant",
        content: "已根据确认的信息生成文档，可在下方复制。",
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
        请确认右侧摘要无误，再生成可复制的文档。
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
