import { z } from "zod";

export const workstationFieldSchema = z.object({
  key: z.string().min(1),
  label: z.string().min(1),
  hint: z.string().default(""),
  required: z.boolean().default(true),
  type: z.enum(["text", "list"]).default("text"),
});

export type WorkstationField = z.infer<typeof workstationFieldSchema>;

export const workstationSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string().default(""),
  sourceDescription: z.string().default(""),
  keywords: z.array(z.string()).default([]),
  fields: z.array(workstationFieldSchema).default([]),
  systemPrompt: z.string().default(""),
  outputGuide: z.string().default(""),
  emptyTitle: z.string().default("开始吧"),
  emptyBody: z.string().default("用几句话描述你的需求，我会整理成结构化信息。"),
  placeholder: z.string().default("描述你的需求…"),
  builtIn: z.boolean().default(false),
  templateKey: z.enum(["product", "ui"]).optional(),
  createdAt: z.number(),
  updatedAt: z.number(),
});

export type Workstation = z.infer<typeof workstationSchema>;

/** Dynamic structured library values for a conversation */
export type DynamicBrief = Record<string, string | string[]>;

export function emptyDynamicBrief(fields: WorkstationField[]): DynamicBrief {
  const brief: DynamicBrief = {};
  for (const f of fields) {
    brief[f.key] = f.type === "list" ? [] : "";
  }
  return brief;
}

export function isDynamicFieldFilled(
  brief: DynamicBrief,
  field: WorkstationField
): boolean {
  const value = brief[field.key];
  if (field.type === "list") {
    return Array.isArray(value) && value.some((v) => String(v).trim().length > 0);
  }
  return String(value ?? "").trim().length > 0;
}

export function getMissingDynamicFields(
  brief: DynamicBrief,
  fields: WorkstationField[]
): string[] {
  return fields
    .filter((f) => f.required && !isDynamicFieldFilled(brief, f))
    .map((f) => f.key);
}

export function isDynamicBriefReady(
  brief: DynamicBrief,
  fields: WorkstationField[]
): boolean {
  return getMissingDynamicFields(brief, fields).length === 0;
}

export function mergeDynamicBrief(
  base: DynamicBrief,
  patch: DynamicBrief,
  fields: WorkstationField[]
): DynamicBrief {
  const next: DynamicBrief = { ...base };
  const fieldMap = new Map(fields.map((f) => [f.key, f]));

  for (const [key, value] of Object.entries(patch)) {
    if (value === undefined || value === null) continue;
    const field = fieldMap.get(key);
    if (field?.type === "list") {
      const list = Array.isArray(value)
        ? value.map((v) => String(v).trim()).filter(Boolean)
        : String(value)
            .split(/[\n,;]/)
            .map((v) => v.trim())
            .filter(Boolean);
      if (list.length > 0) next[key] = list;
      continue;
    }
    const text = String(value).trim();
    if (text) next[key] = text;
  }
  return next;
}

export function dynamicBriefToSummary(
  brief: DynamicBrief,
  fields: WorkstationField[]
): string {
  const lines: string[] = [];
  for (const field of fields) {
    if (!isDynamicFieldFilled(brief, field)) continue;
    const value = brief[field.key];
    const body = Array.isArray(value)
      ? value.map((v) => `- ${v}`).join("\n")
      : String(value);
    lines.push(`## ${field.label}\n${body}`);
  }
  return lines.join("\n\n");
}
