import { z } from "zod";

export const briefSchema = z.object({
  goal: z.string().default(""),
  features: z.array(z.string()).default([]),
  value: z.string().default(""),
  stack: z.string().default(""),
  style: z.string().default(""),
  audience: z.string().default(""),
  scene: z.string().default(""),
  deliverable: z.string().default(""),
  constraints: z.string().default(""),
  examples: z.string().default(""),
});

export type Brief = z.infer<typeof briefSchema>;

export type BriefFieldKey = keyof Brief;

export const REQUIRED_BRIEF_FIELDS: BriefFieldKey[] = [
  "goal",
  "features",
  "stack",
  "style",
  "audience",
  "scene",
  "deliverable",
];

export const BRIEF_FIELD_LABELS: Record<BriefFieldKey, string> = {
  goal: "目标",
  features: "核心功能",
  value: "产品价值",
  stack: "技术栈",
  style: "风格参考",
  audience: "目标使用者",
  scene: "使用场景",
  deliverable: "交付形态",
  constraints: "其他要求",
  examples: "参考 / 反例",
};

export const BRIEF_FIELD_HINTS: Record<BriefFieldKey, string> = {
  goal: "一句话产品或功能目标",
  features: "demo 需展示的核心功能点",
  value: "独特价值或优势（可选）",
  stack: "技术栈 / 框架",
  style: "视觉与交互风格，尽量给出参考描述",
  audience: "目标使用者是谁",
  scene: "在什么场景下使用",
  deliverable: "落地页、SPA、CLI 等",
  constraints: "特殊技术或交互细节（可选）",
  examples: "参考或反例补充（可选）",
};

export function emptyBrief(): Brief {
  return briefSchema.parse({});
}

export function isFieldFilled(brief: Brief, key: BriefFieldKey): boolean {
  const value = brief[key];
  if (Array.isArray(value)) return value.some((item) => item.trim().length > 0);
  return value.trim().length > 0;
}

export function getMissingRequiredFields(brief: Brief): BriefFieldKey[] {
  return REQUIRED_BRIEF_FIELDS.filter((key) => !isFieldFilled(brief, key));
}

export function isBriefReady(brief: Brief): boolean {
  return getMissingRequiredFields(brief).length === 0;
}

export function mergeBrief(base: Brief, patch: Partial<Brief>): Brief {
  const next: Brief = { ...base };

  for (const [key, value] of Object.entries(patch) as [BriefFieldKey, Brief[BriefFieldKey]][]) {
    if (value === undefined || value === null) continue;
    if (key === "features") {
      const list = Array.isArray(value)
        ? value.map((item) => String(item).trim()).filter(Boolean)
        : String(value)
            .split(/[\n,;]/)
            .map((item) => item.trim())
            .filter(Boolean);
      if (list.length > 0) next.features = list;
      continue;
    }
    const text = String(value).trim();
    if (text) next[key] = text;
  }

  return briefSchema.parse(next);
}

export function briefToSummary(brief: Brief): string {
  const lines: string[] = [];
  for (const key of Object.keys(BRIEF_FIELD_LABELS) as BriefFieldKey[]) {
    if (!isFieldFilled(brief, key)) continue;
    const label = BRIEF_FIELD_LABELS[key];
    const value =
      key === "features" ? brief.features.map((f) => `- ${f}`).join("\n") : brief[key];
    lines.push(`## ${label}\n${value}`);
  }
  return lines.join("\n\n");
}
