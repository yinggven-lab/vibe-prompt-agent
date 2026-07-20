# Vibe Prompt Agent

通过对话收集产品需求，整理成结构化库，确认后生成可复制的 vibecoding prompt。

## 功能

- **工作台**：可添加自定义工作站；用自然语言描述，系统拆关键词并生成 Agent Prompt 与收集字段
- 内置「产品 Prompt」「UI 组件」工作站
- 每个工作站：多对话、结构化库、确认后生成文档
- 生成结果一键复制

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

## 小程序 API（网页不受影响）

接口协议见 [`docs/api-protocol.md`](docs/api-protocol.md)。

本地联调（无需微信凭证）：

```bash
# 登录
curl -X POST http://localhost:3000/api/mp/login -H "Content-Type: application/json" -d "{\"code\":\"dev\"}"

# 之后请求头带：Authorization: Bearer <accessToken>
```

环境变量见 `.env.example`：`MP_JWT_SECRET`、`WECHAT_APPID`、`WECHAT_SECRET`。  
会话数据默认写入 `.data/mp-store.json`。

## 微信小程序前端

原生小程序代码在 [`miniprogram/`](miniprogram/)。

### 联调步骤

1. 启动后端：`npm run dev`（默认 `http://localhost:3000`）
2. 用**微信开发者工具**导入项目，目录选 `miniprogram/`
3. AppID 可用测试号 / 游客模式；详情里勾选 **不校验合法域名**（本地 HTTP）
4. 如需改接口地址，编辑 [`miniprogram/config/env.ts`](miniprogram/config/env.ts) 的 `API_BASE_URL`  
   - 模拟器可用 `http://localhost:3000`  
   - 真机请改成电脑局域网 IP，例如 `http://192.168.1.8:3000`

### 功能对齐

- 冷启动自动 `wx.login` → `/api/mp/login`（无微信凭证时后端 Mock）
- 产品 / UI 双模式会话列表（互不串）
- 对话、结构化字段两级展开、确认生成、一键复制
- 设置页分别保存两套 System Prompt（仅影响之后新建的会话）
