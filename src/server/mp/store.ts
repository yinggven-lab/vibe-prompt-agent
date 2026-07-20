import { promises as fs } from "fs";
import path from "path";
import { emptyBrief } from "@/domain/brief/schema";
import { emptyUiBrief } from "@/domain/ui-brief/schema";
import type { AgentMode } from "@/domain/mode";
import { defaultSystemPromptFor } from "@/lib/ai/prompts/defaultSystem";
import { createId } from "@/lib/utils";
import type { MpConversation, MpUser, MpUserSettings } from "@/server/mp/types";

interface MpDatabase {
  users: MpUser[];
  settings: MpUserSettings[];
  conversations: MpConversation[];
}

const DATA_DIR = path.join(process.cwd(), ".data");
const DB_PATH = path.join(DATA_DIR, "mp-store.json");

let writeQueue: Promise<void> = Promise.resolve();

function emptyDb(): MpDatabase {
  return { users: [], settings: [], conversations: [] };
}

async function ensureDb(): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  try {
    await fs.access(DB_PATH);
  } catch {
    await fs.writeFile(DB_PATH, JSON.stringify(emptyDb(), null, 2), "utf8");
  }
}

async function readDb(): Promise<MpDatabase> {
  await ensureDb();
  const raw = await fs.readFile(DB_PATH, "utf8");
  try {
    const parsed = JSON.parse(raw) as MpDatabase;
    return {
      users: parsed.users ?? [],
      settings: parsed.settings ?? [],
      conversations: parsed.conversations ?? [],
    };
  } catch {
    return emptyDb();
  }
}

async function writeDb(db: MpDatabase): Promise<void> {
  await ensureDb();
  const tmp = `${DB_PATH}.${Date.now()}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(db, null, 2), "utf8");
  await fs.rename(tmp, DB_PATH);
}

async function mutate<T>(fn: (db: MpDatabase) => T | Promise<T>): Promise<T> {
  const run = writeQueue.then(async () => {
    const db = await readDb();
    const result = await fn(db);
    await writeDb(db);
    return result;
  });
  writeQueue = run.then(
    () => undefined,
    () => undefined
  );
  return run;
}

export async function findOrCreateUserByOpenid(openid: string): Promise<MpUser> {
  return mutate((db) => {
    const existing = db.users.find((u) => u.openid === openid);
    if (existing) {
      existing.updatedAt = Date.now();
      return existing;
    }
    const now = Date.now();
    const user: MpUser = {
      id: `usr_${createId()}`,
      openid,
      createdAt: now,
      updatedAt: now,
    };
    db.users.push(user);
    const settings: MpUserSettings = {
      userId: user.id,
      systemPrompts: {
        product: defaultSystemPromptFor("product"),
        ui: defaultSystemPromptFor("ui"),
      },
      updatedAt: now,
    };
    db.settings.push(settings);
    return user;
  });
}

export async function getSettings(userId: string): Promise<MpUserSettings> {
  return mutate((db) => {
    let row = db.settings.find((s) => s.userId === userId);
    if (!row) {
      row = {
        userId,
        systemPrompts: {
          product: defaultSystemPromptFor("product"),
          ui: defaultSystemPromptFor("ui"),
        },
        updatedAt: Date.now(),
      };
      db.settings.push(row);
    }
    return row;
  });
}

export async function updateSettings(
  userId: string,
  systemPrompts: { product: string; ui: string }
): Promise<MpUserSettings> {
  return mutate((db) => {
    let row = db.settings.find((s) => s.userId === userId);
    if (!row) {
      row = {
        userId,
        systemPrompts,
        updatedAt: Date.now(),
      };
      db.settings.push(row);
      return row;
    }
    row.systemPrompts = systemPrompts;
    row.updatedAt = Date.now();
    return row;
  });
}

export async function listConversations(
  userId: string,
  mode?: AgentMode
): Promise<MpConversation[]> {
  const db = await readDb();
  return db.conversations
    .filter((c) => c.userId === userId && (!mode || c.mode === mode))
    .sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function getConversation(
  userId: string,
  id: string
): Promise<MpConversation | null> {
  const db = await readDb();
  return (
    db.conversations.find((c) => c.id === id && c.userId === userId) ?? null
  );
}

export async function createConversation(
  userId: string,
  mode: AgentMode
): Promise<MpConversation> {
  return mutate(async (db) => {
    let settings = db.settings.find((s) => s.userId === userId);
    if (!settings) {
      settings = {
        userId,
        systemPrompts: {
          product: defaultSystemPromptFor("product"),
          ui: defaultSystemPromptFor("ui"),
        },
        updatedAt: Date.now(),
      };
      db.settings.push(settings);
    }

    const now = Date.now();
    const conversation: MpConversation = {
      id: `conv_${createId()}`,
      userId,
      mode,
      title: "新对话",
      createdAt: now,
      updatedAt: now,
      messages: [],
      brief: emptyBrief(),
      uiBrief: emptyUiBrief(),
      status: "collecting",
      systemPromptSnapshot: settings.systemPrompts[mode],
    };
    db.conversations.unshift(conversation);
    return conversation;
  });
}

export async function saveConversation(
  conversation: MpConversation
): Promise<MpConversation> {
  return mutate((db) => {
    const idx = db.conversations.findIndex(
      (c) => c.id === conversation.id && c.userId === conversation.userId
    );
    conversation.updatedAt = Date.now();
    if (idx >= 0) db.conversations[idx] = conversation;
    else db.conversations.unshift(conversation);
    return conversation;
  });
}

export async function deleteConversation(
  userId: string,
  id: string
): Promise<boolean> {
  return mutate((db) => {
    const before = db.conversations.length;
    db.conversations = db.conversations.filter(
      (c) => !(c.id === id && c.userId === userId)
    );
    return db.conversations.length < before;
  });
}
