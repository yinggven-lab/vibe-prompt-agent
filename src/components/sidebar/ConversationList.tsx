"use client";

import { useMemo } from "react";
import Link from "next/link";
import { ArrowLeft, Plus, Settings, Trash2 } from "lucide-react";
import { useAppStore } from "@/store/useAppStore";
import { cn } from "@/lib/utils";

export function ConversationList({ workstationId }: { workstationId: string }) {
  const workstation = useAppStore((s) =>
    s.workstations.find((w) => w.id === workstationId)
  );
  const allConversations = useAppStore((s) => s.conversations);
  const conversations = useMemo(
    () => allConversations.filter((c) => c.workstationId === workstationId),
    [allConversations, workstationId]
  );
  const activeId = useAppStore((s) => s.activeByWorkstation[workstationId]);
  const createConversation = useAppStore((s) => s.createConversation);
  const setActive = useAppStore((s) => s.setActiveConversation);
  const remove = useAppStore((s) => s.deleteConversation);

  if (!workstation) {
    return (
      <aside className="flex h-full w-[220px] shrink-0 flex-col border-r border-line px-4 py-6 text-sm text-fg-muted">
        工作站不存在
      </aside>
    );
  }

  return (
    <aside className="flex h-full w-[220px] shrink-0 flex-col border-r border-line bg-bg/40">
      <div className="px-4 pt-5 pb-3">
        <Link
          href="/"
          className="mb-3 inline-flex items-center gap-1 text-[12px] text-fg-faint hover:text-fg"
        >
          <ArrowLeft className="size-3" strokeWidth={1.75} />
          工作台
        </Link>
        <p className="font-[family-name:var(--font-display)] text-[20px] leading-tight tracking-tight text-fg">
          {workstation.name}
        </p>
      </div>

      <div className="px-3 pb-3">
        <button
          type="button"
          onClick={() => void createConversation(workstationId)}
          className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-[13px] text-fg transition-colors hover:bg-accent-soft"
        >
          <Plus className="size-3.5 opacity-70" strokeWidth={1.75} />
          新对话
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-2 pb-4">
        <ul className="space-y-0.5">
          {conversations.map((c) => (
            <li key={c.id} className="group relative">
              <button
                type="button"
                onClick={() => setActive(workstationId, c.id)}
                className={cn(
                  "w-full rounded-md px-2.5 py-2 pr-8 text-left text-[13px] transition-colors",
                  activeId === c.id
                    ? "bg-bg-elevated text-fg shadow-[0_0_0_1px_var(--line)]"
                    : "text-fg-muted hover:bg-black/[0.03] hover:text-fg"
                )}
              >
                <span className="line-clamp-2 leading-snug">{c.title}</span>
              </button>
              <button
                type="button"
                aria-label="删除对话"
                onClick={(e) => {
                  e.stopPropagation();
                  void remove(workstationId, c.id);
                }}
                className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded p-1 text-fg-faint opacity-0 transition-opacity hover:text-danger group-hover:opacity-100"
              >
                <Trash2 className="size-3.5" strokeWidth={1.5} />
              </button>
            </li>
          ))}
        </ul>
      </nav>

      {workstation.templateKey && (
        <div className="border-t border-line p-3">
          <Link
            href={`/settings?mode=${workstation.templateKey}`}
            className="flex items-center gap-2 rounded-md px-2.5 py-2 text-[13px] text-fg-muted transition-colors hover:bg-black/[0.03] hover:text-fg"
          >
            <Settings className="size-3.5" strokeWidth={1.5} />
            设置
          </Link>
        </div>
      )}
    </aside>
  );
}
