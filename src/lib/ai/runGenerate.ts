import {
  briefSchema,
  briefToSummary,
  isBriefReady,
  type Brief,
} from "@/domain/brief/schema";
import {
  uiBriefSchema,
  uiBriefToSummary,
  isUiBriefReady,
  type UiBrief,
} from "@/domain/ui-brief/schema";
import {
  dynamicBriefToSummary,
  isDynamicBriefReady,
  type DynamicBrief,
  type WorkstationField,
} from "@/domain/workstation/schema";
import { chatCompletionText, LLMError } from "@/lib/ai/client";
import { getAIConfig } from "@/lib/ai/config";
import { mockGeneratePrompt, mockGenerateUiPrompt } from "@/lib/ai/mock";
import type { AgentMode } from "@/domain/mode";
import { AgentHttpError } from "@/lib/ai/runChatTurn";

export interface RunGenerateInput {
  agentMode?: AgentMode;
  brief: Brief | UiBrief | DynamicBrief | Record<string, unknown>;
  systemPrompt?: string;
  fields?: WorkstationField[];
  outputGuide?: string;
}

export interface RunGenerateResult {
  prompt: string;
  mode: "llm" | "mock";
}

export async function runGenerate(
  input: RunGenerateInput
): Promise<RunGenerateResult> {
  const config = getAIConfig();
  const systemPrompt = input.systemPrompt || "";
  const fields = input.fields;

  try {
    if (fields && fields.length > 0) {
      const brief = (input.brief || {}) as DynamicBrief;
      if (!isDynamicBriefReady(brief, fields)) {
        throw new AgentHttpError(400, "必填信息未齐全，无法生成");
      }
      const summary = dynamicBriefToSummary(brief, fields);
      if (config.mode === "mock") {
        return {
          prompt: `# Generated Document\n\n${input.outputGuide || ""}\n\n${summary}\n`,
          mode: "mock",
        };
      }

      const prompt = await chatCompletionText({
        system: `${systemPrompt}

---
当前任务：${input.outputGuide || "根据结构化 brief 生成最终文档"}
只输出最终正文，不要 JSON，不要前言。`,
        user: `结构化需求：\n\n${summary}`,
        temperature: 0.5,
        responseFormat: "text",
        maxTokens: 4096,
      });
      return { prompt, mode: "llm" };
    }

    const agentMode: AgentMode = input.agentMode === "ui" ? "ui" : "product";

    if (agentMode === "ui") {
      const brief = uiBriefSchema.parse(input.brief ?? {});
      if (!isUiBriefReady(brief)) {
        throw new AgentHttpError(400, "必填信息未齐全，无法生成");
      }
      if (config.mode === "mock") {
        return { prompt: mockGenerateUiPrompt(brief), mode: "mock" };
      }

      const prompt = await chatCompletionText({
        system: `${systemPrompt}

---
当前任务：根据下方结构化 brief，生成一份可直接复制给 coding agent 的 UI 组件实现 prompt。
只输出最终 prompt 正文，不要 JSON，不要前言。`,
        user: `结构化需求：\n\n${uiBriefToSummary(brief)}`,
        temperature: 0.5,
        responseFormat: "text",
        maxTokens: 4096,
      });

      return { prompt, mode: "llm" };
    }

    const brief = briefSchema.parse(input.brief ?? {});
    if (!isBriefReady(brief)) {
      throw new AgentHttpError(400, "必填信息未齐全，无法生成");
    }

    if (config.mode === "mock") {
      return { prompt: mockGeneratePrompt(brief), mode: "mock" };
    }

    const prompt = await chatCompletionText({
      system: `${systemPrompt}

---
当前任务：根据下方结构化 brief，生成一份可直接复制给 coding agent 的 vibecoding prompt。
只输出最终 prompt 正文，不要 JSON，不要前言。`,
      user: `结构化需求：\n\n${briefToSummary(brief)}`,
      temperature: 0.5,
      responseFormat: "text",
      maxTokens: 4096,
    });

    return { prompt, mode: "llm" };
  } catch (error) {
    if (error instanceof AgentHttpError) throw error;
    if (error instanceof LLMError) throw new AgentHttpError(500, error.message);
    throw new AgentHttpError(
      500,
      error instanceof Error ? error.message : "生成失败"
    );
  }
}
