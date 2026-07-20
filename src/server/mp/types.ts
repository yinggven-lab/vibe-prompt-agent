import type { Brief } from "@/domain/brief/schema";
import type { UiBrief } from "@/domain/ui-brief/schema";
import type { AgentMode } from "@/domain/mode";
import type {
  ChatMessage,
  ConversationStatus,
} from "@/domain/conversation/schema";

export interface MpUser {
  id: string;
  openid: string;
  createdAt: number;
  updatedAt: number;
}

export interface MpUserSettings {
  userId: string;
  systemPrompts: {
    product: string;
    ui: string;
  };
  updatedAt: number;
}

export interface MpConversation {
  id: string;
  userId: string;
  mode: AgentMode;
  title: string;
  createdAt: number;
  updatedAt: number;
  messages: ChatMessage[];
  brief: Brief;
  uiBrief: UiBrief;
  status: ConversationStatus;
  generatedPrompt?: string;
  systemPromptSnapshot: string;
}

export interface MpConversationSummary {
  id: string;
  mode: AgentMode;
  title: string;
  status: ConversationStatus;
  updatedAt: number;
}

export function toConversationPublic(c: MpConversation) {
  return {
    id: c.id,
    mode: c.mode,
    title: c.title,
    createdAt: c.createdAt,
    updatedAt: c.updatedAt,
    messages: c.messages,
    brief: c.brief,
    uiBrief: c.uiBrief,
    status: c.status,
    generatedPrompt: c.generatedPrompt,
    systemPromptSnapshot: c.systemPromptSnapshot,
  };
}

export function toConversationSummary(c: MpConversation): MpConversationSummary {
  return {
    id: c.id,
    mode: c.mode,
    title: c.title,
    status: c.status,
    updatedAt: c.updatedAt,
  };
}
