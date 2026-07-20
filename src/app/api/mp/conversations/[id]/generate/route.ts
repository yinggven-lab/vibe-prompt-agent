import { NextResponse } from "next/server";
import { AgentHttpError } from "@/lib/ai/runChatTurn";
import { requireMpUserId } from "@/server/mp/auth";
import { getConversation, saveConversation } from "@/server/mp/store";
import { applyGenerate } from "@/server/mp/service";
import { toConversationPublic } from "@/server/mp/types";

export async function POST(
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

  try {
    const result = await applyGenerate(conversation);
    return NextResponse.json({
      conversation: toConversationPublic(result.conversation),
      prompt: result.prompt,
      mode: result.mode,
    });
  } catch (error) {
    conversation.status = "ready";
    await saveConversation(conversation).catch(() => undefined);

    if (error instanceof AgentHttpError) {
      return NextResponse.json(
        { error: error.message, message: error.message },
        { status: error.status }
      );
    }
    return NextResponse.json(
      {
        error: "generate_failed",
        message: error instanceof Error ? error.message : "生成失败",
      },
      { status: 500 }
    );
  }
}
