import { loginWithCode } from "../services/api";
import { clearToken, setToken } from "./request";
import { TOKEN_KEY } from "../config/env";

let loginPromise: Promise<string> | null = null;

function wxLogin(): Promise<string> {
  return new Promise((resolve, reject) => {
    wx.login({
      success: (res: any) => {
        if (res.code) resolve(res.code as string);
        else reject(new Error("wx.login 未返回 code"));
      },
      fail: (err: any) => reject(new Error(err?.errMsg || "wx.login 失败")),
    });
  });
}

export function getStoredToken(): string {
  try {
    return (wx.getStorageSync(TOKEN_KEY) as string) || "";
  } catch {
    return "";
  }
}

/** 确保已登录，返回 accessToken */
export async function ensureLogin(force = false): Promise<string> {
  if (!force) {
    const existing = getStoredToken();
    if (existing) return existing;
  }

  if (loginPromise) return loginPromise;

  loginPromise = (async () => {
    try {
      let code: string;
      try {
        code = await wxLogin();
      } catch {
        // 开发者工具 / Mock 后端：无真实 code 时用固定值
        code = "dev";
      }
      const result = await loginWithCode(code);
      setToken(result.accessToken);
      return result.accessToken;
    } catch (e) {
      clearToken();
      throw e;
    } finally {
      loginPromise = null;
    }
  })();

  return loginPromise;
}
