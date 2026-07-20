import { NextResponse } from "next/server";
import { AgentHttpError } from "@/lib/ai/runChatTurn";
import { runGenerate } from "@/lib/ai/runGenerate";
import type { AgentMode } from "@/domain/mode";
import type { WorkstationField } from "@/domain/workstation/schema";

interface GenerateRequestBody {
  agentMode?: AgentMode;
  brief: Record<string, unknown>;
  systemPrompt: string;
  fields?: WorkstationField[];
  outputGuide?: string;
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as GenerateRequestBody;
    const result = await runGenerate({
      agentMode: body.agentMode,
      brief: body.brief,
      systemPrompt: body.systemPrompt,
      fields: body.fields,
      outputGuide: body.outputGuide,
    });
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof AgentHttpError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "生成失败" },
      { status: 500 }
    );
  }
}
