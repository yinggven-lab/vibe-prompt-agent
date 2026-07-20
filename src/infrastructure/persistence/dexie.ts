import Dexie, { type Table } from "dexie";
import type { AppSettings, Conversation } from "@/domain/conversation/schema";
import { normalizeConversation } from "@/domain/conversation/schema";
import type { Workstation } from "@/domain/workstation/schema";
import {
  builtInProductWorkstation,
  builtInUiWorkstation,
} from "@/domain/workstation/builtins";

export class VibePromptDB extends Dexie {
  conversations!: Table<Conversation, string>;
  settings!: Table<AppSettings, string>;
  workstations!: Table<Workstation, string>;

  constructor() {
    super("vibe-prompt-agent");
    this.version(1).stores({
      conversations: "id, updatedAt",
      settings: "id",
    });
    this.version(2)
      .stores({
        conversations: "id, mode, updatedAt",
        settings: "id",
      })
      .upgrade(async (tx) => {
        await tx
          .table("conversations")
          .toCollection()
          .modify((c: Conversation) => {
            if (!c.mode) c.mode = "product";
            if (!c.uiBrief) {
              c.uiBrief = {
                name: "",
                purpose: "",
                anatomy: "",
                visuals: "",
                states: "",
                interaction: "",
                stack: "",
                props: "",
                references: "",
                constraints: "",
              };
            }
          });
      });
    this.version(3)
      .stores({
        conversations: "id, workstationId, mode, updatedAt",
        settings: "id",
        workstations: "id, updatedAt, templateKey",
      })
      .upgrade(async (tx) => {
        const wsTable = tx.table("workstations");
        const now = Date.now();
        const product = builtInProductWorkstation(now);
        const ui = builtInUiWorkstation(now);
        await wsTable.put(product);
        await wsTable.put(ui);

        await tx
          .table("conversations")
          .toCollection()
          .modify((c: Conversation) => {
            if (!c.workstationId) {
              c.workstationId =
                c.mode === "ui" ? "ws_builtin_ui" : "ws_builtin_product";
            }
            if (!c.dynamicBrief) c.dynamicBrief = {};
          });
      });
  }
}

export const db = new VibePromptDB();

export async function loadAllConversations(): Promise<Conversation[]> {
  const rows = await db.conversations.orderBy("updatedAt").reverse().toArray();
  return rows.map(normalizeConversation);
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

export async function loadAllWorkstations(): Promise<Workstation[]> {
  return db.workstations.orderBy("updatedAt").reverse().toArray();
}

export async function saveWorkstation(ws: Workstation): Promise<void> {
  await db.workstations.put(ws);
}

export async function deleteWorkstation(id: string): Promise<void> {
  await db.workstations.delete(id);
}

export async function ensureBuiltInWorkstations(): Promise<Workstation[]> {
  const existing = await db.workstations.toArray();
  const now = Date.now();
  const product = builtInProductWorkstation(now);
  const ui = builtInUiWorkstation(now);
  if (!existing.find((w) => w.id === product.id)) await db.workstations.put(product);
  if (!existing.find((w) => w.id === ui.id)) await db.workstations.put(ui);
  return db.workstations.orderBy("updatedAt").reverse().toArray();
}
