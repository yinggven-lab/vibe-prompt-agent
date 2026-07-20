import { getAIConfig } from "@/lib/ai/config";
import { chatCompletionJSON } from "@/lib/ai/client";
import type { WorkstationField } from "@/domain/workstation/schema";

export interface WorkstationDesignResult {
  name: string;
  description: string;
  keywords: string[];
  fields: WorkstationField[];
  systemPrompt: string;
  outputGuide: string;
  emptyTitle: string;
  emptyBody: string;
  placeholder: string;
}

function mockDesign(description: string): WorkstationDesignResult {
  const text = description.trim();
  const keywords = Array.from(
    new Set(
      (text.match(/[\u4e00-\u9fffA-Za-z0-9]{2,12}/g) || [])
        .filter((w) => !["我想", "做一个", "通过", "然后", "生成", "收集"].includes(w))
        .slice(0, 8)
    )
  );

  const isResume = /简历|履历|JD|求职/.test(text);
  const isUi = /组件|UI|按钮|视觉/.test(text);
  const isProduct = /产品|vibecoding|落地页|App|应用/.test(text) || (!isResume && !isUi);

  if (isResume) {
    return {
      name: "履历收集站",
      description: "通过对话完善履历结构化信息并生成文档",
      keywords: keywords.length ? keywords : ["教育", "工作经历", "项目", "技能"],
      fields: [
        { key: "role", label: "目标岗位", hint: "想投什么方向", required: true, type: "text" },
        { key: "education", label: "教育经历", hint: "学校、专业、时间", required: true, type: "text" },
        { key: "experience", label: "工作经历", hint: "公司、职责、成果", required: true, type: "list" },
        { key: "projects", label: "项目经历", hint: "关键项目与贡献", required: true, type: "list" },
        { key: "skills", label: "技能", hint: "技术栈与工具", required: true, type: "list" },
        { key: "highlights", label: "亮点", hint: "量化成果或独特优势", required: false, type: "text" },
      ],
      systemPrompt: buildSystemPrompt(
        "履历收集站",
        "通过对话收集履历事实，整理成结构化库，确认后生成履历文档或改写稿。",
        ["role", "education", "experience", "projects", "skills"]
      ),
      outputGuide: "生成结构清晰的履历 Markdown 文档",
      emptyTitle: "先聊聊你的经历？",
      emptyBody: "可以说目标岗位，或直接讲一段工作/项目经历。",
      placeholder: "例如：我有一段电商后台的实习经历…",
    };
  }

  if (isUi) {
    return {
      name: keywords[0] ? `${keywords[0]}组件站` : "UI 组件站",
      description: text.slice(0, 80),
      keywords: keywords.length ? keywords : ["组件", "视觉", "状态"],
      fields: [
        { key: "name", label: "组件名称", hint: "叫什么", required: true, type: "text" },
        { key: "purpose", label: "用途", hint: "解决什么问题", required: true, type: "text" },
        { key: "visuals", label: "视觉效果", hint: "风格与参考", required: true, type: "text" },
        { key: "states", label: "状态", hint: "各状态差异", required: true, type: "text" },
        { key: "stack", label: "技术栈", hint: "实现技术", required: true, type: "text" },
        { key: "details", label: "其他细节", hint: "交互或约束（可选）", required: false, type: "text" },
      ],
      systemPrompt: buildSystemPrompt(
        "UI 组件站",
        text,
        ["name", "purpose", "visuals", "states", "stack"]
      ),
      outputGuide: "生成 UI 组件实现 prompt",
      emptyTitle: "要设计什么组件？",
      emptyBody: "描述组件与视觉参考，我会整理成规格。",
      placeholder: "描述组件…",
    };
  }

  return {
    name: isProduct ? "产品需求站" : "信息收集站",
    description: text.slice(0, 100) || "对话收集信息并生成文档",
    keywords: keywords.length ? keywords : ["目标", "要点", "约束", "产出"],
    fields: [
      { key: "goal", label: "目标", hint: "要完成什么", required: true, type: "text" },
      { key: "points", label: "关键要点", hint: "必须覆盖的点", required: true, type: "list" },
      { key: "audience", label: "对象", hint: "给谁用/给谁看", required: true, type: "text" },
      { key: "constraints", label: "约束", hint: "限制与要求", required: false, type: "text" },
      { key: "output", label: "产出形态", hint: "最终要什么文档/结果", required: true, type: "text" },
    ],
    systemPrompt: buildSystemPrompt(
      "信息收集站",
      text,
      ["goal", "points", "audience", "output"]
    ),
    outputGuide: "根据结构化库生成最终文档或 prompt",
    emptyTitle: "从哪里开始？",
    emptyBody: "用自然语言描述你的目标，我会拆成结构化字段继续追问。",
    placeholder: "描述你的目标与背景…",
  };
}

function buildSystemPrompt(name: string, brief: string, requiredKeys: string[]): string {
  return `你是工作站「${name}」的助手。通过对话收集信息并更新结构化库，字段齐全前不要声称可以最终生成。

## 用户创建意图
${brief}

## 职责
1. 只提取用户明确提到或可合理推断的字段，不要编造。
2. 必填未齐时，每次只追问 1–2 个关键缺失项。
3. 字段齐备后简要复述，并提示用户确认生成。

## 必填字段 key
${requiredKeys.map((k) => `- ${k}`).join("\n")}

## 输出格式
只输出 JSON：
{
  "assistantMessage": "中文回复",
  "briefPatch": { "字段key": "值或字符串数组" },
  "suggestedTitle": "可选短标题"
}`;
}

export async function designWorkstationFromDescription(
  description: string
): Promise<WorkstationDesignResult> {
  const text = description.trim();
  if (!text) throw new Error("请先描述这个工作站要做什么");

  const config = getAIConfig();
  if (config.mode === "mock") {
    return mockDesign(text);
  }

  const result = await chatCompletionJSON<WorkstationDesignResult>({
    system: `你是工作站设计师。用户用自然语言描述想做的「对话收集信息→结构化库→生成文档」工作站。
你需要：
1. 提炼 keywords（5–10 个短词）
2. 设计 fields（4–10 个，含 key/label/hint/required/type，type 仅为 text 或 list）
3. 生成完整 systemPrompt（中文，要求助手按字段收集、输出 JSON briefPatch）
4. 给出 name、description、outputGuide、emptyTitle、emptyBody、placeholder

只输出 JSON，不要 markdown。`,
    user: text,
    temperature: 0.4,
    responseFormat: "json",
  });

  return {
    name: result.name || "未命名工作站",
    description: result.description || text.slice(0, 80),
    keywords: result.keywords?.length ? result.keywords : mockDesign(text).keywords,
    fields: (result.fields || []).map((f) => ({
      key: f.key,
      label: f.label,
      hint: f.hint || "",
      required: Boolean(f.required),
      type: f.type === "list" ? "list" : "text",
    })),
    systemPrompt: result.systemPrompt || buildSystemPrompt(result.name || "工作站", text, ["goal"]),
    outputGuide: result.outputGuide || "生成最终文档",
    emptyTitle: result.emptyTitle || "开始吧",
    emptyBody: result.emptyBody || "描述你的需求。",
    placeholder: result.placeholder || "输入…",
  };
}
