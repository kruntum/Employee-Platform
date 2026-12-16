export type InAppBrowserName = "LINE" | "WeChat" | "Facebook";

export interface InAppBrowserInfo {
  isInApp: boolean;
  appName: InAppBrowserName | null;
  isIOS: boolean;
  isAndroid: boolean;
}

/**
 * Detects restricted in-app browsers (LINE, WeChat, Facebook/Messenger)
 * where camera, GPS, persistent cookies, or PWA installation may be blocked.
 */
export function detectInAppBrowser(userAgent?: string): InAppBrowserInfo {
  const ua =
    userAgent ??
    (typeof globalThis !== "undefined" &&
    "navigator" in globalThis &&
    typeof (globalThis as { navigator?: { userAgent?: string } }).navigator
      ?.userAgent === "string"
      ? (globalThis as { navigator: { userAgent: string } }).navigator.userAgent
      : "");
  const isIOS = /iPhone|iPad|iPod/i.test(ua);
  const isAndroid = /Android/i.test(ua);

  if (/MicroMessenger/i.test(ua)) {
    return { isInApp: true, appName: "WeChat", isIOS, isAndroid };
  }
  if (/Line\//i.test(ua)) {
    return { isInApp: true, appName: "LINE", isIOS, isAndroid };
  }
  if (/FBAN|FBAV|FB_IAB|Messenger/i.test(ua)) {
    return { isInApp: true, appName: "Facebook", isIOS, isAndroid };
  }

  return { isInApp: false, appName: null, isIOS, isAndroid };
}
