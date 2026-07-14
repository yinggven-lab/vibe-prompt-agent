import { NextResponse } from "next/server";
import {
  briefSchema,
  getMissingRequiredFields,
  mergeBrief,
  type Brief,
} from "@/domain/brief/schema";
import { chatCompletionJSON, LLMError } from "@/lib/ai/client";
import { getAIConfig } from "@/lib/ai/config";
import { mockChatTurn } from "@/lib/ai/mock";

interface ChatRequestBody {
  message: string;
  brief: Brief;
  messages: Array<{ role: string; content: string }>;
  systemPrompt: string;
}

interface LLMChatResponse {
  assistantMessage: string;
  briefPatch?: Partial<Brief>;
  suggestedTitle?: string;
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as ChatRequestBody;
    const message = body.message?.trim();
    if (!message) {
      return NextResponse.json({ error: "消息不能为空" }, { status: 400 });
    }

    const brief = briefSchema.parse(body.brief ?? {});
    const systemPrompt = body.systemPrompt || "";
    const history = (body.messages ?? []).slice(-12);

    const config = getAIConfig();
    if (config.mode === "mock") {
      const result = mockChatTurn(message, brief);
      return NextResponse.json({
        ...result,
        mode: "mock" as const,
      });
    }

    const userPayload = JSON.stringify(
      {
        currentBrief: brief,
        conversationHistory: history,
        latestUserMessage: message,
        instruction:
          "根据最新用户消息更新 briefPatch，并写一句中文 assistantMessage。只输出 JSON。",
      },
      null,
      2
    );

    const llm = await chatCompletionJSON<LLMChatResponse>({
      system: systemPrompt,
      user: userPayload,
      temperature: 0.4,
      responseFormat: "json",
    });

    const briefPatch = llm.briefPatch ?? {};
    const merged = mergeBrief(brief, briefPatch);
    const missingFields = getMissingRequiredFields(merged);

    return NextResponse.json({
      assistantMessage: llm.assistantMessage || "已收到，请继续补充需求。",
      briefPatch,
      missingFields,
      suggestedTitle: llm.suggestedTitle,
      mode: "llm" as const,
    });
  } catch (error) {
    const message =
      error instanceof LLMError
        ? error.message
        : error instanceof Error
          ? error.message
          : "聊天失败";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
