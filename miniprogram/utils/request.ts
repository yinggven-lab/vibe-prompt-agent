import { API_BASE_URL, TOKEN_KEY } from "../config/env";

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

type RequestOptions = {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  data?: unknown;
  auth?: boolean;
};

function getToken(): string {
  try {
    return (wx.getStorageSync(TOKEN_KEY) as string) || "";
  } catch {
    return "";
  }
}

export function clearToken() {
  try {
    wx.removeStorageSync(TOKEN_KEY);
  } catch {
    // ignore
  }
}

export function setToken(token: string) {
  wx.setStorageSync(TOKEN_KEY, token);
}

export function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = "GET", data, auth = true } = options;

  return new Promise((resolve, reject) => {
    const header: Record<string, string> = {
      "Content-Type": "application/json",
    };
    if (auth) {
      const token = getToken();
      if (token) header.Authorization = `Bearer ${token}`;
    }

    wx.request({
      url: `${API_BASE_URL}${path}`,
      method,
      data,
      header,
      success: (res: any) => {
        const status = res.statusCode as number;
        const body = res.data;

        if (status === 401 && auth) {
          clearToken();
        }

        if (status >= 200 && status < 300) {
          resolve(body as T);
          return;
        }

        const message =
          (body && (body.message || body.error)) || `请求失败 (${status})`;
        reject(new ApiError(status, String(message)));
      },
      fail: (err: any) => {
        reject(new Error(err?.errMsg || "网络错误"));
      },
    });
  });
}
