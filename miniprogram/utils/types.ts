export type AgentMode = "product" | "ui";

export type ConversationStatus =
  | "collecting"
  | "ready"
  | "confirmed"
  | "generated";

export interface ChatMessage {
  id?: string;
  role: "user" | "assistant" | "system";
  content: string;
  createdAt?: number;
}

export interface ProductBrief {
  goal: string;
  features: string[];
  value: string;
  stack: string;
  style: string;
  audience: string;
  scene: string;
  deliverable: string;
  constraints: string;
  examples: string;
}

export interface UiBrief {
  name: string;
  purpose: string;
  anatomy: string;
  visuals: string;
  states: string;
  interaction: string;
  stack: string;
  props: string;
  references: string;
  constraints: string;
}

export interface Conversation {
  id: string;
  mode: AgentMode;
  title: string;
  createdAt: number;
  updatedAt: number;
  messages: ChatMessage[];
  brief: ProductBrief;
  uiBrief: UiBrief;
  status: ConversationStatus;
  generatedPrompt?: string;
  systemPromptSnapshot: string;
}

export interface ConversationSummary {
  id: string;
  mode: AgentMode;
  title: string;
  status: ConversationStatus;
  updatedAt: number;
}

export interface UserSettings {
  systemPrompts: {
    product: string;
    ui: string;
  };
  updatedAt: number;
}
