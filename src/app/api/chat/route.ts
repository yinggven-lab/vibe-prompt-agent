import { NextResponse } from "next/server";
import { AgentHttpError, runChatTurn } from "@/lib/ai/runChatTurn";
import type { AgentMode } from "@/domain/mode";
import type { WorkstationField } from "@/domain/workstation/schema";

interface ChatRequestBody {
  message: string;
  agentMode?: AgentMode;
  brief: Record<string, unknown>;
  messages: Array<{ role: string; content: string }>;
  systemPrompt: string;
  fields?: WorkstationField[];
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as ChatRequestBody;
    const result = await runChatTurn({
      message: body.message,
      agentMode: body.agentMode,
      brief: body.brief,
      messages: body.messages,
      systemPrompt: body.systemPrompt,
      fields: body.fields,
    });
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof AgentHttpError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "聊天失败" },
      { status: 500 }
    );
  }
}
