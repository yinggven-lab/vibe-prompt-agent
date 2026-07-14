"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { StoreHydrator } from "@/components/StoreHydrator";
import { useAppStore } from "@/store/useAppStore";
import { DEFAULT_SYSTEM_PROMPT } from "@/lib/ai/prompts/defaultSystem";

function SettingsForm() {
  const settings = useAppStore((s) => s.settings);
  const updateSettings = useAppStore((s) => s.updateSettings);
  const resetSystemPrompt = useAppStore((s) => s.resetSystemPrompt);
  const [draft, setDraft] = useState(settings.customSystemPrompt);
  const [saved, setSaved] = useState(false);
  const [aiStatus, setAiStatus] = useState<{
    mode: string;
    model?: string;
    reason?: string;
  } | null>(null);

  useEffect(() => {
    setDraft(settings.customSystemPrompt);
  }, [settings.customSystemPrompt]);

  useEffect(() => {
    void fetch("/api/ai/status")
      .then((r) => r.json())
      .then(setAiStatus)
      .catch(() => setAiStatus(null));
  }, []);

  async function save() {
    await updateSettings(draft);
    setSaved(true);
    window.setTimeout(() => setSaved(false), 1500);
  }

  return (
    <div className="mx-auto max-w-[720px] px-6 py-12 animate-fade-up">
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 text-[13px] text-fg-muted transition-colors hover:text-fg"
      >
        <ArrowLeft className="size-3.5" strokeWidth={1.75} />
        返回对话
      </Link>

      <h1 className="mt-8 font-[family-name:var(--font-display)] text-3xl tracking-tight text-fg">
        设置
      </h1>
      <p className="mt-3 max-w-lg text-[14px] leading-relaxed text-fg-muted">
        自定义 Agent 的 System Prompt。新对话会快照当前版本；已有对话不受影响。
      </p>

      {aiStatus && (
        <p className="mt-6 text-[12px] text-fg-faint">
          AI 模式：{aiStatus.mode === "llm" ? `LLM · ${aiStatus.model}` : "Mock（未配置 API Key）"}
        </p>
      )}

      <label className="mt-8 block">
        <span className="text-[11px] uppercase tracking-[0.12em] text-fg-faint">
          System Prompt
        </span>
        <textarea
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          rows={22}
          className="mt-3 w-full resize-y border-0 border-t border-line bg-transparent pt-4 font-[family-name:var(--font-mono)] text-[12.5px] leading-relaxed text-fg outline-none"
        />
      </label>

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => void save()}
          className="rounded-md bg-accent px-4 py-2 text-[13px] text-white transition-opacity hover:opacity-90"
        >
          保存
        </button>
        <button
          type="button"
          onClick={() => {
            setDraft(DEFAULT_SYSTEM_PROMPT);
            void resetSystemPrompt();
          }}
          className="rounded-md px-4 py-2 text-[13px] text-fg-muted transition-colors hover:text-fg"
        >
          恢复默认
        </button>
        {saved && (
          <span className="text-[12px] text-accent animate-soft-in">已保存</span>
        )}
      </div>
    </div>
  );
}

export default function SettingsPage() {
  return (
    <StoreHydrator>
      <SettingsForm />
    </StoreHydrator>
  );
}
