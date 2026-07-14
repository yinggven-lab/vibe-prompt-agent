"use client";

import { useAppStore } from "@/store/useAppStore";
import {
  BRIEF_FIELD_HINTS,
  BRIEF_FIELD_LABELS,
  REQUIRED_BRIEF_FIELDS,
  getMissingRequiredFields,
  isBriefReady,
  isFieldFilled,
  type BriefFieldKey,
} from "@/domain/brief/schema";
import { ConfirmGenerate } from "@/components/brief/ConfirmGenerate";
import { cn } from "@/lib/utils";

const DISPLAY_ORDER: BriefFieldKey[] = [
  "goal",
  "features",
  "value",
  "stack",
  "style",
  "audience",
  "scene",
  "deliverable",
  "constraints",
  "examples",
];

export function BriefPanel() {
  const conversation = useAppStore((s) =>
    s.conversations.find((c) => c.id === s.activeConversationId) ?? null
  );

  if (!conversation) {
    return (
      <aside className="hidden h-full w-[300px] shrink-0 border-l border-line lg:block" />
    );
  }

  const { brief, status } = conversation;
  const ready = isBriefReady(brief);
  const missing = getMissingRequiredFields(brief);
  const filledRequired = REQUIRED_BRIEF_FIELDS.length - missing.length;

  return (
    <aside className="hidden h-full w-[300px] shrink-0 flex-col border-l border-line bg-bg/30 lg:flex">
      <div className="border-b border-line px-5 py-4">
        <p className="text-[11px] uppercase tracking-[0.12em] text-fg-faint">
          结构化需求
        </p>
        <p className="mt-2 text-[13px] text-fg-muted">
          {filledRequired}/{REQUIRED_BRIEF_FIELDS.length} 必填已齐
        </p>
        <div className="mt-3 h-[2px] overflow-hidden bg-line">
          <div
            className="h-full bg-accent transition-all duration-500"
            style={{
              width: `${(filledRequired / REQUIRED_BRIEF_FIELDS.length) * 100}%`,
            }}
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-5 py-4">
        <ul className="space-y-5">
          {DISPLAY_ORDER.map((key) => {
            const filled = isFieldFilled(brief, key);
            const required = REQUIRED_BRIEF_FIELDS.includes(key);
            return (
              <li key={key} className="animate-soft-in">
                <div className="flex items-baseline justify-between gap-2">
                  <span
                    className={cn(
                      "text-[12px] font-medium",
                      filled ? "text-fg" : "text-fg-faint"
                    )}
                  >
                    {BRIEF_FIELD_LABELS[key]}
                    {required && !filled && (
                      <span className="ml-1 text-fg-faint">· 缺</span>
                    )}
                    {!required && (
                      <span className="ml-1 font-normal text-fg-faint">可选</span>
                    )}
                  </span>
                </div>
                {filled ? (
                  key === "features" ? (
                    <ul className="mt-1.5 space-y-1 text-[13px] leading-snug text-fg-muted">
                      {brief.features.map((f) => (
                        <li key={f}>· {f}</li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-1.5 text-[13px] leading-snug text-fg-muted whitespace-pre-wrap">
                      {brief[key]}
                    </p>
                  )
                ) : (
                  <p className="mt-1.5 text-[12px] leading-snug text-fg-faint">
                    {BRIEF_FIELD_HINTS[key]}
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      </div>

      <div className="border-t border-line px-5 py-4">
        {ready && status !== "generated" && <ConfirmGenerate />}
        {status === "generated" && (
          <p className="text-[12px] leading-relaxed text-fg-muted">
            已生成。可在对话区复制；若要改需求，继续对话即可。
          </p>
        )}
        {!ready && (
          <p className="text-[12px] leading-relaxed text-fg-faint">
            补齐必填项后即可确认并生成。
          </p>
        )}
      </div>
    </aside>
  );
}
