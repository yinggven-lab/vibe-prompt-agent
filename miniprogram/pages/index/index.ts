import { ensureLogin } from "../../utils/auth";
import {
  createConversation,
  deleteConversation,
  listConversations,
} from "../../services/api";
import type { AgentMode, ConversationSummary } from "../../utils/types";

const MODE_DESC: Record<AgentMode, string> = {
  product: "收集产品需求，生成 vibecoding prompt",
  ui: "讨论组件视觉与细节，生成 UI 组件 prompt",
};

const STATUS_LABEL: Record<string, string> = {
  collecting: "收集中",
  ready: "可生成",
  confirmed: "确认中",
  generated: "已生成",
};

function formatTime(ts: number): string {
  if (!ts) return "";
  const d = new Date(ts);
  const m = `${d.getMonth() + 1}`.padStart(2, "0");
  const day = `${d.getDate()}`.padStart(2, "0");
  const h = `${d.getHours()}`.padStart(2, "0");
  const min = `${d.getMinutes()}`.padStart(2, "0");
  return `${m}-${day} ${h}:${min}`;
}

Page({
  data: {
    mode: "product" as AgentMode,
    modeDesc: MODE_DESC.product,
    items: [] as Array<
      ConversationSummary & { statusLabel: string; timeLabel: string }
    >,
    loading: true,
    creating: false,
    error: "",
  },

  async onShow() {
    const app = getApp<IAppOption>();
    const mode = app.globalData.mode || "product";
    this.setData({
      mode,
      modeDesc: MODE_DESC[mode],
    });
    await this.loadList();
  },

  async loadList() {
    this.setData({ loading: true, error: "" });
    try {
      await ensureLogin();
      const { items } = await listConversations(this.data.mode);
      this.setData({
        items: items.map((item) => ({
          ...item,
          statusLabel: STATUS_LABEL[item.status] || item.status,
          timeLabel: formatTime(item.updatedAt),
        })),
        loading: false,
      });
    } catch (e: any) {
      this.setData({
        loading: false,
        error: e?.message || "加载失败",
      });
    }
  },

  onSwitchMode(e: any) {
    const mode = e.currentTarget.dataset.mode as AgentMode;
    if (!mode || mode === this.data.mode) return;
    getApp<IAppOption>().globalData.mode = mode;
    this.setData({ mode, modeDesc: MODE_DESC[mode] });
    this.loadList();
  },

  async onCreate() {
    if (this.data.creating) return;
    this.setData({ creating: true });
    try {
      await ensureLogin();
      const { conversation } = await createConversation(this.data.mode);
      wx.navigateTo({
        url: `/pages/chat/chat?id=${conversation.id}&mode=${conversation.mode}`,
      });
    } catch (e: any) {
      wx.showToast({ title: e?.message || "创建失败", icon: "none" });
    } finally {
      this.setData({ creating: false });
    }
  },

  onOpen(e: any) {
    const id = e.currentTarget.dataset.id as string;
    wx.navigateTo({
      url: `/pages/chat/chat?id=${id}&mode=${this.data.mode}`,
    });
  },

  onDelete(e: any) {
    const id = e.currentTarget.dataset.id as string;
    wx.showModal({
      title: "删除会话",
      content: "删除后无法恢复，确定吗？",
      success: async (res: any) => {
        if (!res.confirm) return;
        try {
          await deleteConversation(id);
          await this.loadList();
        } catch (err: any) {
          wx.showToast({ title: err?.message || "删除失败", icon: "none" });
        }
      },
    });
  },

  onSettings() {
    wx.navigateTo({
      url: `/pages/settings/settings?mode=${this.data.mode}`,
    });
  },
});
