# Vibe Prompt Agent

通过对话收集产品需求，整理成结构化库，确认后生成可复制的 vibecoding prompt。

## 功能

- 多对话窗口，上下文互不串扰
- 结构化需求库（目标、功能、技术栈、风格参考、使用者、场景等）
- 必填齐全后才可确认并生成
- 生成结果一键复制
- 自定义 Agent System Prompt（新对话快照）

## 技术栈

- Next.js App Router + TypeScript + Tailwind
- Zustand + Dexie（IndexedDB）
- OpenAI 兼容 LLM；未配置时自动 Mock

## 快速开始

```bash
npm install
npm run dev
```

访问 http://localhost:3000

## LLM 配置（可选）

创建 `.env.local`：

```env
LLM_API_KEY=your-api-key
LLM_BASE_URL=https://api.openai.com/v1
LLM_MODEL=gpt-4o-mini
```

未配置时使用 Mock 模式，可完整体验对话 → 抽取 → 确认 → 生成 → 复制。
