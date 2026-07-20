import type { Brief } from "@/domain/brief/schema";
import { emptyBrief } from "@/domain/brief/schema";
import type { UiBrief } from "@/domain/ui-brief/schema";
import { emptyUiBrief } from "@/domain/ui-brief/schema";
import type { AgentMode } from "@/domain/mode";
import { defaultSystemPromptFor } from "@/lib/ai/prompts/defaultSystem";
import {
  emptyDynamicBrief,
  type DynamicBrief,
  type WorkstationField,
} from "@/domain/workstation/schema";

export type MessageRole = "user" | "assistant" | "system";

export type ConversationStatus =
  | "collecting"
  | "ready"
  | "confirmed"
  | "generated";

export interface ChatMessage {
  id: string;
  role: MessageRole;
  content: string;
  createdAt: number;
}

export interface Conversation {
  id: string;
  /** Workstation this conversation belongs to */
  workstationId: string;
  /** @deprecated legacy dual-mode; kept for migration */
  mode?: AgentMode;
  title: string;
  createdAt: number;
  updatedAt: number;
  messages: ChatMessage[];
  /** Legacy product brief */
  brief: Brief;
  /** Legacy ui brief */
  uiBrief: UiBrief;
  /** Dynamic structured values for workstation fields */
  dynamicBrief: DynamicBrief;
  status: ConversationStatus;
  generatedPrompt?: string;
  systemPromptSnapshot: string;
}

export interface AppSettings {
  id: "settings";
  customSystemPrompt?: string;
  systemPrompts: {
    product: string;
    ui: string;
  };
  updatedAt: number;
}

export function normalizeSettings(
  row?: Partial<AppSettings> | null
): AppSettings {
  const product =
    row?.systemPrompts?.product ||
    row?.customSystemPrompt ||
    defaultSystemPromptFor("product");
  const ui = row?.systemPrompts?.ui || defaultSystemPromptFor("ui");
  return {
    id: "settings",
    systemPrompts: { product, ui },
    updatedAt: row?.updatedAt ?? Date.now(),
  };
}

export function createEmptyConversation(options: {
  id: string;
  workstationId: string;
  systemPromptSnapshot: string;
  fields: WorkstationField[];
  mode?: AgentMode;
}): Conversation {
  const now = Date.now();
  return {
    id: options.id,
    workstationId: options.workstationId,
    mode: options.mode,
    title: "新对话",
    createdAt: now,
    updatedAt: now,
    messages: [],
    brief: emptyBrief(),
    uiBrief: emptyUiBrief(),
    dynamicBrief: emptyDynamicBrief(options.fields),
    status: "collecting",
    systemPromptSnapshot: options.systemPromptSnapshot,
  };
}

export function normalizeConversation(
  raw: Conversation & { mode?: AgentMode; workstationId?: string }
): Conversation {
  const mode = raw.mode ?? "product";
  const workstationId =
    raw.workstationId ||
    (mode === "ui" ? "ws_builtin_ui" : "ws_builtin_product");
  const brief = raw.brief ?? emptyBrief();
  const uiBrief = raw.uiBrief ?? emptyUiBrief();
  let dynamicBrief = raw.dynamicBrief ?? {};
  if (!dynamicBrief || Object.keys(dynamicBrief).length === 0) {
    dynamicBrief =
      mode === "ui"
        ? { ...uiBrief }
        : {
            ...brief,
            features: brief.features ?? [],
          };
  }
  return {
    ...raw,
    mode,
    workstationId,
    brief,
    uiBrief,
    dynamicBrief,
  };
}
