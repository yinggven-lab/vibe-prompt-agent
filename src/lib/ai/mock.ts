import {
  BRIEF_FIELD_LABELS,
  getMissingRequiredFields,
  isBriefReady,
  mergeBrief,
  type Brief,
  type BriefFieldKey,
} from "@/domain/brief/schema";
import { briefToSummary } from "@/domain/brief/schema";

export interface ChatTurnResult {
  assistantMessage: string;
  briefPatch: Partial<Brief>;
  missingFields: BriefFieldKey[];
  suggestedTitle?: string;
}

const FIELD_KEYWORDS: Array<{ key: BriefFieldKey; patterns: RegExp[] }> = [
  {
    key: "goal",
    patterns: [/想做|做一个|目标是|我要|希望做|产品是|应用是|帮我做/],
  },
  {
    key: "features",
    patterns: [/功能|支持|可以|需要有|核心是|演示|demo/i],
  },
  {
    key: "stack",
    patterns: [
      /Next\.?js|React|Vue|Svelte|TypeScript|Python|Tailwind|Node|Swift|Flutter|技术栈|用\s*[A-Za-z]/i,
    ],
  },
  {
    key: "style",
    patterns: [/风格|像|参考|极简|留白|Notion|干净|配色|视觉|UI/i],
  },
  {
    key: "audience",
    patterns: [/用户是|给.+用|面向|使用者|目标用户|个人|团队/],
  },
  {
    key: "scene",
    patterns: [/场景|在.+时候|用于|工作流|日常|写作时|编码时/],
  },
  {
    key: "deliverable",
    patterns: [/落地页|单页|SPA|CLI|网站|网页|App|应用|插件|工具/i],
  },
  {
    key: "value",
    patterns: [/价值|优势|独特|和别人不同|为什么/],
  },
  {
    key: "constraints",
    patterns: [/不要|必须|禁止|约束|要求|交互细节|特殊/],
  },
  {
    key: "examples",
    patterns: [/比如|例如|反例|参考站|类似/],
  },
];

function extractFeatures(text: string): string[] {
  const lines = text
    .split(/[\n；;]/)
    .map((l) => l.replace(/^[-*•\d.、\s]+/, "").trim())
    .filter((l) => l.length >= 2 && l.length < 80);

  const fromList = lines.filter(
    (l) => /功能|支持|可以|列表|展示/.test(l) || /^[^\s]{2,40}$/.test(l)
  );

  if (fromList.length >= 2) return fromList.slice(0, 8);

  const bulletMatch = text.match(/(?:功能|包含|支持)[：:]\s*(.+)/);
  if (bulletMatch?.[1]) {
    return bulletMatch[1]
      .split(/[、,，和与]/)
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 8);
  }

  return [];
}

function pickSentence(text: string, patterns: RegExp[]): string {
  const sentences = text.split(/[。！？\n]/).map((s) => s.trim()).filter(Boolean);
  for (const sentence of sentences) {
    if (patterns.some((p) => p.test(sentence))) return sentence;
  }
  return "";
}

export function mockChatTurn(
  userMessage: string,
  currentBrief: Brief
): ChatTurnResult {
  const patch: Partial<Brief> = {};
  const text = userMessage.trim();

  for (const { key, patterns } of FIELD_KEYWORDS) {
    if (key === "features") {
      const features = extractFeatures(text);
      if (features.length > 0) patch.features = features;
      continue;
    }
    if (patterns.some((p) => p.test(text))) {
      const sentence = pickSentence(text, patterns) || text.slice(0, 120);
      if (sentence) {
        (patch as Record<string, string>)[key] = sentence;
      }
    }
  }

  // First message with no clear field → treat as goal seed
  if (Object.keys(patch).length === 0 && text.length > 4) {
    if (!currentBrief.goal) patch.goal = text.slice(0, 160);
  }

  // Heuristic stack from common tokens
  const stackHit = text.match(
    /\b(Next\.?js|React|Vue|Svelte|TypeScript|Python|Tailwind|SwiftUI|Flutter)\b/i
  );
  if (stackHit && !currentBrief.stack) {
    patch.stack = stackHit[1];
  }

  const merged = mergeBrief(currentBrief, patch);
  const missing = getMissingRequiredFields(merged);

  const filledLabels = (Object.keys(patch) as BriefFieldKey[])
    .filter((k) => patch[k] !== undefined)
    .map((k) => BRIEF_FIELD_LABELS[k]);

  let assistantMessage: string;
  if (isBriefReady(merged)) {
    assistantMessage =
      "需求信息已经齐备。请在右侧确认结构化摘要，然后点击「确认需求并生成」。若还要改某一项，直接说即可。";
  } else {
    const nextAsk = missing.slice(0, 2);
    const askLines = nextAsk.map((key) => {
      if (key === "style") {
        return "风格参考：可以说说喜欢的网站、视觉关键词，或一段参考描述";
      }
      if (key === "audience") return "目标使用者：主要给谁用？";
      if (key === "scene") return "使用场景：通常在什么情境下打开这个产品？";
      if (key === "features") return "核心功能：demo 需要展示哪几条关键能力？";
      if (key === "deliverable") return "交付形态：落地页、SPA、CLI 还是别的？";
      if (key === "stack") return "技术栈：希望用哪些框架或语言？";
      return `${BRIEF_FIELD_LABELS[key]}：${key === "goal" ? "用一句话描述目标" : "请补充"}`;
    });

    const ack =
      filledLabels.length > 0
        ? `已记下：${filledLabels.join("、")}。`
        : "收到。";
    assistantMessage = `${ack}\n\n还需要补充：\n${askLines.map((l) => `· ${l}`).join("\n")}`;
  }

  const suggestedTitle =
    merged.goal && merged.goal.length >= 4
      ? merged.goal.slice(0, 24)
      : undefined;

  return {
    assistantMessage,
    briefPatch: patch,
    missingFields: missing,
    suggestedTitle,
  };
}

export function mockGeneratePrompt(brief: Brief): string {
  const features =
    brief.features.length > 0
      ? brief.features.map((f, i) => `${i + 1}. ${f}`).join("\n")
      : "- (define core demo features)";

  return `# Vibecoding Prompt

## Goal
${brief.goal || "(goal)"}

## Core Features (demo must show)
${features}

## Product Value
${brief.value || "(optional — unique value)"}

## Tech Stack
${brief.stack || "(stack)"}

## Style & References
${brief.style || "(style references)"}
Encourage concrete visual/interaction references. Prefer minimal whitespace-heavy layouts when user asks for Notion-like calm.

## Audience
${brief.audience || "(who uses it)"}

## Scene
${brief.scene || "(when / where they use it)"}

## Deliverable
${brief.deliverable || "(landing page / SPA / CLI / ...)"}

## Other Requirements
${brief.constraints || "(optional constraints)"}

## Examples / Anti-examples
${brief.examples || "(optional)"}

## Acceptance Criteria
- Implements all listed core features in a working demo.
- Audience and scene are reflected in copy and UX, not mixed together.
- Style matches the stated references; avoid generic purple-gradient AI look.
- Output is production-ready enough to run locally with clear README steps.

---
Structured brief source:

${briefToSummary(brief)}
`;
}
