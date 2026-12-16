const DESKTOP_PREF_KEY = "ep_prefer_desktop";

/**
 * Detects phones, tablets, and installed standalone PWAs.
 */
export function isMobileOrTabletDevice(): boolean {
  if (typeof window === "undefined") return false;

  const isStandalone =
    window.matchMedia("(display-mode: standalone)").matches ||
    ("standalone" in window.navigator &&
      Boolean((window.navigator as { standalone?: boolean }).standalone));

  if (isStandalone) return true;

  const isSmallOrTabletWidth = window.innerWidth < 1024;
  const ua = navigator.userAgent ?? "";
  const isTouchMobileUa = /Android|iPhone|iPad|iPod|Mobile|Tablet/i.test(ua);

  return isSmallOrTabletWidth || isTouchMobileUa;
}

export function prefersDesktopView(): boolean {
  try {
    return sessionStorage.getItem(DESKTOP_PREF_KEY) === "1";
  } catch {
    return false;
  }
}

export function setPreferDesktopView(preferDesktop: boolean): void {
  try {
    if (preferDesktop) {
      sessionStorage.setItem(DESKTOP_PREF_KEY, "1");
    } else {
      sessionStorage.removeItem(DESKTOP_PREF_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

export function getDefaultHomePath(): string {
  return isMobileOrTabletDevice() && !prefersDesktopView()
    ? "/m/attendance"
    : "/";
}

export {
  detectInAppBrowser,
  type InAppBrowserInfo,
  type InAppBrowserName,
} from "@employee-platform/shared";
