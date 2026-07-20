export interface WeChatSession {
  openid: string;
  sessionKey?: string;
  unionid?: string;
  mock: boolean;
}

/**
 * Exchange wx.login code for openid.
 * - If WECHAT_APPID + WECHAT_SECRET are set: call WeChat jscode2session
 * - Else: development mock (code "dev" or any non-empty code → stable openid)
 */
export async function exchangeCodeForSession(code: string): Promise<WeChatSession> {
  const trimmed = code.trim();
  if (!trimmed) {
    throw new Error("code 不能为空");
  }

  const appId = process.env.WECHAT_APPID?.trim();
  const secret = process.env.WECHAT_SECRET?.trim();

  if (!appId || !secret) {
    const openid =
      trimmed === "dev" ? "mock-openid-dev" : `mock-openid-${hashCode(trimmed)}`;
    return { openid, mock: true };
  }

  const url = new URL("https://api.weixin.qq.com/sns/jscode2session");
  url.searchParams.set("appid", appId);
  url.searchParams.set("secret", secret);
  url.searchParams.set("js_code", trimmed);
  url.searchParams.set("grant_type", "authorization_code");

  const res = await fetch(url.toString());
  const data = (await res.json()) as {
    openid?: string;
    session_key?: string;
    unionid?: string;
    errcode?: number;
    errmsg?: string;
  };

  if (!data.openid) {
    throw new Error(
      data.errmsg || `微信登录失败${data.errcode ? ` (${data.errcode})` : ""}`
    );
  }

  return {
    openid: data.openid,
    sessionKey: data.session_key,
    unionid: data.unionid,
    mock: false,
  };
}

function hashCode(input: string): string {
  let h = 0;
  for (let i = 0; i < input.length; i++) {
    h = (h << 5) - h + input.charCodeAt(i);
    h |= 0;
  }
  return Math.abs(h).toString(36);
}
