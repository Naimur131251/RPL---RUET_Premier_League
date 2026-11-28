/**
 * Device identity for the Phase 3 device-limit login.
 *
 * Every browser gets ONE stable deviceId (generated once, kept in
 * localStorage), so the Express server can recognise "the same device"
 * across logins. deviceType decides which of the user's two login
 * slots this browser occupies:
 *   - "windows_web" — the (single) web/desktop slot
 *   - "phone"       — the (single) phone slot
 * A friendly deviceName ("Windows · Chrome") is built from the
 * user-agent so the device-limit popup can say WHERE the account is
 * already logged in.
 */

export type DeviceType = "windows_web" | "phone";

export interface DeviceInfo {
  deviceId: string;
  deviceType: DeviceType;
  deviceName: string;
}

const DEVICE_ID_KEY = "rpl-device-id";

export function getDeviceId(): string {
  let id = window.localStorage.getItem(DEVICE_ID_KEY);
  if (!id) {
    id = crypto.randomUUID();
    window.localStorage.setItem(DEVICE_ID_KEY, id);
  }
  return id;
}

function parseUserAgent(ua: string): { os: string; browser: string } {
  let os = "Web";
  if (/Windows/i.test(ua)) os = "Windows";
  else if (/Android/i.test(ua)) os = "Android";
  else if (/iPhone|iPad|iPod/i.test(ua)) os = "iOS";
  else if (/Mac OS X|Macintosh/i.test(ua)) os = "macOS";
  else if (/Linux/i.test(ua)) os = "Linux";

  let browser = "Browser";
  if (/Edg\//i.test(ua)) browser = "Edge";
  else if (/OPR\/|Opera/i.test(ua)) browser = "Opera";
  else if (/Chrome\//i.test(ua)) browser = "Chrome";
  else if (/Firefox\//i.test(ua)) browser = "Firefox";
  else if (/Safari\//i.test(ua)) browser = "Safari";

  return { os, browser };
}

export function getDeviceInfo(): DeviceInfo {
  const ua = navigator.userAgent;
  const isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(ua);
  const { os, browser } = parseUserAgent(ua);
  return {
    deviceId: getDeviceId(),
    deviceType: isMobile ? "phone" : "windows_web",
    deviceName: `${os} · ${browser}`,
  };
}
