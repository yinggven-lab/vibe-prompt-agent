import { mergeBrief } from "@/domain/brief/schema";
import { mergeUiBrief } from "@/domain/ui-brief/schema";
import {
  isBriefReady,
} from "@/domain/brief/schema";
import { isUiBriefReady } from "@/domain/ui-brief/schema";
import { createId } from "@/lib/utils";
import { runChatTurn } from "@/lib/ai/runChatTurn";
import { runGenerate } from "@/lib/ai/runGenerate";
import { saveConversation } from "@/server/mp/store";
import type { MpConversation } from "@/server/mp/types";

export async function applyChatMessage(
  conversation: MpConversation,
  message: string
) {
  const userMsg = {
    id: createId(),
    role: "user" as const,
    content: message,
    createdAt: Date.now(),
  };
  conversation.messages = [...conversation.messages, userMsg];

  const result = await runChatTurn({
    message,
    agentMode: conversation.mode,
    brief:
      conversation.mode === "ui" ? conversation.uiBrief : conversation.brief,
    messages: conversation.messages.map((m) => ({
      role: m.role,
      content: m.content,
    })),
    systemPrompt: conversation.systemPromptSnapshot,
  });

  if (result.briefPatch && Object.keys(result.briefPatch).length > 0) {
    if (conversation.mode === "ui") {
      conversation.uiBrief = mergeUiBrief(
        conversation.uiBrief,
        result.briefPatch as Parameters<typeof mergeUiBrief>[1]
      );
    } else {
      conversation.brief = mergeBrief(
        conversation.brief,
        result.briefPatch as Parameters<typeof mergeBrief>[1]
      );
    }
  }

  const ready =
    conversation.mode === "ui"
      ? isUiBriefReady(conversation.uiBrief)
      : isBriefReady(conversation.brief);

  if (conversation.status === "generated" || conversation.status === "confirmed") {
    if (Object.keys(result.briefPatch).length > 0) {
      conversation.status = ready ? "ready" : "collecting";
      if (conversation.status === "collecting" || conversation.status === "ready") {
        conversation.generatedPrompt = undefined;
      }
    }
  } else {
    conversation.status = ready ? "ready" : "collecting";
  }

  if (result.suggestedTitle && conversation.title === "新对话") {
    conversation.title = result.suggestedTitle.slice(0, 40);
  } else if (
    conversation.title === "新对话" &&
    message.trim().length > 0
  ) {
    conversation.title = message.trim().slice(0, 28);
  }

  const assistantMsg = {
    id: createId(),
    role: "assistant" as const,
    content: result.assistantMessage,
    createdAt: Date.now(),
  };
  conversation.messages = [...conversation.messages, assistantMsg];

  await saveConversation(conversation);

  return {
    conversation,
    assistantMessage: result.assistantMessage,
    briefPatch: result.briefPatch,
    missingFields: result.missingFields,
    suggestedTitle: result.suggestedTitle,
    mode: result.mode,
  };
}

export async function applyGenerate(conversation: MpConversation) {
  conversation.status = "confirmed";
  await saveConversation(conversation);

  const result = await runGenerate({
    agentMode: conversation.mode,
    brief:
      conversation.mode === "ui" ? conversation.uiBrief : conversation.brief,
    systemPrompt: conversation.systemPromptSnapshot,
  });

  conversation.generatedPrompt = result.prompt;
  conversation.status = "generated";
  conversation.messages = [
    ...conversation.messages,
    {
      id: createId(),
      role: "assistant",
      content:
        conversation.mode === "ui"
          ? "已根据确认的规格生成 UI 组件 prompt，可复制使用。"
          : "已根据确认的需求生成 vibecoding prompt，可复制使用。",
      createdAt: Date.now(),
    },
  ];
  await saveConversation(conversation);

  return { conversation, prompt: result.prompt, mode: result.mode };
}
