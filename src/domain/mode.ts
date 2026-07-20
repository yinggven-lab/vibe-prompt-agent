export type AgentMode = "product" | "ui";

export const AGENT_MODES: AgentMode[] = ["product", "ui"];

export const AGENT_MODE_META: Record<
  AgentMode,
  { label: string; href: string; short: string; description: string }
> = {
  product: {
    label: "产品 Prompt",
    short: "产品",
    href: "/",
    description: "收集产品需求，生成 vibecoding prompt",
  },
  ui: {
    label: "UI 组件",
    short: "UI",
    href: "/ui",
    description: "讨论组件视觉与细节，生成 UI 组件 prompt",
  },
};

export function modeFromPath(pathname: string): AgentMode {
  if (pathname === "/ui" || pathname.startsWith("/ui/")) return "ui";
  return "product";
}
