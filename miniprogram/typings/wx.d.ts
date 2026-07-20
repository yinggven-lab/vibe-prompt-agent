/** Minimal WeChat miniprogram typings for local tooling */

declare const wx: WechatMiniprogram.Wx;
declare function getApp<T extends IAppOption = IAppOption>(): T;
declare function Page<T>(options: WechatMiniprogram.Page.Options<T>): void;
declare function Component<T>(options: WechatMiniprogram.Component.Options<T>): void;
declare function App<T>(options: WechatMiniprogram.App.Options<T>): void;

interface IAppOption {
  globalData: {
    mode: "product" | "ui";
  };
  ensureLogin: () => Promise<string>;
}

declare namespace WechatMiniprogram {
  interface Wx {
    login(options?: any): void;
    request(options: any): void;
    setStorageSync(key: string, data: any): void;
    getStorageSync(key: string): any;
    removeStorageSync(key: string): void;
    showToast(options: any): void;
    showLoading(options?: any): void;
    hideLoading(): void;
    navigateTo(options: any): void;
    redirectTo(options: any): void;
    setClipboardData(options: any): void;
    showModal(options: any): void;
  }

  namespace App {
    type Options<T> = T & {
      onLaunch?: () => void;
      onShow?: () => void;
    };
  }

  namespace Page {
    type Options<T> = T & Record<string, any>;
  }

  namespace Component {
    type Options<T> = T & Record<string, any>;
  }
}
