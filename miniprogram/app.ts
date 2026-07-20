import { ensureLogin } from "./utils/auth";

App<IAppOption>({
  globalData: {
    mode: "product",
  },
  async onLaunch() {
    try {
      await ensureLogin();
    } catch (e) {
      console.error("login failed", e);
    }
  },
  ensureLogin,
});
