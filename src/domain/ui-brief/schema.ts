import { z } from "zod";

export const uiBriefSchema = z.object({
  name: z.string().default(""),
  purpose: z.string().default(""),
  anatomy: z.string().default(""),
  visuals: z.string().default(""),
  states: z.string().default(""),
  interaction: z.string().default(""),
  stack: z.string().default(""),
  props: z.string().default(""),
  references: z.string().default(""),
  constraints: z.string().default(""),
});

export type UiBrief = z.infer<typeof uiBriefSchema>;
export type UiBriefFieldKey = keyof UiBrief;

export const REQUIRED_UI_BRIEF_FIELDS: UiBriefFieldKey[] = [
  "name",
  "purpose",
  "anatomy",
  "visuals",
  "states",
  "stack",
];

export const UI_BRIEF_FIELD_LABELS: Record<UiBriefFieldKey, string> = {
  name: "组件名称",
  purpose: "用途",
  anatomy: "结构组成",
  visuals: "视觉效果",
  states: "状态",
  interaction: "交互细节",
  stack: "技术栈",
  props: "API / Props",
  references: "参考",
  constraints: "约束",
};

export const UI_BRIEF_FIELD_HINTS: Record<UiBriefFieldKey, string> = {
  name: "组件叫什么（如 Button、DatePicker）",
  purpose: "解决什么问题、用在哪里",
  anatomy: "由哪些部分组成（图标、标签、容器…）",
  visuals: "颜色、字号、圆角、阴影、间距；尽量给参考描述",
  states: "default / hover / focus / active / disabled / loading 等",
  interaction: "动效、反馈、键盘操作等（可选）",
  stack: "React、Vue、Tailwind、CSS Modules…",
  props: "关键 props 与默认值（可选）",
  references: "设计稿、现有组件或站点参考（可选）",
  constraints: "无障碍、尺寸、主题适配等（可选）",
};

export function emptyUiBrief(): UiBrief {
  return uiBriefSchema.parse({});
}

export function isUiFieldFilled(brief: UiBrief, key: UiBriefFieldKey): boolean {
  return brief[key].trim().length > 0;
}

export function getMissingUiRequiredFields(brief: UiBrief): UiBriefFieldKey[] {
  return REQUIRED_UI_BRIEF_FIELDS.filter((key) => !isUiFieldFilled(brief, key));
}

export function isUiBriefReady(brief: UiBrief): boolean {
  return getMissingUiRequiredFields(brief).length === 0;
}

export function mergeUiBrief(base: UiBrief, patch: Partial<UiBrief>): UiBrief {
  const next: UiBrief = { ...base };
  for (const [key, value] of Object.entries(patch) as [UiBriefFieldKey, string][]) {
    if (value === undefined || value === null) continue;
    const text = String(value).trim();
    if (text) next[key] = text;
  }
  return uiBriefSchema.parse(next);
}

export function uiBriefToSummary(brief: UiBrief): string {
  const lines: string[] = [];
  for (const key of Object.keys(UI_BRIEF_FIELD_LABELS) as UiBriefFieldKey[]) {
    if (!isUiFieldFilled(brief, key)) continue;
    lines.push(`## ${UI_BRIEF_FIELD_LABELS[key]}\n${brief[key]}`);
  }
  return lines.join("\n\n");
}
