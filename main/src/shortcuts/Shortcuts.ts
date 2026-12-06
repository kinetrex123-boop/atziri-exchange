import { screen, globalShortcut } from "electron";
import { uIOhook, UiohookKey, UiohookWheelEvent } from "uiohook-napi";
import {
  isModKey,
  isMouseHotkey,
  isMouseKey,
  hotkeyToString,
  KeyToElectron,
  mergeTwoHotkeys,
  uiohookButtonToMouseKey,
} from "../../../ipc/KeyToCode";
import { typeInChat, stashSearch } from "./text-box";
import { WidgetAreaTracker } from "../windowing/WidgetAreaTracker";
import { HostClipboard } from "./HostClipboard";
import { OcrWorker } from "../vision/link-main";
import { isCraftArmed } from "../atziri-craft";
import { AtziriOcr } from "../atziri-ocr";
import { revealDetachedHub } from "../atziri-detached";
import type { ShortcutAction } from "../../../ipc/types";
import type { Logger } from "../RemoteLogger";
import type { OverlayWindow } from "../windowing/OverlayWindow";
import type { GameWindow } from "../windowing/GameWindow";
import type { GameConfig } from "../host-files/GameConfig";
import type { ServerEvents } from "../server";

type UiohookKeyT = keyof typeof UiohookKey;
const UiohookToName = Object.fromEntries(
  Object.entries(UiohookKey).map(([k, v]) => [v, k]),
);

export class Shortcuts {
  private actions: ShortcutAction[] = [];
  // Atziri Exchange: true while the hotkeys are active (game focused);
  // mouse-button hotkeys are checked by uiohook only then
  private registered = false;
  private stashScroll = false;
  private logKeys = false;
  private areaTracker: WidgetAreaTracker;
  private clipboard: HostClipboard;
  private atziriOcr = new AtziriOcr();
  private language = "en";

  static async create(
    logger: Logger,
    overlay: OverlayWindow,
    poeWindow: GameWindow,
    gameConfig: GameConfig,
    server: ServerEvents,
  ) {
    const ocrWorker = await OcrWorker.create();
    const shortcuts = new Shortcuts(
      logger,
      overlay,
      poeWindow,
      gameConfig,
      server,
      ocrWorker,
    );
    return shortcuts;
  }

  private constructor(
    private logger: Logger,
    private overlay: OverlayWindow,
    private poeWindow: GameWindow,
    private gameConfig: GameConfig,
    private server: ServerEvents,
    private ocrWorker: OcrWorker,
  ) {
    this.areaTracker = new WidgetAreaTracker(server, overlay);
    this.clipboard = new HostClipboard(logger);

    this.poeWindow.on("active-change", (isActive) => {
      process.nextTick(() => {
        if (isActive === this.poeWindow.isActive) {
          if (isActive) {
            this.register();
          } else {
            this.unregister();
          }
        }
      });
    });

    this.server.onEventAnyClient("CLIENT->MAIN::user-action", (e) => {
      if (e.action === "stash-search") {
        stashSearch(e.text, this.clipboard, this.overlay);
      }
    });

    uIOhook.on("keydown", (e) => {
      if (!this.logKeys) return;
      const pressed = eventToString(e);
      this.logger.write(`debug [Shortcuts] Keydown ${pressed}`);
    });
    uIOhook.on("keyup", (e) => {
      if (!this.logKeys) return;
      this.logger.write(
        `debug [Shortcuts] Keyup ${
          UiohookToName[e.keycode] || "not_supported_key"
        }`,
      );
    });

    // Atziri Exchange: "Suivi craft" tab, Shift + left click in the game
    // counts one use of the armed currency
    uIOhook.on("mousedown", (e) => {
      // Atziri Exchange: middle / side mouse buttons used as hotkeys
      const mouseKey = uiohookButtonToMouseKey(e.button);
      if (mouseKey) {
        const pressed = hotkeyToString([mouseKey], e.ctrlKey, e.shiftKey, e.altKey);
        if (this.logKeys) {
          this.logger.write(`debug [Shortcuts] Mousedown ${pressed}`);
        }
        if (this.registered) {
          const entry = this.actions.find(
            (a) =>
              a.action.type !== "test-only" &&
              normalizeHotkey(a.shortcut) === pressed,
          );
          if (entry) {
            this.runAction(entry);
            return;
          }
        }
      }
      // Rune Rewards: a click in the game removes the prices
      if (this.runePricesShown) {
        this.runePricesShown = false;
        this.server.sendEventTo("broadcast", {
          name: "MAIN->CLIENT::widget-action",
          payload: { target: "atziri-rune-hide" },
        });
      }
      if (e.button !== 1 || !e.shiftKey || !isCraftArmed() || !this.poeWindow.isActive) return;
      this.server.sendEventTo("broadcast", {
        name: "MAIN->CLIENT::widget-action",
        payload: { target: "atziri-craft-click" },
      });
    });

    uIOhook.on("wheel", (e) => {
      if (!e.ctrlKey || !this.poeWindow.isActive || !this.stashScroll) return;

      if (!isStashArea(e, this.poeWindow)) {
        if (e.rotation > 0) {
          uIOhook.keyTap(UiohookKey.ArrowRight);
        } else if (e.rotation < 0) {
          uIOhook.keyTap(UiohookKey.ArrowLeft);
        }
      }
    });
  }

  updateDelay(delay: number) {
    this.clipboard.updateDelay(delay);
  }

  updateActions(
    actions: ShortcutAction[],
    stashScroll: boolean,
    logKeys: boolean,
    restoreClipboard: boolean,
    language: string,
  ) {
    this.stashScroll = stashScroll;
    this.logKeys = logKeys;
    this.clipboard.updateOptions(restoreClipboard);
    this.ocrWorker.updateOptions(language);
    this.language = language;

    const copyItemShortcut = mergeTwoHotkeys(
      "Ctrl + C",
      this.gameConfig.showModsKey,
    );
    if (copyItemShortcut !== "Ctrl + C") {
      actions.push({
        shortcut: copyItemShortcut,
        action: { type: "test-only" },
      });
    }

    const allShortcuts = new Set([
      "Ctrl + C",
      "Ctrl + V",
      "Ctrl + A",
      "Ctrl + F",
      "Ctrl + Enter",
      "Home",
      "Delete",
      "Enter",
      "ArrowUp",
      "ArrowRight",
      "ArrowLeft",
      copyItemShortcut,
    ]);

    for (const action of actions) {
      if (
        allShortcuts.has(action.shortcut) &&
        action.action.type !== "test-only"
      ) {
        this.logger.write(
          `error [Shortcuts] Hotkey "${action.shortcut}" reserved by the game will not be registered.`,
        );
      }
    }
    actions = actions.filter((action) => !allShortcuts.has(action.shortcut));

    const duplicates = new Set<string>();
    for (const action of actions) {
      if (allShortcuts.has(action.shortcut)) {
        this.logger.write(
          `error [Shortcuts] It is not possible to use the same hotkey "${action.shortcut}" for multiple actions.`,
        );
        duplicates.add(action.shortcut);
      } else {
        allShortcuts.add(action.shortcut);
      }
    }
    this.actions = actions.filter(
      (action) =>
        !duplicates.has(action.shortcut) ||
        action.action.type === "toggle-overlay",
    );
  }

  private register() {
    this.registered = true;
    for (const entry of this.actions) {
      // Atziri Exchange: mouse buttons are not keyboard shortcuts, the
      // uiohook "mousedown" listener runs them
      if (isMouseHotkey(entry.shortcut)) continue;

      const isOk = globalShortcut.register(
        shortcutToElectron(entry.shortcut),
        () => this.runAction(entry),
      );

      if (!isOk) {
        this.logger.write(
          `error [Shortcuts] Failed to register a shortcut "${entry.shortcut}". It is already registered by another application.`,
        );
      }

      if (entry.action.type === "test-only") {
        globalShortcut.unregister(shortcutToElectron(entry.shortcut));
      }
    }
  }

  private runAction(entry: ShortcutAction) {
      if (this.logKeys) {
        this.logger.write(
          `debug [Shortcuts] Action type: ${entry.action.type}`,
        );
      }

      if (entry.keepModKeys) {
        const nonModKey = entry.shortcut
          .split(" + ")
          .filter((key) => !isModKey(key))[0];
        if (!isMouseKey(nonModKey)) {
          uIOhook.keyToggle(UiohookKey[nonModKey as UiohookKeyT], "up");
        }
      } else {
        entry.shortcut
          .split(" + ")
          .reverse()
          .filter((key) => !isMouseKey(key))
          .forEach((key) => {
            uIOhook.keyToggle(UiohookKey[key as UiohookKeyT], "up");
          });
      }

      if (entry.action.type === "toggle-overlay") {
        this.areaTracker.removeListeners();
        this.overlay.toggleActiveState();
      } else if (entry.action.type === "paste-in-chat") {
        typeInChat(entry.action.text, entry.action.send, this.clipboard);
      } else if (entry.action.type === "trigger-event") {
        this.server.sendEventTo("broadcast", {
          name: "MAIN->CLIENT::widget-action",
          payload: { target: entry.action.target },
        });
      } else if (entry.action.type === "stash-search") {
        stashSearch(entry.action.text, this.clipboard, this.overlay);
      } else if (entry.action.type === "copy-item") {
        const { action } = entry;

        const pressPosition = screen.getCursorScreenPoint();

        this.clipboard
          .readItemText()
          .then((clipboard) => {
            this.areaTracker.removeListeners();
            // Atziri Exchange: Shift + Space page detached, PoEDB opens
            // in that window; opening the overlay would attach it again
            if (action.target === "open-poedb" && revealDetachedHub()) {
              this.server.sendEventTo("hub", {
                name: "MAIN->CLIENT::item-text",
                payload: {
                  target: action.target,
                  clipboard,
                  position: pressPosition,
                  focusOverlay: false,
                },
              });
              return;
            }
            this.server.sendEventTo("last-active", {
              name: "MAIN->CLIENT::item-text",
              payload: {
                target: action.target,
                clipboard,
                position: pressPosition,
                focusOverlay: Boolean(action.focusOverlay),
              },
            });
            // Atziri Exchange: PoEDB opens inside the Shift + Space page,
            // so the overlay always takes focus for it
            if (
              action.focusOverlay &&
              (this.overlay.wasUsedRecently ||
                action.target === "open-poedb" ||
                action.target === "atziri-pob-compare")
            ) {
              this.overlay.assertOverlayActive();
            }
          })
          .catch(() => {});

        pressKeysToCopyItemText(
          entry.keepModKeys
            ? entry.shortcut.split(" + ").filter((key) => isModKey(key))
            : undefined,
          this.gameConfig.showModsKey,
        );
      } else if (
        entry.action.type === "ocr-text" &&
        (entry.action.target === "atziri-rune-rewards" ||
          entry.action.target === "atziri-well-reveal")
      ) {
        // Atziri Exchange: read the screen (rune rewards, Well of Souls
        // choices), the overlay adds prices / tiers next to the lines
        if (process.platform !== "win32") return;
        this.scanRuneRewards(entry.action.target);
      } else if (
        entry.action.type === "ocr-text" &&
        entry.action.target === "heist-gems"
      ) {
        if (process.platform !== "win32") return;

        const { action } = entry;
        const pressTime = Date.now();
        const imageData = this.poeWindow.screenshot();
        this.ocrWorker
          .findHeistGems({
            width: this.poeWindow.bounds.width,
            height: this.poeWindow.bounds.height,
            data: imageData,
          })
          .then((result) => {
            this.server.sendEventTo("last-active", {
              name: "MAIN->CLIENT::ocr-text",
              payload: {
                target: action.target,
                pressTime,
                ocrTime: result.elapsed,
                paragraphs: result.recognized.map((p) => p.text),
              },
            });
          })
          .catch(() => {});
      }
  }

  private unregister() {
    this.registered = false;
    globalShortcut.unregisterAll();
  }

  private scanBusy = false;
  private runePricesShown = false;
  private scanRuneRewards(target: string) {
    if (this.scanBusy) return;
    const bounds = this.poeWindow.bounds;
    if (!bounds?.width || !bounds?.height) return;
    this.scanBusy = true;
    const send = (payload: {
      status: "scanning" | "done" | "error";
      error?: string;
      lines: Array<{ t: string; x: number; y: number; w: number; h: number }>;
    }) =>
      this.server.sendEventTo("broadcast", {
        name: "MAIN->CLIENT::atziri-ocr",
        payload: {
          target,
          width: bounds.width,
          height: bounds.height,
          ...payload,
        },
      });
    // badges of a previous scan must not be in the screenshot: hide them and
    // let the overlay redraw before taking it
    const hadBadges = this.runePricesShown;
    if (hadBadges) {
      this.runePricesShown = false;
      this.server.sendEventTo("broadcast", {
        name: "MAIN->CLIENT::widget-action",
        payload: { target: "atziri-rune-hide" },
      });
    }
    new Promise<Buffer>((resolve, reject) => {
      setTimeout(
        () => {
          try {
            resolve(this.poeWindow.screenshot());
          } catch (e) {
            reject(e);
          }
        },
        hadBadges ? 180 : 0,
      );
    })
      .then((image) => {
        send({ status: "scanning", lines: [] });
        return this.atziriOcr.recognize(image, bounds.width, bounds.height, this.language);
      })
      .then((lines) => {
        send({ status: "done", lines });
        this.runePricesShown = true;
      })
      .catch((e: Error) => {
        this.logger.write(`error [Screen reading] ${e.message}`);
        send({ status: "error", error: e.message, lines: [] });
      })
      .finally(() => {
        this.scanBusy = false;
      });
  }
}

function pressKeysToCopyItemText(
  pressedModKeys: string[] = [],
  showModsKey: string,
) {
  let keys = mergeTwoHotkeys("Ctrl + C", showModsKey).split(" + ");
  keys = keys.filter((key) => key !== "C");
  if (process.platform !== "darwin") {
    // On non-Mac platforms, don't toggle keys that are already being pressed.
    //
    // For unknown reasons, we need to toggle pressed keys on Mac for advanced
    // mod descriptions to be copied. You can test this by setting the shortcut
    // to "Alt + any letter". They'll work with this line, but not if it's
    // commented out.
    keys = keys.filter((key) => !pressedModKeys.includes(key));
  }

  for (const key of keys) {
    uIOhook.keyToggle(UiohookKey[key as UiohookKeyT], "down");
  }

  // finally press `C` to copy text
  uIOhook.keyTap(UiohookKey.C);

  // Timeout to enforce release of keys
  // Game was dropping the release inputs for some reason
  setTimeout(() => {
    keys.reverse();
    for (const key of keys) {
      uIOhook.keyToggle(UiohookKey[key as UiohookKeyT], "up");
    }
  }, 10);
}

function isStashArea(mouse: UiohookWheelEvent, poeWindow: GameWindow): boolean {
  if (
    !poeWindow.bounds ||
    mouse.x > poeWindow.bounds.x + poeWindow.uiSidebarWidth
  )
    return false;

  return (
    mouse.y > poeWindow.bounds.y + (poeWindow.bounds.height * 154) / 1600 &&
    mouse.y < poeWindow.bounds.y + (poeWindow.bounds.height * 1192) / 1600
  );
}

function eventToString(e: {
  keycode: number;
  ctrlKey: boolean;
  altKey: boolean;
  shiftKey: boolean;
}) {
  const { ctrlKey, shiftKey, altKey } = e;

  let code = UiohookToName[e.keycode];
  if (!code) return "not_supported_key";

  if (code === "Shift" || code === "Alt" || code === "Ctrl") return code;

  if (ctrlKey && shiftKey && altKey) code = `Ctrl + Shift + Alt + ${code}`;
  else if (shiftKey && altKey) code = `Shift + Alt + ${code}`;
  else if (ctrlKey && shiftKey) code = `Ctrl + Shift + ${code}`;
  else if (ctrlKey && altKey) code = `Ctrl + Alt + ${code}`;
  else if (altKey) code = `Alt + ${code}`;
  else if (ctrlKey) code = `Ctrl + ${code}`;
  else if (shiftKey) code = `Shift + ${code}`;

  return code;
}

// "Shift + Ctrl + Mouse4" and "Ctrl + Shift + Mouse4" are the same hotkey
function normalizeHotkey(shortcut: string) {
  return hotkeyToString(shortcut.split(" + "));
}

function shortcutToElectron(shortcut: string) {
  return shortcut
    .split(" + ")
    .map((k) => KeyToElectron[k as keyof typeof KeyToElectron])
    .join("+");
}
