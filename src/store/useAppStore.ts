"use client";

import { create } from "zustand";
import {
  createEmptyConversation,
  normalizeConversation,
  normalizeSettings,
  type AppSettings,
  type ChatMessage,
  type Conversation,
  type ConversationStatus,
} from "@/domain/conversation/schema";
import {
  isDynamicBriefReady,
  mergeDynamicBrief,
  type DynamicBrief,
  type Workstation,
} from "@/domain/workstation/schema";
import { createId } from "@/lib/utils";
import {
  deleteConversation as dbDeleteConversation,
  deleteWorkstation as dbDeleteWorkstation,
  ensureBuiltInWorkstations,
  loadAllConversations,
  loadSettings,
  saveConversation,
  saveSettings,
  saveWorkstation,
} from "@/infrastructure/persistence/dexie";

interface AppState {
  hydrated: boolean;
  workstations: Workstation[];
  conversations: Conversation[];
  activeByWorkstation: Record<string, string | null>;
  settings: AppSettings;
  isSending: boolean;
  isGenerating: boolean;

  hydrate: () => Promise<void>;
  createWorkstation: (ws: Omit<Workstation, "id" | "createdAt" | "updatedAt"> & { id?: string }) => Promise<string>;
  updateWorkstation: (ws: Workstation) => Promise<void>;
  deleteWorkstation: (id: string) => Promise<void>;

  createConversation: (workstationId: string) => Promise<string>;
  setActiveConversation: (workstationId: string, id: string) => void;
  deleteConversation: (workstationId: string, id: string) => Promise<void>;

  updateSystemPrompt: (mode: "product" | "ui", prompt: string) => Promise<void>;
  resetSystemPrompt: (mode: "product" | "ui") => Promise<void>;

  appendMessage: (
    conversationId: string,
    message: Omit<ChatMessage, "id" | "createdAt"> & { id?: string }
  ) => Promise<void>;
  patchDynamicBrief: (
    conversationId: string,
    patch: DynamicBrief,
    fields: Workstation["fields"]
  ) => Promise<void>;
  setConversationTitle: (conversationId: string, title: string) => Promise<void>;
  setStatus: (conversationId: string, status: ConversationStatus) => Promise<void>;
  setGeneratedPrompt: (conversationId: string, prompt: string) => Promise<void>;
  setSending: (value: boolean) => void;
  setGenerating: (value: boolean) => void;
}

function defaultSettings(): AppSettings {
  return normalizeSettings(null);
}

async function persist(conversation: Conversation) {
  await saveConversation(conversation);
}

function conversationsForWs(list: Conversation[], workstationId: string) {
  return list.filter((c) => c.workstationId === workstationId);
}

export const useAppStore = create<AppState>((set, get) => ({
  hydrated: false,
  workstations: [],
  conversations: [],
  activeByWorkstation: {},
  settings: defaultSettings(),
  isSending: false,
  isGenerating: false,

  hydrate: async () => {
    const [rawList, settingsRow, workstations] = await Promise.all([
      loadAllConversations(),
      loadSettings(),
      ensureBuiltInWorkstations(),
    ]);
    const settings = normalizeSettings(settingsRow);
    if (!settingsRow || !settingsRow.systemPrompts) {
      await saveSettings(settings);
    }

    let list = rawList.map(normalizeConversation);
    const activeByWorkstation: Record<string, string | null> = {};

    for (const ws of workstations) {
      let modeList = conversationsForWs(list, ws.id);
      if (modeList.length === 0) {
        const conversation = createEmptyConversation({
          id: createId(),
          workstationId: ws.id,
          systemPromptSnapshot: ws.systemPrompt,
          fields: ws.fields,
          mode: ws.templateKey,
        });
        await persist(conversation);
        list = [conversation, ...list];
        modeList = [conversation];
      }
      activeByWorkstation[ws.id] = modeList[0]?.id ?? null;
    }

    set({
      hydrated: true,
      workstations,
      conversations: list,
      activeByWorkstation,
      settings,
    });
  },

  createWorkstation: async (input) => {
    const now = Date.now();
    const ws: Workstation = {
      ...input,
      id: input.id || `ws_${createId()}`,
      builtIn: false,
      createdAt: now,
      updatedAt: now,
    };
    await saveWorkstation(ws);

    const conversation = createEmptyConversation({
      id: createId(),
      workstationId: ws.id,
      systemPromptSnapshot: ws.systemPrompt,
      fields: ws.fields,
    });
    await persist(conversation);

    set((state) => ({
      workstations: [ws, ...state.workstations],
      conversations: [conversation, ...state.conversations],
      activeByWorkstation: {
        ...state.activeByWorkstation,
        [ws.id]: conversation.id,
      },
    }));
    return ws.id;
  },

  updateWorkstation: async (ws) => {
    const next = { ...ws, updatedAt: Date.now() };
    await saveWorkstation(next);
    set((state) => ({
      workstations: state.workstations.map((w) => (w.id === next.id ? next : w)),
    }));
  },

  deleteWorkstation: async (id) => {
    const ws = get().workstations.find((w) => w.id === id);
    if (ws?.builtIn) return;
    await dbDeleteWorkstation(id);
    const related = get().conversations.filter((c) => c.workstationId === id);
    for (const c of related) await dbDeleteConversation(c.id);
    set((state) => {
      const activeByWorkstation = { ...state.activeByWorkstation };
      delete activeByWorkstation[id];
      return {
        workstations: state.workstations.filter((w) => w.id !== id),
        conversations: state.conversations.filter((c) => c.workstationId !== id),
        activeByWorkstation,
      };
    });
  },

  createConversation: async (workstationId) => {
    const ws = get().workstations.find((w) => w.id === workstationId);
    if (!ws) throw new Error("工作站不存在");
    const conversation = createEmptyConversation({
      id: createId(),
      workstationId,
      systemPromptSnapshot: ws.systemPrompt,
      fields: ws.fields,
      mode: ws.templateKey,
    });
    await persist(conversation);
    set((state) => ({
      conversations: [conversation, ...state.conversations],
      activeByWorkstation: {
        ...state.activeByWorkstation,
        [workstationId]: conversation.id,
      },
    }));
    return conversation.id;
  },

  setActiveConversation: (workstationId, id) => {
    set((state) => ({
      activeByWorkstation: {
        ...state.activeByWorkstation,
        [workstationId]: id,
      },
    }));
  },

  deleteConversation: async (workstationId, id) => {
    await dbDeleteConversation(id);
    set((state) => {
      const conversations = state.conversations.filter((c) => c.id !== id);
      let activeId = state.activeByWorkstation[workstationId];
      if (activeId === id) {
        activeId = conversationsForWs(conversations, workstationId)[0]?.id ?? null;
      }
      return {
        conversations,
        activeByWorkstation: {
          ...state.activeByWorkstation,
          [workstationId]: activeId,
        },
      };
    });
    if (conversationsForWs(get().conversations, workstationId).length === 0) {
      await get().createConversation(workstationId);
    }
  },

  updateSystemPrompt: async (mode, prompt) => {
    const prev = get().settings;
    const settings: AppSettings = {
      id: "settings",
      systemPrompts: { ...prev.systemPrompts, [mode]: prompt },
      updatedAt: Date.now(),
    };
    await saveSettings(settings);
    set({ settings });
    // also update built-in workstation prompt for new chats
    const ws = get().workstations.find((w) => w.templateKey === mode);
    if (ws) {
      await get().updateWorkstation({ ...ws, systemPrompt: prompt });
    }
  },

  resetSystemPrompt: async (mode) => {
    const { defaultSystemPromptFor } = await import("@/lib/ai/prompts/defaultSystem");
    await get().updateSystemPrompt(mode, defaultSystemPromptFor(mode));
  },

  appendMessage: async (conversationId, message) => {
    const full: ChatMessage = {
      id: message.id ?? createId(),
      role: message.role,
      content: message.content,
      createdAt: Date.now(),
    };

    set((state) => ({
      conversations: state.conversations.map((c) => {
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
      }),
    }));

    const updated = get().conversations.find((c) => c.id === conversationId);
    if (updated) await persist(updated);
  },

  patchDynamicBrief: async (conversationId, patch, fields) => {
    set((state) => ({
      conversations: state.conversations.map((c) => {
        if (c.id !== conversationId) return c;
        const dynamicBrief = mergeDynamicBrief(c.dynamicBrief, patch, fields);
        const ready = isDynamicBriefReady(dynamicBrief, fields);
        let status = c.status;
        if (c.status === "generated" || c.status === "confirmed") {
          if (Object.keys(patch).length > 0 && c.generatedPrompt) {
            status = ready ? "ready" : "collecting";
          }
        } else {
          status = ready ? "ready" : "collecting";
        }
        return {
          ...c,
          dynamicBrief,
          status,
          generatedPrompt:
            status === "collecting" || status === "ready"
              ? undefined
              : c.generatedPrompt,
          updatedAt: Date.now(),
        };
      }),
    }));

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
