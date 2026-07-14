import type { Brief } from "@/domain/brief/schema";
import { emptyBrief } from "@/domain/brief/schema";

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
  title: string;
  createdAt: number;
  updatedAt: number;
  messages: ChatMessage[];
  brief: Brief;
  status: ConversationStatus;
  generatedPrompt?: string;
  systemPromptSnapshot: string;
}

export interface AppSettings {
  id: "settings";
  customSystemPrompt: string;
  updatedAt: number;
}

export function createEmptyConversation(
  id: string,
  systemPromptSnapshot: string
): Conversation {
  const now = Date.now();
  return {
    id,
    title: "新对话",
    createdAt: now,
    updatedAt: now,
    messages: [],
    brief: emptyBrief(),
    status: "collecting",
    systemPromptSnapshot,
  };
}
