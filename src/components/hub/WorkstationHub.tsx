"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Plus, Trash2 } from "lucide-react";
import { useAppStore } from "@/store/useAppStore";
import type { WorkstationDesignResult } from "@/lib/ai/designWorkstation";

export function WorkstationHub() {
  const router = useRouter();
  const workstations = useAppStore((s) => s.workstations);
  const createWorkstation = useAppStore((s) => s.createWorkstation);
  const deleteWorkstation = useAppStore((s) => s.deleteWorkstation);

  const [open, setOpen] = useState(false);
  const [description, setDescription] = useState("");
  const [designing, setDesigning] = useState(false);
  const [design, setDesign] = useState<WorkstationDesignResult | null>(null);
  const [error, setError] = useState("");
  const [creating, setCreating] = useState(false);

  const sorted = useMemo(
    () =>
      [...workstations].sort((a, b) => {
        if (a.builtIn && !b.builtIn) return -1;
        if (!a.builtIn && b.builtIn) return 1;
        return b.updatedAt - a.updatedAt;
      }),
    [workstations]
  );

  async function onDesign() {
    const text = description.trim();
    if (!text || designing) return;
    setDesigning(true);
    setError("");
    setDesign(null);
    try {
      const res = await fetch("/api/workstations/design", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ description: text }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "设计失败");
      setDesign(data.design);
    } catch (e) {
      setError(e instanceof Error ? e.message : "设计失败");
    } finally {
      setDesigning(false);
    }
  }

  async function onConfirmCreate() {
    if (!design || creating) return;
    setCreating(true);
    try {
      const id = await createWorkstation({
        name: design.name,
        description: design.description,
        sourceDescription: description.trim(),
        keywords: design.keywords,
        fields: design.fields,
        systemPrompt: design.systemPrompt,
        outputGuide: design.outputGuide,
        emptyTitle: design.emptyTitle,
        emptyBody: design.emptyBody,
        placeholder: design.placeholder,
        builtIn: false,
      });
      setOpen(false);
      setDescription("");
      setDesign(null);
      router.push(`/w/${id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "创建失败");
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="mx-auto max-w-[880px] px-6 py-14 animate-fade-up">
      <header className="mb-10">
        <p className="font-[family-name:var(--font-display)] text-4xl tracking-tight text-fg">
          工作台
        </p>
        <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-fg-muted">
          每个工作站都是「对话收集 → 结构化库 → 生成文档」。用自然语言描述你要的站，系统会拆关键词并生成 Agent。
        </p>
      </header>

      <div className="mb-8 flex items-center gap-3">
        <button
          type="button"
          onClick={() => {
            setOpen(true);
            setDesign(null);
            setError("");
          }}
          className="inline-flex items-center gap-2 rounded-md bg-accent px-4 py-2.5 text-[13px] text-white"
        >
          <Plus className="size-3.5" strokeWidth={1.75} />
          添加工作站
        </button>
      </div>

      <ul className="divide-y divide-line border-t border-line">
        {sorted.map((ws) => (
          <li key={ws.id} className="group flex items-center gap-4 py-5">
            <Link href={`/w/${ws.id}`} className="min-w-0 flex-1">
              <p className="text-[16px] text-fg">{ws.name}</p>
              <p className="mt-1 text-[13px] text-fg-muted line-clamp-2">
                {ws.description}
              </p>
              {ws.keywords?.length > 0 && (
                <p className="mt-2 text-[12px] text-fg-faint">
                  {ws.keywords.slice(0, 6).join(" · ")}
                </p>
              )}
            </Link>
            {ws.builtIn ? (
              <span className="text-[11px] text-fg-faint">内置</span>
            ) : (
              <button
                type="button"
                aria-label="删除工作站"
                onClick={() => void deleteWorkstation(ws.id)}
                className="rounded p-1.5 text-fg-faint opacity-0 transition-opacity hover:text-danger group-hover:opacity-100"
              >
                <Trash2 className="size-3.5" strokeWidth={1.5} />
              </button>
            )}
          </li>
        ))}
      </ul>

      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-fg/15 p-4 sm:items-center">
          <div className="w-full max-w-[560px] border border-line bg-bg-elevated p-6 shadow-lg animate-fade-up">
            <p className="text-[11px] uppercase tracking-[0.12em] text-fg-faint">
              新建工作站
            </p>
            <p className="mt-2 text-[15px] text-fg">
              用自然语言描述这个站要收集什么、最终生成什么
            </p>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={5}
              placeholder="例如：帮我做简历收集站，通过对话问教育、工作、项目和技能，最后生成 Markdown 简历…"
              className="mt-4 w-full resize-none border-0 border-t border-line bg-transparent pt-4 text-[14px] leading-relaxed text-fg outline-none placeholder:text-fg-faint"
            />

            {!design && (
              <div className="mt-4 flex gap-3">
                <button
                  type="button"
                  disabled={!description.trim() || designing}
                  onClick={() => void onDesign()}
                  className="rounded-md bg-accent px-4 py-2 text-[13px] text-white disabled:opacity-40"
                >
                  {designing ? "拆解中…" : "生成工作站配置"}
                </button>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="px-3 py-2 text-[13px] text-fg-muted"
                >
                  取消
                </button>
              </div>
            )}

            {error && <p className="mt-3 text-[12px] text-danger">{error}</p>}

            {design && (
              <div className="mt-6 space-y-4 border-t border-line pt-4">
                <div>
                  <p className="text-[13px] text-fg">{design.name}</p>
                  <p className="mt-1 text-[12px] text-fg-muted">
                    {design.description}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-fg-faint">关键词</p>
                  <p className="mt-1 text-[13px] text-fg-muted">
                    {design.keywords.join(" · ")}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-fg-faint">将收集的字段</p>
                  <ul className="mt-1 space-y-1 text-[13px] text-fg-muted">
                    {design.fields.map((f) => (
                      <li key={f.key}>
                        {f.label}
                        {f.required ? "" : "（可选）"}
                      </li>
                    ))}
                  </ul>
                </div>
                <p className="text-[12px] text-fg-faint">
                  System Prompt 已由系统根据描述生成，无需手写。
                </p>
                <div className="flex gap-3">
                  <button
                    type="button"
                    disabled={creating}
                    onClick={() => void onConfirmCreate()}
                    className="rounded-md bg-accent px-4 py-2 text-[13px] text-white disabled:opacity-40"
                  >
                    {creating ? "创建中…" : "确认创建并进入"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setDesign(null)}
                    className="px-3 py-2 text-[13px] text-fg-muted"
                  >
                    重新描述
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
