import { request } from "../utils/request";
import type {
  AgentMode,
  Conversation,
  ConversationSummary,
  UserSettings,
} from "../utils/types";

export function loginWithCode(code: string) {
  return request<{
    accessToken: string;
    expiresIn: number;
    user: { id: string };
    mockLogin?: boolean;
  }>("/api/mp/login", {
    method: "POST",
    data: { code },
    auth: false,
  });
}

export function listConversations(mode?: AgentMode) {
  const q = mode ? `?mode=${mode}` : "";
  return request<{ items: ConversationSummary[] }>(
    `/api/mp/conversations${q}`
  );
}

export function createConversation(mode: AgentMode) {
  return request<{ conversation: Conversation }>("/api/mp/conversations", {
    method: "POST",
    data: { mode },
  });
}

export function getConversation(id: string) {
  return request<{ conversation: Conversation }>(
    `/api/mp/conversations/${id}`
  );
}

export function deleteConversation(id: string) {
  return request<{ ok: boolean }>(`/api/mp/conversations/${id}`, {
    method: "DELETE",
  });
}

export function sendMessage(id: string, message: string) {
  return request<{
    conversation: Conversation;
    assistantMessage: string;
    briefPatch: Record<string, unknown>;
    missingFields: string[];
    suggestedTitle?: string;
    mode: string;
  }>(`/api/mp/conversations/${id}/messages`, {
    method: "POST",
    data: { message },
  });
}

export function generatePrompt(id: string) {
  return request<{
    conversation: Conversation;
    prompt: string;
    mode: string;
  }>(`/api/mp/conversations/${id}/generate`, {
    method: "POST",
    data: {},
  });
}

export function getSettings() {
  return request<UserSettings>("/api/mp/settings");
}

export function putSettings(systemPrompts: {
  product: string;
  ui: string;
}) {
  return request<UserSettings>("/api/mp/settings", {
    method: "PUT",
    data: { systemPrompts },
  });
}
