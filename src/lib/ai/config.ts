export type AIMode = "llm" | "mock";

export interface AIConfig {
  mode: AIMode;
  apiKey: string;
  baseUrl: string;
  model: string;
}

export function getAIConfig(): AIConfig {
  const apiKey = process.env.LLM_API_KEY?.trim() ?? "";
  const forceMock = process.env.USE_MOCK_AI === "true";
  const mode: AIMode = !forceMock && apiKey ? "llm" : "mock";

  return {
    mode,
    apiKey,
    baseUrl: (process.env.LLM_BASE_URL?.trim() || "https://api.openai.com/v1").replace(
      /\/$/,
      ""
    ),
    model: process.env.LLM_MODEL?.trim() || "gpt-4o-mini",
  };
}

export function getPublicAIStatus() {
  const config = getAIConfig();
  const forceMock = process.env.USE_MOCK_AI === "true";
  return {
    mode: config.mode,
    model: config.mode === "llm" ? config.model : undefined,
    reason:
      config.mode === "mock"
        ? forceMock
          ? "forced"
          : "missing_api_key"
        : undefined,
  };
}
