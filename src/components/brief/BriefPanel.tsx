"use client";

import { useEffect, useState } from "react";
import { ChevronRight } from "lucide-react";
import { useAppStore } from "@/store/useAppStore";
import {
  isDynamicBriefReady,
  isDynamicFieldFilled,
  type WorkstationField,
} from "@/domain/workstation/schema";
import { ConfirmGenerate } from "@/components/brief/ConfirmGenerate";
import { cn } from "@/lib/utils";

function FieldContent({
  field,
  value,
}: {
  field: WorkstationField;
  value: string | string[] | undefined;
}) {
  if (!value || (Array.isArray(value) && value.length === 0) || value === "") {
    return (
      <p className="text-[12px] leading-relaxed text-fg-faint">{field.hint}</p>
    );
  }
  if (Array.isArray(value)) {
    return (
      <ul className="space-y-1.5 text-[13px] leading-snug text-fg-muted">
        {value.map((f) => (
          <li key={f}>· {f}</li>
        ))}
      </ul>
    );
  }
  return (
    <p className="text-[13px] leading-relaxed text-fg-muted whitespace-pre-wrap">
      {value}
    </p>
  );
}

export function BriefPanel({ workstationId }: { workstationId: string }) {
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

  const [listOpen, setListOpen] = useState(false);
  const [openField, setOpenField] = useState<string | null>(null);

  useEffect(() => {
    setListOpen(false);
    setOpenField(null);
  }, [conversation?.id, workstationId]);

  if (!workstation || !conversation) {
    return (
      <aside className="hidden h-full w-[280px] shrink-0 border-l border-line lg:block" />
    );
  }

  const { fields } = workstation;
  const brief = conversation.dynamicBrief;
  const required = fields.filter((f) => f.required);
  const filledRequired = required.filter((f) =>
    isDynamicFieldFilled(brief, f)
  ).length;
  const progress = required.length
    ? filledRequired / required.length
    : 0;
  const ready = isDynamicBriefReady(brief, fields);
  const { status } = conversation;

  return (
    <aside className="hidden h-full w-[280px] shrink-0 flex-col border-l border-line bg-bg/30 lg:flex">
      <div className="flex-1 overflow-y-auto px-3 py-4">
        <button
          type="button"
          onClick={() => {
            setListOpen((v) => !v);
            if (listOpen) setOpenField(null);
          }}
          className="flex w-full items-center gap-2 rounded-md px-2 py-2.5 text-left transition-colors hover:bg-black/[0.03]"
        >
          <ChevronRight
            className={cn(
              "size-3.5 shrink-0 text-fg-faint transition-transform duration-200",
              listOpen && "rotate-90"
            )}
            strokeWidth={1.75}
          />
          <span className="min-w-0 flex-1">
            <span className="block text-[13px] text-fg">结构化库</span>
            <span className="mt-0.5 block text-[12px] text-fg-muted">
              已收集 {filledRequired}/{required.length} 项必填
            </span>
          </span>
        </button>

        <div className="mx-2 mt-1 h-[2px] overflow-hidden bg-line">
          <div
            className="h-full bg-accent transition-all duration-500"
            style={{ width: `${progress * 100}%` }}
          />
        </div>

        {listOpen && (
          <ul className="mt-2 animate-fade-up space-y-0.5 pl-1">
            {fields.map((field) => {
              const filled = isDynamicFieldFilled(brief, field);
              const isOpen = openField === field.key;
              return (
                <li key={field.key}>
                  <button
                    type="button"
                    onClick={() =>
                      setOpenField((prev) =>
                        prev === field.key ? null : field.key
                      )
                    }
                    className="flex w-full items-center gap-2 rounded-md px-2 py-2 text-left transition-colors hover:bg-black/[0.03]"
                  >
                    <ChevronRight
                      className={cn(
                        "size-3 shrink-0 text-fg-faint transition-transform duration-200",
                        isOpen && "rotate-90"
                      )}
                      strokeWidth={1.75}
                    />
                    <span
                      className={cn(
                        "size-1.5 shrink-0 rounded-full",
                        filled ? "bg-accent" : "bg-line-strong"
                      )}
                    />
                    <span
                      className={cn(
                        "text-[13px]",
                        filled ? "text-fg" : "text-fg-faint"
                      )}
                    >
                      {field.label}
                    </span>
                    {field.required && !filled && (
                      <span className="text-[11px] text-fg-faint">缺</span>
                    )}
                    {!field.required && (
                      <span className="text-[11px] text-fg-faint">可选</span>
                    )}
                  </button>
                  {isOpen && (
                    <div className="animate-fade-up py-1.5 pr-2 pl-9">
                      <FieldContent field={field} value={brief[field.key]} />
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className="border-t border-line px-5 py-4">
        {ready && status !== "generated" && (
          <ConfirmGenerate workstationId={workstationId} />
        )}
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
