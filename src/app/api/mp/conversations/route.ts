import { NextResponse } from "next/server";
import { requireMpUserId } from "@/server/mp/auth";
import {
  createConversation,
  listConversations,
} from "@/server/mp/store";
import {
  toConversationPublic,
  toConversationSummary,
} from "@/server/mp/types";
import type { AgentMode } from "@/domain/mode";

export async function GET(request: Request) {
  const auth = await requireMpUserId(request);
  if (auth instanceof NextResponse) return auth;

  const { searchParams } = new URL(request.url);
  const modeParam = searchParams.get("mode");
  const mode: AgentMode | undefined =
    modeParam === "ui" || modeParam === "product" ? modeParam : undefined;

  const items = await listConversations(auth.userId, mode);
  return NextResponse.json({
    items: items.map(toConversationSummary),
  });
}

export async function POST(request: Request) {
  const auth = await requireMpUserId(request);
  if (auth instanceof NextResponse) return auth;

  const body = (await request.json().catch(() => ({}))) as { mode?: string };
  const mode: AgentMode = body.mode === "ui" ? "ui" : "product";
  const conversation = await createConversation(auth.userId, mode);

  return NextResponse.json(
    { conversation: toConversationPublic(conversation) },
    { status: 201 }
  );
}
