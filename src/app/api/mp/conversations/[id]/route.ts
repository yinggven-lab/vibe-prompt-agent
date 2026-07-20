import { NextResponse } from "next/server";
import { briefSchema, mergeBrief } from "@/domain/brief/schema";
import { uiBriefSchema, mergeUiBrief } from "@/domain/ui-brief/schema";
import { isBriefReady } from "@/domain/brief/schema";
import { isUiBriefReady } from "@/domain/ui-brief/schema";
import type { ConversationStatus } from "@/domain/conversation/schema";
import { requireMpUserId } from "@/server/mp/auth";
import {
  deleteConversation,
  getConversation,
  saveConversation,
} from "@/server/mp/store";
import { toConversationPublic } from "@/server/mp/types";

const STATUS_SET = new Set<ConversationStatus>([
  "collecting",
  "ready",
  "confirmed",
  "generated",
]);

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireMpUserId(request);
  if (auth instanceof NextResponse) return auth;
  const { id } = await context.params;

  const conversation = await getConversation(auth.userId, id);
  if (!conversation) {
    return NextResponse.json(
      { error: "not_found", message: "会话不存在" },
      { status: 404 }
    );
  }

  return NextResponse.json({ conversation: toConversationPublic(conversation) });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireMpUserId(request);
  if (auth instanceof NextResponse) return auth;
  const { id } = await context.params;

  const conversation = await getConversation(auth.userId, id);
  if (!conversation) {
    return NextResponse.json(
      { error: "not_found", message: "会话不存在" },
      { status: 404 }
    );
  }

  const body = (await request.json()) as {
    title?: string;
    brief?: unknown;
    uiBrief?: unknown;
    status?: ConversationStatus;
    generatedPrompt?: string | null;
    messages?: unknown;
  };

  if (typeof body.title === "string" && body.title.trim()) {
    conversation.title = body.title.trim().slice(0, 40);
  }

  if (body.brief && typeof body.brief === "object") {
    conversation.brief = mergeBrief(
      conversation.brief,
      briefSchema.partial().parse(body.brief)
    );
  }

  if (body.uiBrief && typeof body.uiBrief === "object") {
    conversation.uiBrief = mergeUiBrief(
      conversation.uiBrief,
      uiBriefSchema.partial().parse(body.uiBrief)
    );
  }

  if (body.status && STATUS_SET.has(body.status)) {
    conversation.status = body.status;
  } else {
    const ready =
      conversation.mode === "ui"
        ? isUiBriefReady(conversation.uiBrief)
        : isBriefReady(conversation.brief);
    if (conversation.status !== "generated" && conversation.status !== "confirmed") {
      conversation.status = ready ? "ready" : "collecting";
    }
  }

  if (body.generatedPrompt === null) {
    conversation.generatedPrompt = undefined;
  } else if (typeof body.generatedPrompt === "string") {
    conversation.generatedPrompt = body.generatedPrompt;
  }

  if (Array.isArray(body.messages)) {
    // Allow full replace only for recovery; keep shape light
    conversation.messages = body.messages as typeof conversation.messages;
  }

  const saved = await saveConversation(conversation);
  return NextResponse.json({ conversation: toConversationPublic(saved) });
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireMpUserId(request);
  if (auth instanceof NextResponse) return auth;
  const { id } = await context.params;

  const ok = await deleteConversation(auth.userId, id);
  if (!ok) {
    return NextResponse.json(
      { error: "not_found", message: "会话不存在" },
      { status: 404 }
    );
  }
  return NextResponse.json({ ok: true });
}
