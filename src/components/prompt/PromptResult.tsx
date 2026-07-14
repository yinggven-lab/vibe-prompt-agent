"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";

export function PromptResult({ prompt }: { prompt: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    await navigator.clipboard.writeText(prompt);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  }

  return (
    <div className="animate-fade-up border-t border-line pt-8">
      <div className="mb-4 flex items-center justify-between gap-3">
        <p className="text-[11px] uppercase tracking-[0.12em] text-fg-faint">
          Generated Prompt
        </p>
        <button
          type="button"
          onClick={() => void copy()}
          className="inline-flex items-center gap-1.5 text-[13px] text-accent transition-opacity hover:opacity-80"
        >
          {copied ? (
            <>
              <Check className="size-3.5" strokeWidth={2} />
              已复制
            </>
          ) : (
            <>
              <Copy className="size-3.5" strokeWidth={1.75} />
              复制
            </>
          )}
        </button>
      </div>
      <pre className="overflow-x-auto whitespace-pre-wrap font-[family-name:var(--font-mono)] text-[12.5px] leading-relaxed text-fg">
        {prompt}
      </pre>
    </div>
  );
}
