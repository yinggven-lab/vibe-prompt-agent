import {
  briefSchema,
  getMissingRequiredFields,
  mergeBrief,
  type Brief,
  type BriefFieldKey,
} from "@/domain/brief/schema";
import {
  uiBriefSchema,
  getMissingUiRequiredFields,
  mergeUiBrief,
  type UiBrief,
  type UiBriefFieldKey,
} from "@/domain/ui-brief/schema";
import {
  getMissingDynamicFields,
  isDynamicBriefReady,
  mergeDynamicBrief,
  type DynamicBrief,
  type WorkstationField,
} from "@/domain/workstation/schema";
import { chatCompletionJSON, LLMError } from "@/lib/ai/client";
import { getAIConfig } from "@/lib/ai/config";
import { mockChatTurn, mockUiChatTurn } from "@/lib/ai/mock";
import type { AgentMode } from "@/domain/mode";

export class AgentHttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
    this.name = "AgentHttpError";
  }
}

export interface ChatHistoryItem {
  role: string;
  content: string;
}

export interface RunChatTurnInput {
  message: string;
  agentMode?: AgentMode;
  brief: Brief | UiBrief | DynamicBrief | Record<string, unknown>;
  messages?: ChatHistoryItem[];
  systemPrompt?: string;
  /** When set, use dynamic workstation schema */
  fields?: WorkstationField[];
}

export interface RunChatTurnResult {
  assistantMessage: string;
  briefPatch: Record<string, unknown>;
  missingFields: string[];
  suggestedTitle?: string;
  mode: "llm" | "mock";
}

interface LLMChatResponse {
  assistantMessage: string;
  briefPatch?: Record<string, unknown>;
  suggestedTitle?: string;
}

function mockDynamicChatTurn(
  message: string,
  brief: DynamicBrief,
  fields: WorkstationField[]
): RunChatTurnResult {
  const patch: DynamicBrief = {};
  const text = message.trim();

  for (const field of fields) {
    if (
      text.includes(field.label) ||
      text.toLowerCase().includes(field.key.toLowerCase())
    ) {
      if (field.type === "list") {
        patch[field.key] = text
          .split(/[、,，\n]/)
          .map((s) => s.trim())
          .filter((s) => s.length > 1)
          .slice(0, 6);
      } else {
        patch[field.key] = text.slice(0, 160);
      }
    }
  }

  if (Object.keys(patch).length === 0 && text.length > 4) {
    const firstEmpty = fields.find((f) => {
      const v = brief[f.key];
      if (Array.isArray(v)) return v.length === 0;
      return !String(v || "").trim();
    });
    if (firstEmpty) {
      patch[firstEmpty.key] =
        firstEmpty.type === "list" ? [text.slice(0, 80)] : text.slice(0, 160);
    }
  }

  const merged = mergeDynamicBrief(brief, patch, fields);
  const missing = getMissingDynamicFields(merged, fields);
  const filled = fields.filter((f) => patch[f.key] !== undefined).map((f) => f.label);

  let assistantMessage: string;
  if (isDynamicBriefReady(merged, fields)) {
    assistantMessage =
      "信息已经齐备。请确认右侧结构化摘要，然后点击「确认需求并生成」。";
  } else {
    const ask = missing.slice(0, 2).map((key) => {
      const f = fields.find((x) => x.key === key);
      return `· ${f?.label || key}：${f?.hint || "请补充"}`;
    });
    const ack = filled.length ? `已记下：${filled.join("、")}。` : "收到。";
    assistantMessage = `${ack}\n\n还需要补充：\n${ask.join("\n")}`;
  }

  return {
    assistantMessage,
    briefPatch: patch,
    missingFields: missing,
    suggestedTitle: text.slice(0, 24),
    mode: "mock",
  };
}

export async function runChatTurn(
  input: RunChatTurnInput
): Promise<RunChatTurnResult> {
  const message = input.message?.trim();
  if (!message) throw new AgentHttpError(400, "消息不能为空");

  const systemPrompt = input.systemPrompt || "";
  const history = (input.messages ?? []).slice(-12);
  const config = getAIConfig();
  const fields = input.fields;

  try {
    if (fields && fields.length > 0) {
      const brief = (input.brief || {}) as DynamicBrief;
      if (config.mode === "mock") {
        return mockDynamicChatTurn(message, brief, fields);
      }

      const llm = await chatCompletionJSON<LLMChatResponse>({
        system: systemPrompt,
        user: JSON.stringify(
          {
            fields,
            currentBrief: brief,
            conversationHistory: history,
            latestUserMessage: message,
            instruction:
              "根据最新用户消息更新 briefPatch（仅含字段 key），并写中文 assistantMessage。只输出 JSON。",
          },
          null,
          2
        ),
        temperature: 0.4,
        responseFormat: "json",
      });

      const briefPatch = (llm.briefPatch ?? {}) as DynamicBrief;
      const merged = mergeDynamicBrief(brief, briefPatch, fields);
      return {
        assistantMessage: llm.assistantMessage || "已收到，请继续补充。",
        briefPatch: briefPatch as Record<string, unknown>,
        missingFields: getMissingDynamicFields(merged, fields),
        suggestedTitle: llm.suggestedTitle,
        mode: "llm",
      };
    }

    const agentMode: AgentMode = input.agentMode === "ui" ? "ui" : "product";

    if (agentMode === "ui") {
      const brief = uiBriefSchema.parse(input.brief ?? {});
      if (config.mode === "mock") {
        const result = mockUiChatTurn(message, brief);
        return {
          assistantMessage: result.assistantMessage,
          briefPatch: result.briefPatch as Record<string, unknown>,
          missingFields: result.missingFields,
          suggestedTitle: result.suggestedTitle,
          mode: "mock",
        };
      }

      const llm = await chatCompletionJSON<LLMChatResponse>({
        system: systemPrompt,
        user: JSON.stringify(
          {
            currentBrief: brief,
            conversationHistory: history,
            latestUserMessage: message,
            instruction:
              "根据最新用户消息更新 briefPatch，并写中文 assistantMessage。只输出 JSON。",
          },
          null,
          2
        ),
        temperature: 0.4,
        responseFormat: "json",
      });

      const briefPatch = (llm.briefPatch ?? {}) as Partial<UiBrief>;
      const merged = mergeUiBrief(brief, briefPatch);
      return {
        assistantMessage: llm.assistantMessage || "已收到，请继续补充。",
        briefPatch: briefPatch as Record<string, unknown>,
        missingFields: getMissingUiRequiredFields(merged) as UiBriefFieldKey[],
        suggestedTitle: llm.suggestedTitle,
        mode: "llm",
      };
    }

    const brief = briefSchema.parse(input.brief ?? {});
    if (config.mode === "mock") {
      const result = mockChatTurn(message, brief);
      return {
        assistantMessage: result.assistantMessage,
        briefPatch: result.briefPatch as Record<string, unknown>,
        missingFields: result.missingFields,
        suggestedTitle: result.suggestedTitle,
        mode: "mock",
      };
    }

    const llm = await chatCompletionJSON<LLMChatResponse>({
      system: systemPrompt,
      user: JSON.stringify(
        {
          currentBrief: brief,
          conversationHistory: history,
          latestUserMessage: message,
          instruction:
            "根据最新用户消息更新 briefPatch，并写一句中文 assistantMessage。只输出 JSON。",
        },
        null,
        2
      ),
      temperature: 0.4,
      responseFormat: "json",
    });

    const briefPatch = (llm.briefPatch ?? {}) as Partial<Brief>;
    const merged = mergeBrief(brief, briefPatch);
    return {
      assistantMessage: llm.assistantMessage || "已收到，请继续补充需求。",
      briefPatch: briefPatch as Record<string, unknown>,
      missingFields: getMissingRequiredFields(merged) as BriefFieldKey[],
      suggestedTitle: llm.suggestedTitle,
      mode: "llm",
    };
  } catch (error) {
    if (error instanceof AgentHttpError) throw error;
    if (error instanceof LLMError) throw new AgentHttpError(500, error.message);
    throw new AgentHttpError(
      500,
      error instanceof Error ? error.message : "聊天失败"
    );
  }
}
