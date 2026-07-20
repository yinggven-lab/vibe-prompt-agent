import { ensureLogin } from "../../utils/auth";
import {
  generatePrompt,
  getConversation,
  sendMessage,
} from "../../services/api";
import { buildBriefFields } from "../../utils/brief";
import type { AgentMode, ChatMessage, Conversation } from "../../utils/types";

Page({
  data: {
    id: "",
    mode: "product" as AgentMode,
    loading: true,
    error: "",
    title: "",
    status: "collecting",
    messages: [] as ChatMessage[],
    generatedPrompt: "",
    input: "",
    sending: false,
    generating: false,
    canSend: false,
    canGenerate: false,
    scrollInto: "",
    fields: [] as any[],
    filledRequired: 0,
    requiredTotal: 7,
    briefTitle: "结构化需求",
    emptyTitle: "想做点什么？",
    emptyBody: "",
    placeholder: "",
  },

  async onLoad(query: Record<string, string | undefined>) {
    const id = query.id || "";
    const mode = (query.mode === "ui" ? "ui" : "product") as AgentMode;
    this.setData({
      id,
      mode,
      briefTitle: mode === "ui" ? "组件规格" : "结构化需求",
      emptyTitle: mode === "ui" ? "要设计什么组件？" : "想做点什么？",
      emptyBody:
        mode === "ui"
          ? "描述组件名称、视觉感觉和关键状态。齐全后生成可复制的 UI 组件 prompt。"
          : "用几句话描述产品或功能。齐全后生成可复制的 vibecoding prompt。",
      placeholder:
        mode === "ui"
          ? "例如：一个极简主按钮，参考 Notion…"
          : "描述目标、功能、风格参考…",
    });
    wx.setNavigationBarTitle({
      title: mode === "ui" ? "UI 组件" : "产品 Prompt",
    });
    await this.loadConversation();
  },

  applyConversation(c: Conversation) {
    const built = buildBriefFields(c.mode, c.brief, c.uiBrief);
    const canGenerate = c.status === "ready" && !c.generatedPrompt;
    this.setData({
      title: c.title,
      status: c.status,
      messages: c.messages || [],
      generatedPrompt: c.generatedPrompt || "",
      fields: built.fields,
      filledRequired: built.filledRequired,
      requiredTotal: built.requiredTotal,
      canGenerate,
      mode: c.mode,
      loading: false,
      error: "",
    });
    wx.setNavigationBarTitle({ title: c.title || "对话" });
    this.scrollToBottom();
  },

  scrollToBottom() {
    const last = this.data.messages[this.data.messages.length - 1];
    const target = this.data.generatedPrompt
      ? "msg-result"
      : last?.id
        ? `msg-${last.id}`
        : "msg-bottom";
    this.setData({ scrollInto: target });
  },

  async loadConversation() {
    if (!this.data.id) {
      this.setData({ loading: false, error: "缺少会话 id" });
      return;
    }
    this.setData({ loading: true, error: "" });
    try {
      await ensureLogin();
      const { conversation } = await getConversation(this.data.id);
      this.applyConversation(conversation);
    } catch (e: any) {
      this.setData({
        loading: false,
        error: e?.message || "加载失败",
      });
    }
  },

  onInput(e: any) {
    const input = e.detail.value as string;
    this.setData({
      input,
      canSend: !!input.trim() && !this.data.sending,
    });
  },

  async onSend() {
    const text = this.data.input.trim();
    if (!text || this.data.sending) return;
    this.setData({ sending: true, canSend: false, input: "" });
    try {
      const res = await sendMessage(this.data.id, text);
      this.applyConversation(res.conversation);
    } catch (e: any) {
      wx.showToast({ title: e?.message || "发送失败", icon: "none" });
      this.setData({ input: text });
    } finally {
      this.setData({
        sending: false,
        canSend: !!this.data.input.trim(),
      });
    }
  },

  async onGenerate() {
    if (this.data.generating || !this.data.canGenerate) return;
    this.setData({ generating: true });
    try {
      const res = await generatePrompt(this.data.id);
      this.applyConversation(res.conversation);
      wx.showToast({ title: "已生成", icon: "success" });
    } catch (e: any) {
      wx.showToast({ title: e?.message || "生成失败", icon: "none" });
    } finally {
      this.setData({ generating: false });
    }
  },

  onCopy() {
    const data = this.data.generatedPrompt;
    if (!data) return;
    wx.setClipboardData({
      data,
      success: () => {
        wx.showToast({ title: "已复制", icon: "success" });
      },
    });
  },
});
