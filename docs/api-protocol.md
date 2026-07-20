# Vibe Prompt Agent — 多端接口协议

> 版本：`v0.2`  
> 状态：Agent 核心已实现；`/api/mp/*` 小程序接口已落地（本地 JSON 存储，可换数据库）  
> Base URL：部署后的 HTTPS 根地址，例如 `https://api.example.com`  
> 数据格式：`application/json`；字符编码 UTF-8

本文约定 **网页端** 与 **微信小程序端** 共用的后端接口形态。  
网页可继续本地持有会话（IndexedDB）；小程序通过带鉴权的会话接口由服务端持有数据。两端在「对话抽取 / 生成 prompt」上共用同一套 Agent 接口。

---

## 1. 通用约定

### 1.1 Agent 模式

| 值 | 含义 |
|----|------|
| `product` | 产品 vibecoding prompt |
| `ui` | UI 组件设计 prompt |

字段名：`agentMode`。缺省时按 `product` 处理。

### 1.2 鉴权

| 客户端 | 规则 |
|--------|------|
| 网页（现状） | Agent 接口可匿名调用；会话由浏览器本地管理 |
| 小程序 | 除登录与健康检查外，请求头必须带 `Authorization: Bearer <accessToken>` |

未授权时返回 `401`：

```json
{ "error": "unauthorized", "message": "未登录或令牌无效" }
```

### 1.3 统一错误形态

失败时 HTTP 状态码为 `4xx` / `5xx`，body：

```json
{
  "error": "机器可读错误码或简短原因",
  "message": "可选，人类可读说明"
}
```

当前已实现的接口多数仅返回 `{ "error": "..." }`；新接口建议同时带 `message`。客户端应兼容只有 `error` 的情况。

### 1.4 AI 运行模式（响应附属字段）

部分接口成功时可能带：

| 字段 | 类型 | 说明 |
|------|------|------|
| `mode` | `"llm" \| "mock"` | 本次由真实模型还是 Mock 完成 |

---

## 2. 领域模型

### 2.1 Message

```ts
type MessageRole = "user" | "assistant" | "system";

interface ChatMessage {
  id?: string;          // 服务端持久化时必有；无状态 Agent 调用时可省略
  role: MessageRole;
  content: string;
  createdAt?: number;   // ms 时间戳
}
```

向 Agent 接口传历史时，可只传 `{ role, content }`。

### 2.2 ProductBrief（`agentMode = "product"`）

| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `goal` | string | 是 | 一句话目标 |
| `features` | string[] | 是 | 至少 1 条 |
| `stack` | string | 是 | 技术栈 |
| `style` | string | 是 | 风格（含参考描述） |
| `audience` | string | 是 | 目标使用者 |
| `scene` | string | 是 | 使用场景 |
| `deliverable` | string | 是 | 交付形态 |
| `value` | string | 否 | 产品价值 |
| `constraints` | string | 否 | 其他要求 |
| `examples` | string | 否 | 参考 / 反例 |

完整性：上表「必填」均非空（`features.length >= 1`）才允许生成。

### 2.3 UiBrief（`agentMode = "ui"`）

| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `name` | string | 是 | 组件名称 |
| `purpose` | string | 是 | 用途 |
| `anatomy` | string | 是 | 结构组成 |
| `visuals` | string | 是 | 视觉效果 |
| `states` | string | 是 | 状态 |
| `stack` | string | 是 | 技术栈 |
| `interaction` | string | 否 | 交互细节 |
| `props` | string | 否 | API / Props |
| `references` | string | 否 | 参考 |
| `constraints` | string | 否 | 约束 |

### 2.4 Conversation（服务端持久化；小程序用）

```ts
type ConversationStatus =
  | "collecting"
  | "ready"
  | "confirmed"
  | "generated";

interface Conversation {
  id: string;
  mode: "product" | "ui";
  title: string;
  createdAt: number;
  updatedAt: number;
  messages: ChatMessage[];
  brief: ProductBrief;     // product 模式使用
  uiBrief: UiBrief;        // ui 模式使用
  status: ConversationStatus;
  generatedPrompt?: string;
  systemPromptSnapshot: string;
}
```

### 2.5 Settings（按用户；两套 system prompt 分离）

```ts
interface UserSettings {
  systemPrompts: {
    product: string;
    ui: string;
  };
  updatedAt: number;
}
```

---

## 3. 已实现：Agent 核心接口（网页已用，小程序可共用）

> 路径相对 Base URL。  
> 这两支接口**无状态**：客户端传入完整 brief + 历史；服务端不读写会话库。  
> 网页现状即如此。小程序也可先这样对接，再叠加第 4 节会话 API。

### 3.1 获取 AI 状态

`GET /api/ai/status`

**响应 200**

```json
{
  "mode": "llm",
  "model": "gpt-4o-mini",
  "reason": null
}
```

| 字段 | 说明 |
|------|------|
| `mode` | `llm` 或 `mock` |
| `model` | 仅 `llm` 时有值 |
| `reason` | `mock` 时可为 `"missing_api_key"` / `"forced"` |

---

### 3.2 对话一轮（抽取 + 回复）

`POST /api/chat`

**请求**

```json
{
  "message": "我想做一个极简的待办 App",
  "agentMode": "product",
  "systemPrompt": "……该会话快照的 system prompt……",
  "brief": {
    "goal": "",
    "features": [],
    "value": "",
    "stack": "",
    "style": "",
    "audience": "",
    "scene": "",
    "deliverable": "",
    "constraints": "",
    "examples": ""
  },
  "messages": [
    { "role": "user", "content": "……" },
    { "role": "assistant", "content": "……" }
  ]
}
```

| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `message` | string | 是 | 本轮用户输入，trim 后非空 |
| `agentMode` | `"product" \| "ui"` | 否 | 默认 `product` |
| `systemPrompt` | string | 是* | 会话级 system prompt 快照；空字符串时行为降级 |
| `brief` | ProductBrief \| UiBrief | 是 | 与 `agentMode` 对应的当前结构化库 |
| `messages` | `{role,content}[]` | 否 | 历史；服务端可截断最近 N 轮（当前约 12） |

`agentMode = "ui"` 时，`brief` 使用 UiBrief 字段。

**响应 200**

```json
{
  "assistantMessage": "已记下：目标。\n\n还需要补充：…",
  "briefPatch": {
    "goal": "做一个极简的待办 App"
  },
  "missingFields": ["features", "stack", "style", "audience", "scene", "deliverable"],
  "suggestedTitle": "做一个极简的待办 App",
  "mode": "llm"
}
```

| 字段 | 类型 | 说明 |
|------|------|------|
| `assistantMessage` | string | 展示给用户的回复 |
| `briefPatch` | object | 本轮增量/修正；客户端 merge 进本地或服务端 brief |
| `missingFields` | string[] | 合并后仍缺失的必填字段 key |
| `suggestedTitle` | string? | 可选，用于更新会话标题 |
| `mode` | `"llm" \| "mock"` | AI 运行模式 |

**错误**

| HTTP | 条件 |
|------|------|
| 400 | `message` 为空 |
| 500 | LLM / 解析失败等 |

Merge 规则（客户端应遵守）：

- 字符串字段：patch 非空则覆盖  
- `features`（仅 product）：以 patch 数组为准（完整列表替换）  
- patch 未出现的字段保持原值  

---

### 3.3 确认后生成最终 Prompt

`POST /api/generate`

**前置条件**：对应模式的 brief 必填已齐，否则 `400`。

**请求**

```json
{
  "agentMode": "product",
  "systemPrompt": "……",
  "brief": { }
}
```

| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `agentMode` | `"product" \| "ui"` | 否 | 默认 `product` |
| `systemPrompt` | string | 是* | 生成时沿用该会话快照 |
| `brief` | ProductBrief \| UiBrief | 是 | 确认后的完整结构化库 |

**响应 200**

```json
{
  "prompt": "# Vibecoding Prompt\n\n...",
  "mode": "llm"
}
```

| 字段 | 说明 |
|------|------|
| `prompt` | 可复制的最终文本 |
| `mode` | `llm` / `mock` |

**错误**

| HTTP | 条件 |
|------|------|
| 400 | 必填未齐：`必填信息未齐全，无法生成` |
| 500 | 生成失败 |

---

## 4. 小程序会话与账号接口（已实现）

> 网页可不调用本节。数据默认落在服务端 `.data/mp-store.json`（开发用）；生产建议替换为数据库。  
> 未配置 `WECHAT_APPID` / `WECHAT_SECRET` 时，登录为 Mock：`code` 任意非空即可，`code=dev` 固定同一用户。

### 4.1 微信登录

`POST /api/mp/login`

**请求**

```json
{ "code": "wx.login 返回的 code" }
```

**响应 200**

```json
{
  "accessToken": "jwt-or-session-token",
  "expiresIn": 7200,
  "user": { "id": "usr_xxx" }
}
```

### 4.2 列出会话

`GET /api/mp/conversations?mode=product`

**Header**：`Authorization: Bearer <token>`

**响应 200**

```json
{
  "items": [
    {
      "id": "conv_xxx",
      "mode": "product",
      "title": "待办 App",
      "status": "collecting",
      "updatedAt": 1710000000000
    }
  ]
}
```

### 4.3 创建会话

`POST /api/mp/conversations`

```json
{ "mode": "ui" }
```

**响应 201**

```json
{
  "conversation": { /* 完整 Conversation，含 systemPromptSnapshot */ }
}
```

说明：创建时服务端将**当前用户该 mode 的 system prompt**写入 `systemPromptSnapshot`。

### 4.4 获取 / 更新会话

`GET /api/mp/conversations/:id`  
`PATCH /api/mp/conversations/:id`

PATCH 可更新：`title`、`messages`、`brief` / `uiBrief`、`status`、`generatedPrompt` 等（按实现收敛字段白名单）。

`DELETE /api/mp/conversations/:id` — 删除会话。

### 4.5 用户设置（两套 System Prompt）

`GET /api/mp/settings`  
`PUT /api/mp/settings`

```json
{
  "systemPrompts": {
    "product": "……",
    "ui": "……"
  }
}
```

两套必须分离存储，禁止混用。

### 4.6 服务端编排：发消息

`POST /api/mp/conversations/:id/messages`

```json
{ "message": "用户本轮输入" }
```

**响应 200**

```json
{
  "conversation": { },
  "assistantMessage": "…",
  "briefPatch": { },
  "missingFields": [],
  "suggestedTitle": "…",
  "mode": "mock"
}
```

服务端：读会话 → 与 `/api/chat` 相同逻辑 → 写回 messages / brief → 返回完整会话。

### 4.7 服务端编排：确认生成

`POST /api/mp/conversations/:id/generate`

无 body。服务端校验必填 → 生成 prompt → 写回 `generatedPrompt` 与 status。

**响应 200**

```json
{
  "conversation": { },
  "prompt": "# …",
  "mode": "mock"
}
```

网页**不必**改用 4.6 / 4.7。

---

## 5. 客户端对接流程

### 5.1 网页（现状，保持）

```
本地会话 → POST /api/chat（带 brief + messages + systemPromptSnapshot）
         → merge briefPatch
必填齐全且用户确认 → POST /api/generate
         → 展示 prompt，本地复制
```

### 5.2 小程序（推荐）

```
wx.login → POST /api/mp/login → 存 accessToken
按 mode 拉会话列表 / 创建会话
发消息：
  A. 无状态：组包 POST /api/chat，再 PATCH 会话写回
  B. 编排：POST /api/mp/conversations/:id/messages
确认生成 → POST /api/generate（或 mp 编排版）→ 展示并 setClipboardData
设置页：GET/PUT /api/mp/settings（product / ui 分开展示）
```

### 5.3 微信合法域名

小程序后台配置 `request` 合法域名 = API 的 HTTPS 主机名。  
LLM 厂商域名**不要**配给小程序；只配你们自己的 API。

---

## 6. 版本与兼容

| 规则 | 说明 |
|------|------|
| 向后兼容 | 新增字段用可选；不随意改名或改类型 |
| `agentMode` | 已支持；旧客户端不传则视为 `product` |
| Breaking change | 升主版本（v1 → v2），并在文档标明迁移 |

---

## 7. 与当前仓库的对应关系

| 协议 | 代码 |
|------|------|
| `GET /api/ai/status` | `src/app/api/ai/status/route.ts` |
| `POST /api/chat` | `src/app/api/chat/route.ts` |
| `POST /api/generate` | `src/app/api/generate/route.ts` |
| ProductBrief | `src/domain/brief/schema.ts` |
| UiBrief | `src/domain/ui-brief/schema.ts` |
| agentMode | `src/domain/mode.ts` |
| `POST /api/mp/login` | `src/app/api/mp/login/route.ts` |
| `GET/POST /api/mp/conversations` | `src/app/api/mp/conversations/route.ts` |
| `GET/PATCH/DELETE /api/mp/conversations/:id` | `src/app/api/mp/conversations/[id]/route.ts` |
| `POST .../messages` | `src/app/api/mp/conversations/[id]/messages/route.ts` |
| `POST .../generate` | `src/app/api/mp/conversations/[id]/generate/route.ts` |
| `GET/PUT /api/mp/settings` | `src/app/api/mp/settings/route.ts` |
| MP 存储 / 鉴权 | `src/server/mp/*` |

---

## 8. 变更记录

| 版本 | 日期 | 说明 |
|------|------|------|
| v0.1 | 2026-07-18 | 初稿：对齐现网 Agent 接口，预留小程序登录与会话 |
| v0.2 | 2026-07-18 | 实现 `/api/mp/*`；抽取 `runChatTurn` / `runGenerate` 供网页与小程序共用 |
