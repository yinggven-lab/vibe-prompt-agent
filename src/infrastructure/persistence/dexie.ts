import Dexie, { type Table } from "dexie";
import type { AppSettings, Conversation } from "@/domain/conversation/schema";

export class VibePromptDB extends Dexie {
  conversations!: Table<Conversation, string>;
  settings!: Table<AppSettings, string>;

  constructor() {
    super("vibe-prompt-agent");
    this.version(1).stores({
      conversations: "id, updatedAt",
      settings: "id",
    });
  }
}

export const db = new VibePromptDB();

export async function loadAllConversations(): Promise<Conversation[]> {
  return db.conversations.orderBy("updatedAt").reverse().toArray();
}

export async function saveConversation(conversation: Conversation): Promise<void> {
  await db.conversations.put(conversation);
}

export async function deleteConversation(id: string): Promise<void> {
  await db.conversations.delete(id);
}

export async function loadSettings(): Promise<AppSettings | undefined> {
  return db.settings.get("settings");
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  await db.settings.put(settings);
}
