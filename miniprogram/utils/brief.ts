import type { AgentMode, ProductBrief, UiBrief } from "./types";

export const PRODUCT_REQUIRED = [
  "goal",
  "features",
  "stack",
  "style",
  "audience",
  "scene",
  "deliverable",
] as const;

export const PRODUCT_ORDER = [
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
] as const;

export const PRODUCT_LABELS: Record<string, string> = {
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

export const PRODUCT_HINTS: Record<string, string> = {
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

export const UI_REQUIRED = [
  "name",
  "purpose",
  "anatomy",
  "visuals",
  "states",
  "stack",
] as const;

export const UI_ORDER = [
  "name",
  "purpose",
  "anatomy",
  "visuals",
  "states",
  "interaction",
  "stack",
  "props",
  "references",
  "constraints",
] as const;

export const UI_LABELS: Record<string, string> = {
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

export const UI_HINTS: Record<string, string> = {
  name: "组件叫什么（如 Button、DatePicker）",
  purpose: "解决什么问题、用在哪里",
  anatomy: "由哪些部分组成",
  visuals: "颜色、字号、圆角、阴影、间距；尽量给参考描述",
  states: "default / hover / focus / disabled 等",
  interaction: "动效、反馈、键盘操作等（可选）",
  stack: "React、Vue、Tailwind…",
  props: "关键 props 与默认值（可选）",
  references: "设计稿或站点参考（可选）",
  constraints: "无障碍、尺寸、主题等（可选）",
};

export interface BriefFieldView {
  key: string;
  label: string;
  hint: string;
  required: boolean;
  filled: boolean;
  preview: string;
  content: string;
}

function isFilledProduct(brief: ProductBrief, key: string): boolean {
  if (key === "features") return (brief.features || []).some((f) => f.trim());
  return Boolean((brief as any)[key]?.toString().trim());
}

function isFilledUi(brief: UiBrief, key: string): boolean {
  return Boolean((brief as any)[key]?.toString().trim());
}

export function buildBriefFields(
  mode: AgentMode,
  brief: ProductBrief,
  uiBrief: UiBrief
): { fields: BriefFieldView[]; filledRequired: number; requiredTotal: number } {
  if (mode === "ui") {
    const fields = UI_ORDER.map((key) => {
      const filled = isFilledUi(uiBrief, key);
      const raw = (uiBrief as any)[key] || "";
      return {
        key,
        label: UI_LABELS[key],
        hint: UI_HINTS[key],
        required: (UI_REQUIRED as readonly string[]).includes(key),
        filled,
        preview: filled ? String(raw).slice(0, 40) : "",
        content: filled ? String(raw) : "",
      };
    });
    const filledRequired = UI_REQUIRED.filter((k) => isFilledUi(uiBrief, k))
      .length;
    return { fields, filledRequired, requiredTotal: UI_REQUIRED.length };
  }

  const fields = PRODUCT_ORDER.map((key) => {
    const filled = isFilledProduct(brief, key);
    let content = "";
    let preview = "";
    if (filled) {
      if (key === "features") {
        content = (brief.features || []).map((f) => `· ${f}`).join("\n");
        preview = (brief.features || []).join(" · ");
      } else {
        content = String((brief as any)[key] || "");
        preview = content.slice(0, 40);
      }
    }
    return {
      key,
      label: PRODUCT_LABELS[key],
      hint: PRODUCT_HINTS[key],
      required: (PRODUCT_REQUIRED as readonly string[]).includes(key),
      filled,
      preview,
      content,
    };
  });
  const filledRequired = PRODUCT_REQUIRED.filter((k) =>
    isFilledProduct(brief, k)
  ).length;
  return { fields, filledRequired, requiredTotal: PRODUCT_REQUIRED.length };
}
