import type { Workstation } from "@/domain/workstation/schema";
import { DEFAULT_PRODUCT_SYSTEM_PROMPT, DEFAULT_UI_SYSTEM_PROMPT } from "@/lib/ai/prompts/defaultSystem";

export function builtInProductWorkstation(now = Date.now()): Workstation {
  return {
    id: "ws_builtin_product",
    name: "产品 Prompt",
    description: "收集产品需求，生成 vibecoding prompt",
    sourceDescription: "内置：产品 vibecoding prompt 工作站",
    keywords: ["目标", "功能", "技术栈", "风格", "使用者", "场景", "交付物"],
    fields: [
      { key: "goal", label: "目标", hint: "一句话产品或功能目标", required: true, type: "text" },
      { key: "features", label: "核心功能", hint: "demo 需展示的核心功能点", required: true, type: "list" },
      { key: "value", label: "产品价值", hint: "独特价值或优势（可选）", required: false, type: "text" },
      { key: "stack", label: "技术栈", hint: "技术栈 / 框架", required: true, type: "text" },
      { key: "style", label: "风格参考", hint: "视觉与交互风格，尽量给出参考描述", required: true, type: "text" },
      { key: "audience", label: "目标使用者", hint: "目标使用者是谁", required: true, type: "text" },
      { key: "scene", label: "使用场景", hint: "在什么场景下使用", required: true, type: "text" },
      { key: "deliverable", label: "交付形态", hint: "落地页、SPA、CLI 等", required: true, type: "text" },
      { key: "constraints", label: "其他要求", hint: "特殊技术或交互细节（可选）", required: false, type: "text" },
      { key: "examples", label: "参考 / 反例", hint: "参考或反例补充（可选）", required: false, type: "text" },
    ],
    systemPrompt: DEFAULT_PRODUCT_SYSTEM_PROMPT,
    outputGuide: "生成可直接给 coding agent 使用的 vibecoding prompt",
    emptyTitle: "想做点什么？",
    emptyBody: "用几句话描述你的产品或功能。我会逐步整理成结构化需求，齐全后生成可复制的 vibecoding prompt。",
    placeholder: "描述目标、功能、风格参考…",
    builtIn: true,
    templateKey: "product",
    createdAt: now,
    updatedAt: now,
  };
}

export function builtInUiWorkstation(now = Date.now()): Workstation {
  return {
    id: "ws_builtin_ui",
    name: "UI 组件",
    description: "讨论组件视觉与细节，生成 UI 组件 prompt",
    sourceDescription: "内置：UI 组件设计工作站",
    keywords: ["组件名", "用途", "结构", "视觉", "状态", "技术栈"],
    fields: [
      { key: "name", label: "组件名称", hint: "组件叫什么", required: true, type: "text" },
      { key: "purpose", label: "用途", hint: "解决什么问题", required: true, type: "text" },
      { key: "anatomy", label: "结构组成", hint: "由哪些部分组成", required: true, type: "text" },
      { key: "visuals", label: "视觉效果", hint: "颜色、字号、圆角等；尽量给参考", required: true, type: "text" },
      { key: "states", label: "状态", hint: "default / hover / focus / disabled 等", required: true, type: "text" },
      { key: "interaction", label: "交互细节", hint: "动效、反馈等（可选）", required: false, type: "text" },
      { key: "stack", label: "技术栈", hint: "React、Vue、Tailwind…", required: true, type: "text" },
      { key: "props", label: "API / Props", hint: "关键 props（可选）", required: false, type: "text" },
      { key: "references", label: "参考", hint: "设计稿或站点（可选）", required: false, type: "text" },
      { key: "constraints", label: "约束", hint: "无障碍、尺寸等（可选）", required: false, type: "text" },
    ],
    systemPrompt: DEFAULT_UI_SYSTEM_PROMPT,
    outputGuide: "生成可直接给 coding agent 使用的 UI 组件实现 prompt",
    emptyTitle: "要设计什么组件？",
    emptyBody: "描述组件名称、视觉感觉和关键状态。齐全后生成可复制的 UI 组件 prompt。",
    placeholder: "例如：一个极简的主按钮，参考 Notion…",
    builtIn: true,
    templateKey: "ui",
    createdAt: now,
    updatedAt: now,
  };
}
