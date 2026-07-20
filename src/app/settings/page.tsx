"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { StoreHydrator } from "@/components/StoreHydrator";
import { useAppStore } from "@/store/useAppStore";
import { defaultSystemPromptFor } from "@/lib/ai/prompts/defaultSystem";
import { AGENT_MODE_META, type AgentMode } from "@/domain/mode";
import { cn } from "@/lib/utils";

function SettingsForm() {
  const searchParams = useSearchParams();
  const initial =
    searchParams.get("mode") === "ui" ? ("ui" as const) : ("product" as const);

  const settings = useAppStore((s) => s.settings);
  const updateSystemPrompt = useAppStore((s) => s.updateSystemPrompt);
  const resetSystemPrompt = useAppStore((s) => s.resetSystemPrompt);

  const [tab, setTab] = useState<AgentMode>(initial);
  const [drafts, setDrafts] = useState({
    product: settings.systemPrompts.product,
    ui: settings.systemPrompts.ui,
  });
  const [saved, setSaved] = useState(false);
  const [aiStatus, setAiStatus] = useState<{
    mode: string;
    model?: string;
  } | null>(null);

  useEffect(() => {
    setDrafts({
      product: settings.systemPrompts.product,
      ui: settings.systemPrompts.ui,
    });
  }, [settings.systemPrompts.product, settings.systemPrompts.ui]);

  useEffect(() => {
    const m = searchParams.get("mode");
    if (m === "ui" || m === "product") setTab(m);
  }, [searchParams]);

  useEffect(() => {
    void fetch("/api/ai/status")
      .then((r) => r.json())
      .then(setAiStatus)
      .catch(() => setAiStatus(null));
  }, []);

  async function save() {
    await updateSystemPrompt(tab, drafts[tab]);
    setSaved(true);
    window.setTimeout(() => setSaved(false), 1500);
  }

  const backHref = AGENT_MODE_META[tab].href;

  return (
    <div className="mx-auto max-w-[720px] px-6 py-12 animate-fade-up">
      <Link
        href={backHref}
        className="inline-flex items-center gap-1.5 text-[13px] text-fg-muted transition-colors hover:text-fg"
      >
        <ArrowLeft className="size-3.5" strokeWidth={1.75} />
        返回对话
      </Link>

      <h1 className="mt-8 font-[family-name:var(--font-display)] text-3xl tracking-tight text-fg">
        设置
      </h1>
      <p className="mt-3 max-w-lg text-[14px] leading-relaxed text-fg-muted">
        两种模式各自保存独立的 System Prompt。新对话会快照对应模式的当前版本；已有对话不受影响。
      </p>

      {aiStatus && (
        <p className="mt-6 text-[12px] text-fg-faint">
          AI 模式：
          {aiStatus.mode === "llm"
            ? `LLM · ${aiStatus.model}`
            : "Mock（未配置 API Key）"}
        </p>
      )}

      <div className="mt-8 flex gap-1 border-b border-line">
        {(Object.keys(AGENT_MODE_META) as AgentMode[]).map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => setTab(m)}
            className={cn(
              "px-3 py-2 text-[13px] transition-colors",
              tab === m
                ? "border-b-2 border-accent text-fg"
                : "text-fg-muted hover:text-fg"
            )}
          >
            {AGENT_MODE_META[m].label}
          </button>
        ))}
      </div>

      <label className="mt-6 block">
        <span className="text-[11px] uppercase tracking-[0.12em] text-fg-faint">
          {AGENT_MODE_META[tab].label} · System Prompt
        </span>
        <textarea
          value={drafts[tab]}
          onChange={(e) =>
            setDrafts((prev) => ({ ...prev, [tab]: e.target.value }))
          }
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
          保存当前模式
        </button>
        <button
          type="button"
          onClick={() => {
            const def = defaultSystemPromptFor(tab);
            setDrafts((prev) => ({ ...prev, [tab]: def }));
            void resetSystemPrompt(tab);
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
      <Suspense
        fallback={
          <div className="flex h-full items-center justify-center text-fg-muted text-sm">
            加载设置…
          </div>
        }
      >
        <SettingsForm />
      </Suspense>
    </StoreHydrator>
  );
}
