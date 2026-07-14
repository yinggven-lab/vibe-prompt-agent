import { NextResponse } from "next/server";
import {
  briefSchema,
  briefToSummary,
  isBriefReady,
  type Brief,
} from "@/domain/brief/schema";
import { chatCompletionText, LLMError } from "@/lib/ai/client";
import { getAIConfig } from "@/lib/ai/config";
import { mockGeneratePrompt } from "@/lib/ai/mock";

interface GenerateRequestBody {
  brief: Brief;
  systemPrompt: string;
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as GenerateRequestBody;
    const brief = briefSchema.parse(body.brief ?? {});

    if (!isBriefReady(brief)) {
      return NextResponse.json(
        { error: "必填信息未齐全，无法生成" },
        { status: 400 }
      );
    }

    const config = getAIConfig();
    if (config.mode === "mock") {
      return NextResponse.json({
        prompt: mockGeneratePrompt(brief),
        mode: "mock" as const,
      });
    }

    const system = `${body.systemPrompt}

---
当前任务：根据下方结构化 brief，生成一份可直接复制给 coding agent 的 vibecoding prompt。
只输出最终 prompt 正文，不要 JSON，不要前言。`;

    const user = `结构化需求：\n\n${briefToSummary(brief)}`;

    const prompt = await chatCompletionText({
      system,
      user,
      temperature: 0.5,
      responseFormat: "text",
      maxTokens: 4096,
    });

    return NextResponse.json({
      prompt,
      mode: "llm" as const,
    });
  } catch (error) {
    const message =
      error instanceof LLMError
        ? error.message
        : error instanceof Error
          ? error.message
          : "生成失败";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
