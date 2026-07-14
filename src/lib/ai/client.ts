import { getAIConfig } from "@/lib/ai/config";
import { LLMError, parseJSONFromText } from "@/lib/ai/parse-json";

export { LLMError };

export interface ChatCompletionOptions {
  system: string;
  user: string;
  temperature?: number;
  maxTokens?: number;
  responseFormat?: "json" | "text";
}

interface ChatMessage {
  content?: string | null;
}

export async function chatCompletionText(
  options: ChatCompletionOptions
): Promise<string> {
  const config = getAIConfig();
  if (!config.apiKey) throw new LLMError("未配置 LLM_API_KEY");

  const data = await requestChatCompletions(config, {
    ...options,
    responseFormat: options.responseFormat ?? "text",
  });
  const content = data.choices?.[0]?.message?.content?.trim();
  if (!content) throw new LLMError("大模型返回内容为空");
  return content;
}

export async function chatCompletionJSON<T>(
  options: ChatCompletionOptions
): Promise<T> {
  const text = await chatCompletionText({
    ...options,
    responseFormat: "json",
  });
  return parseJSONFromText<T>(text);
}

async function requestChatCompletions(
  config: ReturnType<typeof getAIConfig>,
  options: ChatCompletionOptions
) {
  const body: Record<string, unknown> = {
    model: config.model,
    temperature: options.temperature ?? 0.4,
    max_tokens: options.maxTokens ?? 4096,
    messages: [
      { role: "system", content: options.system },
      { role: "user", content: options.user },
    ],
  };

  if (options.responseFormat === "json") {
    body.response_format = { type: "json_object" };
  }

  const response = await fetch(`${config.baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${config.apiKey}`,
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => "");
    throw new LLMError(`LLM 请求失败 (${response.status}): ${errText.slice(0, 200)}`);
  }

  return (await response.json()) as {
    choices?: Array<{ message?: ChatMessage }>;
  };
}
