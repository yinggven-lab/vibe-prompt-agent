import type { BriefFieldView } from "../../utils/brief";

Component({
  properties: {
    title: { type: String, value: "结构化需求" },
    fields: { type: Array, value: [] as BriefFieldView[] },
    filledRequired: { type: Number, value: 0 },
    requiredTotal: { type: Number, value: 1 },
  },

  data: {
    listOpen: false,
    openKey: "",
    progressPercent: 0,
  },

  observers: {
    "filledRequired, requiredTotal"(filled: number, total: number) {
      const t = total > 0 ? total : 1;
      this.setData({
        progressPercent: Math.round((filled / t) * 100),
      });
    },
  },

  methods: {
    onToggleList() {
      const next = !this.data.listOpen;
      this.setData({
        listOpen: next,
        openKey: next ? this.data.openKey : "",
      });
    },
    onToggleField(e: any) {
      const key = e.currentTarget.dataset.key as string;
      this.setData({
        openKey: this.data.openKey === key ? "" : key,
      });
    },
  },
});
