import { describe, expect, it } from "bun:test";
import { detectInAppBrowser } from "./in-app-browser";

describe("detectInAppBrowser", () => {
  it("detects WeChat on iOS and Android", () => {
    const iosWeChat =
      "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 MicroMessenger/8.0.45";
    expect(detectInAppBrowser(iosWeChat)).toEqual({
      isInApp: true,
      appName: "WeChat",
      isIOS: true,
      isAndroid: false,
    });

    const androidWeChat =
      "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/116.0.0.0 Mobile Safari/537.36 MicroMessenger/8.0.47";
    expect(detectInAppBrowser(androidWeChat)).toEqual({
      isInApp: true,
      appName: "WeChat",
      isIOS: false,
      isAndroid: true,
    });
  });

  it("detects LINE in-app browser", () => {
    const lineUa =
      "Mozilla/5.0 (iPhone; CPU iPhone OS 17_2 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari Line/14.2.0";
    expect(detectInAppBrowser(lineUa)).toEqual({
      isInApp: true,
      appName: "LINE",
      isIOS: true,
      isAndroid: false,
    });
  });

  it("detects Facebook / Messenger in-app browser", () => {
    const fbUa =
      "Mozilla/5.0 (Linux; Android 13; SM-S918B) AppleWebKit/537.36 Mobile Safari/537.36 [FBAN/FBIOS;FBAV/440.0.0]";
    expect(detectInAppBrowser(fbUa)).toEqual({
      isInApp: true,
      appName: "Facebook",
      isIOS: false,
      isAndroid: true,
    });
  });

  it("returns isInApp=false for standard Chrome and Safari", () => {
    const chromeAndroid =
      "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Mobile Safari/537.36";
    expect(detectInAppBrowser(chromeAndroid).isInApp).toBe(false);

    const safariIos =
      "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1";
    expect(detectInAppBrowser(safariIos).isInApp).toBe(false);
  });
});
