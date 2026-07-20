import { NextResponse } from "next/server";
import { AgentHttpError } from "@/lib/ai/runChatTurn";
import { requireMpUserId } from "@/server/mp/auth";
import { getConversation } from "@/server/mp/store";
import { applyChatMessage } from "@/server/mp/service";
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
    const body = (await request.json()) as { message?: string };
    const message = body.message?.trim();
    if (!message) {
      return NextResponse.json(
        { error: "bad_request", message: "消息不能为空" },
        { status: 400 }
      );
    }

    const result = await applyChatMessage(conversation, message);
    return NextResponse.json({
      conversation: toConversationPublic(result.conversation),
      assistantMessage: result.assistantMessage,
      briefPatch: result.briefPatch,
      missingFields: result.missingFields,
      suggestedTitle: result.suggestedTitle,
      mode: result.mode,
    });
  } catch (error) {
    if (error instanceof AgentHttpError) {
      return NextResponse.json(
        { error: error.message, message: error.message },
        { status: error.status }
      );
    }
    return NextResponse.json(
      {
        error: "chat_failed",
        message: error instanceof Error ? error.message : "发送失败",
      },
      { status: 500 }
    );
  }
}
