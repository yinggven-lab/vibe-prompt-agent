import { ensureLogin } from "../../utils/auth";
import { getSettings, putSettings } from "../../services/api";
import type { AgentMode } from "../../utils/types";

const TAB_LABEL: Record<AgentMode, string> = {
  product: "产品 Prompt",
  ui: "UI 组件",
};

Page({
  data: {
    tab: "product" as AgentMode,
    tabLabel: TAB_LABEL.product,
    productPrompt: "",
    uiPrompt: "",
    draft: "",
    loading: true,
    saving: false,
    saved: false,
    error: "",
  },

  async onLoad(query: Record<string, string | undefined>) {
    const tab = (query.mode === "ui" ? "ui" : "product") as AgentMode;
    this.setData({
      tab,
      tabLabel: TAB_LABEL[tab],
    });
    await this.load();
  },

  async load() {
    this.setData({ loading: true, error: "" });
    try {
      await ensureLogin();
      const settings = await getSettings();
      const productPrompt = settings.systemPrompts.product || "";
      const uiPrompt = settings.systemPrompts.ui || "";
      const tab = this.data.tab;
      this.setData({
        productPrompt,
        uiPrompt,
        draft: tab === "ui" ? uiPrompt : productPrompt,
        loading: false,
      });
    } catch (e: any) {
      this.setData({
        loading: false,
        error: e?.message || "加载失败",
      });
    }
  },

  persistDraftToLocal(): { productPrompt: string; uiPrompt: string } {
    const { tab, draft, productPrompt, uiPrompt } = this.data;
    if (tab === "product") {
      return { productPrompt: draft, uiPrompt };
    }
    return { productPrompt, uiPrompt: draft };
  },

  onSwitchTab(e: any) {
    const tab = e.currentTarget.dataset.tab as AgentMode;
    if (!tab || tab === this.data.tab) return;
    const local = this.persistDraftToLocal();
    this.setData({
      tab,
      tabLabel: TAB_LABEL[tab],
      productPrompt: local.productPrompt,
      uiPrompt: local.uiPrompt,
      draft: tab === "ui" ? local.uiPrompt : local.productPrompt,
      saved: false,
    });
  },

  onInput(e: any) {
    this.setData({ draft: e.detail.value, saved: false });
  },

  async onSave() {
    if (this.data.saving) return;
    this.setData({ saving: true });
    try {
      const local = this.persistDraftToLocal();
      const saved = await putSettings({
        product: local.productPrompt,
        ui: local.uiPrompt,
      });
      const tab = this.data.tab;
      this.setData({
        productPrompt: saved.systemPrompts.product,
        uiPrompt: saved.systemPrompts.ui,
        draft:
          tab === "ui"
            ? saved.systemPrompts.ui
            : saved.systemPrompts.product,
        saved: true,
        saving: false,
      });
      wx.showToast({ title: "已保存", icon: "success" });
    } catch (e: any) {
      this.setData({ saving: false });
      wx.showToast({ title: e?.message || "保存失败", icon: "none" });
    }
  },

  onBack() {
    wx.navigateBack({ delta: 1 });
  },
});
