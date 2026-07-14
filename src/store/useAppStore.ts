"use client";

import { create } from "zustand";
import {
  createEmptyConversation,
  type AppSettings,
  type ChatMessage,
  type Conversation,
  type ConversationStatus,
} from "@/domain/conversation/schema";
import { isBriefReady, mergeBrief, type Brief } from "@/domain/brief/schema";
import { DEFAULT_SYSTEM_PROMPT } from "@/lib/ai/prompts/defaultSystem";
import { createId } from "@/lib/utils";
import {
  deleteConversation as dbDelete,
  loadAllConversations,
  loadSettings,
  saveConversation,
  saveSettings,
} from "@/infrastructure/persistence/dexie";

interface AppState {
  hydrated: boolean;
  conversations: Conversation[];
  activeConversationId: string | null;
  settings: AppSettings;
  isSending: boolean;
  isGenerating: boolean;

  hydrate: () => Promise<void>;
  createConversation: () => Promise<string>;
  setActiveConversation: (id: string) => void;
  deleteConversation: (id: string) => Promise<void>;
  updateSettings: (customSystemPrompt: string) => Promise<void>;
  resetSystemPrompt: () => Promise<void>;

  appendMessage: (conversationId: string, message: Omit<ChatMessage, "id" | "createdAt"> & { id?: string }) => Promise<void>;
  patchBrief: (conversationId: string, patch: Partial<Brief>) => Promise<void>;
  setConversationTitle: (conversationId: string, title: string) => Promise<void>;
  setStatus: (conversationId: string, status: ConversationStatus) => Promise<void>;
  setGeneratedPrompt: (conversationId: string, prompt: string) => Promise<void>;
  setSending: (value: boolean) => void;
  setGenerating: (value: boolean) => void;

}

function defaultSettings(): AppSettings {
  return {
    id: "settings",
    customSystemPrompt: DEFAULT_SYSTEM_PROMPT,
    updatedAt: Date.now(),
  };
}

async function persist(conversation: Conversation) {
  await saveConversation(conversation);
}

export const useAppStore = create<AppState>((set, get) => ({
  hydrated: false,
  conversations: [],
  activeConversationId: null,
  settings: defaultSettings(),
  isSending: false,
  isGenerating: false,

  hydrate: async () => {
    const [conversations, settingsRow] = await Promise.all([
      loadAllConversations(),
      loadSettings(),
    ]);
    const settings = settingsRow ?? defaultSettings();
    if (!settingsRow) await saveSettings(settings);

    let list = conversations;
    let activeId = list[0]?.id ?? null;

    if (list.length === 0) {
      const conversation = createEmptyConversation(
        createId(),
        settings.customSystemPrompt
      );
      await persist(conversation);
      list = [conversation];
      activeId = conversation.id;
    }

    set({
      hydrated: true,
      conversations: list,
      activeConversationId: activeId,
      settings,
    });
  },

  createConversation: async () => {
    const { settings } = get();
    const conversation = createEmptyConversation(
      createId(),
      settings.customSystemPrompt
    );
    await persist(conversation);
    set((state) => ({
      conversations: [conversation, ...state.conversations],
      activeConversationId: conversation.id,
    }));
    return conversation.id;
  },

  setActiveConversation: (id) => {
    set({ activeConversationId: id });
  },

  deleteConversation: async (id) => {
    await dbDelete(id);
    set((state) => {
      const conversations = state.conversations.filter((c) => c.id !== id);
      let activeConversationId = state.activeConversationId;
      if (activeConversationId === id) {
        activeConversationId = conversations[0]?.id ?? null;
      }
      return { conversations, activeConversationId };
    });

    if (get().conversations.length === 0) {
      await get().createConversation();
    }
  },

  updateSettings: async (customSystemPrompt) => {
    const settings: AppSettings = {
      id: "settings",
      customSystemPrompt,
      updatedAt: Date.now(),
    };
    await saveSettings(settings);
    set({ settings });
  },

  resetSystemPrompt: async () => {
    await get().updateSettings(DEFAULT_SYSTEM_PROMPT);
  },

  appendMessage: async (conversationId, message) => {
    const full: ChatMessage = {
      id: message.id ?? createId(),
      role: message.role,
      content: message.content,
      createdAt: Date.now(),
    };

    set((state) => {
      const conversations = state.conversations.map((c) => {
        if (c.id !== conversationId) return c;
        const title =
          c.title === "新对话" && message.role === "user"
            ? message.content.slice(0, 28) || c.title
            : c.title;
        return {
          ...c,
          title,
          messages: [...c.messages, full],
          updatedAt: Date.now(),
        };
      });
      return { conversations };
    });

    const updated = get().conversations.find((c) => c.id === conversationId);
    if (updated) await persist(updated);
  },

  patchBrief: async (conversationId, patch) => {
    set((state) => {
      const conversations = state.conversations.map((c) => {
        if (c.id !== conversationId) return c;
        const brief = mergeBrief(c.brief, patch);
        const ready = isBriefReady(brief);
        let status = c.status;
        if (c.status === "generated" || c.status === "confirmed") {
          // keep, unless brief changed after generation — reset to ready/collecting
          if (Object.keys(patch).length > 0 && c.generatedPrompt) {
            status = ready ? "ready" : "collecting";
          }
        } else {
          status = ready ? "ready" : "collecting";
        }
        return {
          ...c,
          brief,
          status,
          generatedPrompt:
            status === "collecting" || status === "ready"
              ? undefined
              : c.generatedPrompt,
          updatedAt: Date.now(),
        };
      });
      return { conversations };
    });

    const updated = get().conversations.find((c) => c.id === conversationId);
    if (updated) await persist(updated);
  },

  setConversationTitle: async (conversationId, title) => {
    set((state) => ({
      conversations: state.conversations.map((c) =>
        c.id === conversationId
          ? { ...c, title: title.slice(0, 40), updatedAt: Date.now() }
          : c
      ),
    }));
    const updated = get().conversations.find((c) => c.id === conversationId);
    if (updated) await persist(updated);
  },

  setStatus: async (conversationId, status) => {
    set((state) => ({
      conversations: state.conversations.map((c) =>
        c.id === conversationId ? { ...c, status, updatedAt: Date.now() } : c
      ),
    }));
    const updated = get().conversations.find((c) => c.id === conversationId);
    if (updated) await persist(updated);
  },

  setGeneratedPrompt: async (conversationId, prompt) => {
    set((state) => ({
      conversations: state.conversations.map((c) =>
        c.id === conversationId
          ? {
              ...c,
              generatedPrompt: prompt,
              status: "generated" as const,
              updatedAt: Date.now(),
            }
          : c
      ),
    }));
    const updated = get().conversations.find((c) => c.id === conversationId);
    if (updated) await persist(updated);
  },

  setSending: (value) => set({ isSending: value }),
  setGenerating: (value) => set({ isGenerating: value }),
}));
