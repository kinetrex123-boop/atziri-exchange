// Atziri Exchange: limits of the web tabs of the Shift + Space page (PoEDB,
// Craft of Exile, poe2.re, poe.ninja, trade site, address bar).
//  - no permission is granted to the pages: no microphone, camera, screen,
//    location, notifications, clipboard reading... (audit H3). Without this,
//    Electron grants every request without asking.
//  - the pages cannot open or navigate to the addresses of this PC (the local
//    page of the app, other local servers) (audit H7).
import { app, session } from "electron";
import fs from "fs";
import path from "path";
import { freeFilterName } from "./atziri-filter-name";
import { BROWSER_PARTITION } from "./adblock";

// harmless, and used by the sites: "copy" buttons (regex of poe2.re, trade
// whispers) and videos in full screen
const ALLOWED_PERMISSIONS = new Set([
  "clipboard-sanitized-write",
  "fullscreen",
]);

export function lockDownBrowserSession() {
  const ses = session.fromPartition(BROWSER_PARTITION);
  ses.setPermissionRequestHandler((_wc, permission, callback) => {
    callback(ALLOWED_PERMISSIONS.has(permission));
  });
  ses.setPermissionCheckHandler((_wc, permission) =>
    ALLOWED_PERMISSIONS.has(permission),
  );
  // USB, HID, serial and Bluetooth devices: never
  ses.setDevicePermissionHandler(() => false);
}

/** http(s) page on the internet: never this PC nor the local network */
export function isPublicWebUrl(url: string): boolean {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return false;
  }
  if (u.protocol !== "http:" && u.protocol !== "https:") return false;
  const host = u.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (host === "localhost" || host.endsWith(".localhost")) return false;
  if (host === "::1" || host === "0.0.0.0" || host === "::") return false;
  if (/^127\./.test(host)) return false;
  // private networks (router pages, other PCs of the house)
  if (/^10\./.test(host) || /^192\.168\./.test(host)) return false;
  if (/^172\.(1[6-9]|2\d|3[01])\./.test(host)) return false;
  if (/^169\.254\./.test(host)) return false;
  if (/^f[cd][0-9a-f]{2}:/.test(host) || /^fe80:/.test(host)) return false;
  return true;
}

// zoom of the web pages: Ctrl + wheel, Ctrl + = / Ctrl + - and Ctrl + 0 to go
// back to 100 %. Electron keeps it per site until the app is closed.
const ZOOM_STEP = 0.5;
const ZOOM_MIN = -3; // about 58 %
const ZOOM_MAX = 4; // about 207 %

export function enableWebZoom(wc: Electron.WebContents) {
  const zoomBy = (step: number) => {
    const next = Math.min(
      ZOOM_MAX,
      Math.max(ZOOM_MIN, wc.getZoomLevel() + step),
    );
    wc.setZoomLevel(next);
  };
  // Ctrl + wheel (and pinch on a touchpad)
  wc.on("zoom-changed", (_e, direction) => {
    zoomBy(direction === "in" ? ZOOM_STEP : -ZOOM_STEP);
  });
  wc.on("before-input-event", (e, input) => {
    if (input.type !== "keyDown" || !input.control || input.alt) return;
    // by character (French AZERTY keyboard) or by key position (numpad)
    const { key, code } = input;
    if (key === "+" || key === "=" || code === "NumpadAdd") {
      e.preventDefault();
      zoomBy(ZOOM_STEP);
    } else if (key === "-" || code === "NumpadSubtract") {
      e.preventDefault();
      zoomBy(-ZOOM_STEP);
    } else if (code === "Digit0" || code === "Numpad0") {
      e.preventDefault();
      wc.setZoomLevel(0);
    }
  });
}

// ---- Filtre tab: poe2filter.com and FilterBlade ----

/** the two loot filter sites of the Filtre tab */
export function isFilterSite(url: string): boolean {
  try {
    const h = new URL(url).hostname.toLowerCase();
    return ["poe2filter.com", "filterblade.xyz"].some((d) => h === d || h.endsWith(`.${d}`));
  } catch {
    return false;
  }
}

/** sign-in pages of pathofexile.com (filter sync of the two sites) */
export function isPoeSignIn(url: string): boolean {
  try {
    const u = new URL(url);
    return (
      u.protocol === "https:" &&
      /(^|\.)pathofexile\.com$/i.test(u.hostname) &&
      /^\/(oauth|login|my-account)/i.test(u.pathname)
    );
  } catch {
    return false;
  }
}

/**
 * A .filter downloaded from the two filter sites goes straight to the game
 * folder (Documents\My Games\Path of Exile 2), without a Windows dialog (it
 * would take the focus from the overlay) and never over an existing file.
 * Other downloads keep Electron's default behaviour.
 */
export function enableFilterDownloads(onSaved?: (file: string) => void) {
  const ses = session.fromPartition(BROWSER_PARTITION);
  ses.on("will-download", (_e, item, wc) => {
    const from = item.getURL();
    const page = wc?.getURL?.() ?? "";
    const name = item.getFilename();
    if (!name.toLowerCase().endsWith(".filter")) return;
    if (!isFilterSite(page) && !isFilterSite(from)) return;
    const dir = path.join(app.getPath("documents"), "My Games", "Path of Exile 2");
    try {
      fs.mkdirSync(dir, { recursive: true });
    } catch {
      return; // default behaviour
    }
    const file = path.join(dir, freeFilterName(name, (n) => fs.existsSync(path.join(dir, n))));
    item.setSavePath(file);
    item.once("done", (_ev, state) => {
      if (state === "completed") onSaved?.(file);
    });
  });
}

/** window of a pathofexile.com sign-in pop-up: same isolated session, on top */
export function filterPopupOptions(): Electron.BrowserWindowConstructorOptions {
  return {
    width: 560,
    height: 760,
    alwaysOnTop: true,
    autoHideMenuBar: true,
    title: "pathofexile.com",
    webPreferences: {
      partition: BROWSER_PARTITION,
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
    },
  };
}

/** the sign-in pop-up stays on public web pages and opens nothing else */
export function guardPopup(popup: Electron.BrowserWindow) {
  const wc = popup.webContents;
  popup.setAlwaysOnTop(true, "screen-saver");
  wc.setWindowOpenHandler(() => ({ action: "deny" }));
  wc.on("will-navigate", (e, url) => {
    if (!isPublicWebUrl(url)) e.preventDefault();
  });
  wc.on("will-redirect", (e, url) => {
    if (!isPublicWebUrl(url)) e.preventDefault();
  });
}
