// Atziri Exchange: bridge to Path of Building (PoE2).
//
// Runs Path of Building's own calculations (no window) with the LuaJIT
// shipped with the app, in the folder where the player installed Path of
// Building (only read). The build is the player's saved PoB build: the
// latest saved one, or the one chosen in the Stats tab. It is reloaded
// when the file changes (saved again in PoB).
//
// Routes: GET /atziri-pob/status, POST /atziri-pob/select?file=,
//         GET /atziri-pob/stats, POST /atziri-pob/compare (body: item text),
//         GET /atziri-pob/code (build code for Solved Exile)
import { app, shell } from "electron";
import { spawn, type ChildProcessWithoutNullStreams } from "child_process";
import fs from "fs";
import path from "path";
import zlib from "zlib";
import type { Server, IncomingMessage, ServerResponse } from "http";
import type { Logger } from "./RemoteLogger";

const POB_DIR = () =>
  path.join(app.getPath("appData"), "Path of Building Community (PoE2)");
const BUILDS_DIR = () =>
  path.join(app.getPath("documents"), "Path of Building (PoE2)", "Builds");
const SETTINGS_FILE = () => path.join(app.getPath("userData"), "atziri-pob.json");

function bridgeDir() {
  return app.isPackaged
    ? path.join(process.resourcesPath, "pob")
    : path.join(__dirname, "..", "pob");
}

interface NinjaChar {
  account: string; // "kinetrex-7298"
  league: string; // "forbiddenrites"
  character: string;
}
interface Settings {
  // a saved PoB build, "latest" saved one, "ninja" (character on poe.ninja)
  // or "solvedexile" (build code pasted from Solved Exile)
  file: string | "latest" | "ninja" | "solvedexile";
  ninja?: NinjaChar;
  ninjaAuto?: boolean; // ask poe.ninja to refresh the character regularly
}
function loadSettings(): Settings {
  try {
    return { file: "latest", ...JSON.parse(fs.readFileSync(SETTINGS_FILE(), "utf8")) };
  } catch {
    return { file: "latest" };
  }
}

// ---- character followed on poe.ninja (its "Path of Building" export) ----
const NINJA_EVERY_MS = 5 * 60 * 1000;
const NINJA_FILE = () => path.join(app.getPath("userData"), "atziri-pob-ninja.xml");
const UA = { "User-Agent": "Atziri-Exchange (PoE2 overlay)" };
let ninjaState: { version?: number; checkedAt: number; updatedUtc?: string; error?: string } = {
  checkedAt: 0,
};
let ninjaRunning: Promise<void> | null = null;

/** "https://poe.ninja/poe2/profile/kinetrex-7298/forbiddenrites/character/NAME" */
export function parseNinjaUrl(url: string): NinjaChar | null {
  const m = /poe\.ninja\/poe2\/(?:profile|builds)\/([^/?#]+)\/([^/?#]+)\/character\/([^/?#]+)/i.exec(url);
  if (m && /profile/i.test(url)) {
    return { account: decodeURIComponent(m[1]), league: decodeURIComponent(m[2]), character: decodeURIComponent(m[3]) };
  }
  return null;
}

/** latest version number poe.ninja announces for the character */
async function ninjaVersion(c: NinjaChar): Promise<number> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => { ctrl.abort(); }, 15000);
  try {
    const res = await fetch(
      `https://poe.ninja/poe2/api/events/character/${encodeURIComponent(c.account)}/${encodeURIComponent(c.league)}/${encodeURIComponent(c.character)}`,
      { headers: UA, signal: ctrl.signal },
    );
    if (!res.ok || !res.body) throw new Error(`poe.ninja ${res.status}`);
    const reader = res.body.getReader();
    let text = "";
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      text += Buffer.from(value).toString("utf8");
      // character not in poe.ninja's database yet (new character, private
      // profile, or never refreshed on poe.ninja)
      if (/event:\s*notfound/.test(text)) {
        ctrl.abort();
        throw new Error("poe.ninja: personnage introuvable");
      }
      const m = /data:\s*(\{[^\n]*\})/.exec(text);
      if (m) {
        ctrl.abort();
        const v = (JSON.parse(m[1]) as { version?: number }).version;
        if (typeof v === "number") return v;
      }
      if (text.length > 4000) break;
    }
    throw new Error("poe.ninja: no version");
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Reads the character again from poe.ninja, after the player clicked
 * poe.ninja's own "Refresh character" button in the poe.ninja tab.
 * Atziri no longer sends that request itself with the player's poe.ninja
 * login and hand-written headers, nor on a timer (audit B5).
 */
async function ninjaReread(logger: Logger): Promise<"ok" | "same" | "error"> {
  const s = loadSettings();
  if (s.file !== "ninja" || !s.ninja) return "error";
  const before = ninjaState.version;
  await refreshNinja(logger, true);
  if (ninjaState.error) return "error";
  return ninjaState.version !== before ? "ok" : "same";
}

// Reads of the character page run only while the game is open, and slow
// down after errors (5, 10, 20... up to 60 minutes)
let gameRunning = true;
let ninjaErrors = 0;
/** Called by main.ts when the game window opens or closes */
export function setPobGameRunning(on: boolean) {
  gameRunning = on;
}
function nextNinjaDelay() {
  return Math.min(60 * 60 * 1000, NINJA_EVERY_MS * 2 ** Math.min(ninjaErrors, 4));
}

async function refreshNinja(logger: Logger, force = false) {
  const s = loadSettings();
  if (s.file !== "ninja" || !s.ninja) return;
  if (!force && Date.now() - ninjaState.checkedAt < nextNinjaDelay() && fs.existsSync(NINJA_FILE())) return;
  if (ninjaRunning) { await ninjaRunning; return; }
  const c = s.ninja;
  ninjaRunning = (async () => {
    try {
      const version = await ninjaVersion(c);
      if (version !== ninjaState.version || !fs.existsSync(NINJA_FILE())) {
        const res = await fetch(
          `https://poe.ninja/poe2/api/profile/characters/${encodeURIComponent(c.account)}/${encodeURIComponent(c.league)}/${encodeURIComponent(c.character)}/model/${version}`,
          { headers: UA },
        );
        if (!res.ok) throw new Error(`poe.ninja ${res.status}`);
        const body = (await res.json()) as {
          charModel?: { pathOfBuildingExport?: string; updatedUtc?: string };
        };
        const code = body.charModel?.pathOfBuildingExport;
        if (!code) throw new Error("poe.ninja: no Path of Building export");
        const xml = zlib
          .inflateSync(Buffer.from(code.replace(/-/g, "+").replace(/_/g, "/"), "base64"))
          .toString("utf8");
        if (!xml.includes("<PathOfBuilding")) throw new Error("poe.ninja: bad export");
        fs.writeFileSync(NINJA_FILE(), xml);
        ninjaState.version = version;
        ninjaState.updatedUtc = body.charModel?.updatedUtc;
      }
      ninjaState.checkedAt = Date.now();
      ninjaState.error = undefined;
      ninjaErrors = 0;
    } catch (e) {
      ninjaState.checkedAt = Date.now();
      ninjaState.error = (e as Error).message;
      ninjaErrors++;
      logger.write(`warn [Atziri PoB] ${ninjaState.error}`);
    } finally {
      ninjaRunning = null;
    }
  })();
  await ninjaRunning;
}
// ---- build pasted from Solved Exile (its build code, PoB format) ----
const SE_FILE = () => path.join(app.getPath("userData"), "atziri-pob-solvedexile.xml");

/** build code from what the player pasted: the code itself, a link with
 *  #build=<code>, or a pobb.in link */
async function solvedExileXml(pasted: string): Promise<string> {
  let text = pasted.trim();
  const hash = /[#?&]build=([^&\s]+)/.exec(text);
  if (hash) text = decodeURIComponent(hash[1]);
  const pobbin = /^https?:\/\/pobb\.in\/([A-Za-z0-9_-]+)/i.exec(text);
  if (pobbin) {
    const res = await fetch(`https://pobb.in/${pobbin[1]}/raw`, { headers: UA });
    if (!res.ok) throw new Error(`pobb.in ${res.status}`);
    text = (await res.text()).trim();
  } else if (/^https?:\/\//i.test(text)) {
    throw new Error("solvedexile: link without code");
  }
  text = text.replace(/\s+/g, "");
  let xml = "";
  try {
    xml = zlib
      .inflateSync(Buffer.from(text.replace(/-/g, "+").replace(/_/g, "/"), "base64"))
      .toString("utf8");
  } catch {
    // not a build code
  }
  if (!xml.includes("<PathOfBuilding")) throw new Error("solvedexile: bad code");
  return xml;
}

function saveSettings(s: Settings) {
  try {
    fs.writeFileSync(SETTINGS_FILE(), JSON.stringify(s));
  } catch {
    // ignore
  }
}

interface BuildFile {
  file: string;
  name: string;
  mtime: number;
}
/** saved PoB builds (Builds folder and its sub-folders) */
function listBuilds(): BuildFile[] {
  const out: BuildFile[] = [];
  const walk = (dir: string, depth: number) => {
    let entries: fs.Dirent[] = [];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const e of entries) {
      const full = path.join(dir, e.name);
      if (e.isDirectory() && depth < 3) walk(full, depth + 1);
      else if (e.isFile() && e.name.toLowerCase().endsWith(".xml")) {
        try {
          out.push({
            file: full,
            name: path.relative(BUILDS_DIR(), full).replace(/\.xml$/i, ""),
            mtime: fs.statSync(full).mtimeMs,
          });
        } catch {
          // ignore
        }
      }
    }
  };
  walk(BUILDS_DIR(), 0);
  return out.sort((a, b) => b.mtime - a.mtime);
}

// ---- the LuaJIT process ----
let proc: ChildProcessWithoutNullStreams | null = null;
let ready: Promise<void> | null = null;
let nextId = 1;
const waiting = new Map<number, { resolve: (v: unknown) => void; reject: (e: Error) => void }>();
let loaded: { file: string; mtime: number } | null = null;
let lastError: string | null = null;
let queue: Promise<unknown> = Promise.resolve();

function stop() {
  if (proc) proc.kill();
  proc = null;
  ready = null;
  loaded = null;
  for (const w of waiting.values()) w.reject(new Error("engine stopped"));
  waiting.clear();
}

// The LuaJIT runtime must match the one Path of Building ships: PoB 0.25
// (PoE2 1.0) uses its own LuaJIT (lua51.dll, with "+=" operators) and our
// bundled lua51.dll can no longer read its code. So luajit.exe is run with
// PoB's own lua51.dll: a copy of luajit.exe whose version symbol is set to
// the one of PoB's lua51.dll is kept in userData (no lua51.dll next to it,
// Windows then finds PoB's one in the working folder). Falls back to the
// bundled pair if PoB's version symbol cannot be read.
const LJ_SYM = /luaJIT_version_2_1_\d+/;
function luajitExe(logger: Logger): string {
  const bundled = path.join(bridgeDir(), "luajit.exe");
  try {
    const pobDll = fs.readFileSync(path.join(POB_DIR(), "lua51.dll")).toString("latin1");
    const want = LJ_SYM.exec(pobDll)?.[0];
    const exe = fs.readFileSync(bundled);
    const have = LJ_SYM.exec(exe.toString("latin1"))?.[0];
    if (!want || !have || want.length !== have.length) return bundled;
    const dir = path.join(app.getPath("userData"), "atziri-pob-luajit");
    const out = path.join(dir, "luajit.exe");
    const patched = Buffer.from(exe.toString("latin1").split(have).join(want), "latin1");
    if (!fs.existsSync(out) || !fs.readFileSync(out).equals(patched)) {
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(out, patched);
      logger.write(`info [Atziri PoB] LuaJIT set to ${want}`);
    }
    return out;
  } catch (e) {
    logger.write(`warn [Atziri PoB] LuaJIT copy failed: ${String(e)}`);
    return bundled;
  }
}

async function start(logger: Logger): Promise<void> {
  if (ready) { await ready; return; }
  ready = new Promise<void>((resolve, reject) => {
    const dir = bridgeDir();
    if (!fs.existsSync(path.join(POB_DIR(), "Launch.lua"))) {
      reject(new Error("Path of Building (PoE2) not found"));
      return;
    }
    const p = spawn(luajitExe(logger), [path.join(dir, "atziri-pob.lua")], {
      cwd: POB_DIR(),
      env: { ...process.env, ATZIRI_POB_WRAPPER: path.join(dir, "HeadlessWrapper.lua") },
      windowsHide: true,
    });
    proc = p;
    let buf = "";
    const timer = setTimeout(() => { reject(new Error("engine start timeout")); }, 60000);
    p.stdout.setEncoding("utf8");
    p.stdout.on("data", (chunk: string) => {
      buf += chunk;
      let i: number;
      while ((i = buf.indexOf("\n")) >= 0) {
        const line = buf.slice(0, i).replace(/\r$/, "");
        buf = buf.slice(i + 1);
        if (!line.startsWith("@@ATZ@@")) continue;
        try {
          const msg = JSON.parse(line.slice(7)) as { id: number; ok: boolean; data: unknown };
          if (msg.id === 0) {
            clearTimeout(timer);
            resolve();
            continue;
          }
          const w = waiting.get(msg.id);
          if (!w) continue;
          waiting.delete(msg.id);
          if (msg.ok) w.resolve(msg.data);
          else w.reject(new Error(String(msg.data)));
        } catch {
          // ignore
        }
      }
    });
    let errText = "";
    p.stderr.on("data", (d: Buffer) => {
      errText = (errText + d.toString()).slice(-600);
      logger.write(`warn [Atziri PoB] ${d.toString().slice(0, 300)}`);
    });
    p.on("exit", (code) => {
      // stopped before being ready: say why at once (no 60 s wait)
      clearTimeout(timer);
      reject(new Error(`engine exited (${code}): ${errText.trim().split("\n")[0] || "no message"}`));
      if (proc === p) stop();
    });
  });
  ready.catch((e: Error) => {
    lastError = e.message;
    stop();
  });
  await ready;
}

async function send<T>(logger: Logger, cmd: Record<string, unknown>): Promise<T> {
  // one command at a time
  const run = async () => {
    await start(logger);
    const id = nextId++;
    return await new Promise<T>((resolve, reject) => {
      waiting.set(id, { resolve: resolve as (v: unknown) => void, reject });
      proc!.stdin.write(JSON.stringify({ ...cmd, id }) + "\n");
      setTimeout(() => {
        if (waiting.delete(id)) reject(new Error("engine timeout"));
      }, 60000);
    });
  };
  const p = queue.then(run, run);
  queue = p.catch(() => undefined);
  return await p;
}

function currentFile(): string | null {
  const s = loadSettings();
  if (s.file === "ninja") return fs.existsSync(NINJA_FILE()) ? NINJA_FILE() : null;
  if (s.file === "solvedexile") return fs.existsSync(SE_FILE()) ? SE_FILE() : null;
  if (s.file !== "latest" && fs.existsSync(s.file)) return s.file;
  return listBuilds()[0]?.file ?? null;
}

/** loads (or reloads, if saved again in PoB) the chosen build */
async function ensureBuild(logger: Logger) {
  await refreshNinja(logger);
  const file = currentFile();
  if (!file) throw new Error("no build");
  const mtime = fs.statSync(file).mtimeMs;
  if (!loaded || loaded.file !== file || loaded.mtime !== mtime) {
    await send(logger, { cmd: "load", file });
    loaded = { file, mtime };
  }
}

function status() {
  const builds = listBuilds();
  const s = loadSettings();
  return {
    pobFound: fs.existsSync(path.join(POB_DIR(), "Launch.lua")),
    engineFound: fs.existsSync(path.join(bridgeDir(), "luajit.exe")),
    buildsDir: BUILDS_DIR(),
    builds: builds.map((b) => ({ file: b.file, name: b.name, mtime: b.mtime })),
    selected: s.file,
    current: currentFile(),
    lastError,
    ninja: s.ninja ?? null,
    ninjaUpdatedUtc: ninjaState.updatedUtc ?? null,
    ninjaCheckedAt: ninjaState.checkedAt || null,
    ninjaError: ninjaState.error ?? null,
    ninjaAuto: false, // removed (audit B5)
    solvedExileSavedAt: fs.existsSync(SE_FILE()) ? fs.statSync(SE_FILE()).mtimeMs : null,
  };
}

async function readBody(req: IncomingMessage): Promise<string> {
  return await new Promise((resolve) => {
    let body = "";
    req.setEncoding("utf8");
    req.on("data", (c: string) => {
      if (body.length < 200000) body += c;
    });
    req.on("end", () => { resolve(body); });
  });
}

function sendJson(res: ServerResponse, code: number, body: unknown) {
  res.statusCode = code;
  res.setHeader("content-type", "application/json");
  res.end(JSON.stringify(body));
}

export function setupAtziriPob(server: Server, logger: Logger) {
  server.prependListener("request", (req: IncomingMessage, res: ServerResponse) => {
    const url = req.url ?? "";
    if (!url.startsWith("/atziri-pob/")) return;
    (req as IncomingMessage & { atziriHandled?: boolean }).atziriHandled = true;

    const fail = (e: unknown) => {
      lastError = (e as Error).message;
      sendJson(res, 500, { error: lastError });
    };

    if (url.startsWith("/atziri-pob/status")) {
      sendJson(res, 200, status());
    } else if (url.startsWith("/atziri-pob/select") && req.method === "POST") {
      const params = new URL(url, "http://x").searchParams;
      const file = params.get("file") ?? "latest";
      const prev = loadSettings();
      if (file === "ninja") {
        // poe.ninja profile link of the character
        const c = parseNinjaUrl(params.get("url") ?? "") ?? prev.ninja ?? null;
        if (!c) {
          sendJson(res, 400, { ...status(), error: "bad poe.ninja link" });
          return;
        }
        saveSettings({ ...prev, file, ninja: c });
        ninjaState = { checkedAt: 0 };
        try {
          fs.rmSync(NINJA_FILE(), { force: true });
        } catch {
          // ignore
        }
        refreshNinja(logger, true)
          .then(() => { sendJson(res, 200, status()); })
          .catch(fail);
        return;
      }
      if (file === "solvedexile") {
        // body: build code (or link) pasted from Solved Exile; empty = the one
        // already saved
        readBody(req)
          .then(async (pasted) => {
            if (pasted.trim()) fs.writeFileSync(SE_FILE(), await solvedExileXml(pasted));
            else if (!fs.existsSync(SE_FILE())) throw new Error("solvedexile: no code");
            saveSettings({ ...prev, file });
            sendJson(res, 200, status());
          })
          .catch((e: Error) => { sendJson(res, 400, { ...status(), error: e.message }); });
        return;
      }
      const ok = file === "latest" || listBuilds().some((b) => b.file === file);
      if (ok) saveSettings({ ...prev, file });
      sendJson(res, ok ? 200 : 400, status());
    } else if (url.startsWith("/atziri-pob/ninja-auto") && req.method === "POST") {
      // automatic "Refresh character" removed (audit B5): always off
      saveSettings({ ...loadSettings(), ninjaAuto: false });
      sendJson(res, 200, status());
    } else if (url.startsWith("/atziri-pob/ninja-refresh") && req.method === "POST") {
      ninjaReread(logger)
        .then((r) => { sendJson(res, 200, { ...status(), refresh: r }); })
        .catch(fail);
    } else if (url.startsWith("/atziri-pob/code")) {
      // Atziri: build code (PoB export format) of the chosen build, for the
      // Solved Exile tab (opened with app.solvedexile.com/poe2#build=<code>)
      refreshNinja(logger)
        .catch(() => undefined)
        .then(() => {
          const file = currentFile();
          if (!file) throw new Error("no build");
          const xml = fs.readFileSync(file);
          const code = zlib
            .deflateSync(xml, { level: 9 })
            .toString("base64")
            .replace(/\+/g, "-")
            .replace(/\//g, "_");
          sendJson(res, 200, { code, name: path.basename(file).replace(/\.xml$/i, "") });
        })
        .catch(fail);
    } else if (url.startsWith("/atziri-pob/open") && req.method === "POST") {
      const exe = path.join(POB_DIR(), "Path of Building-PoE2.exe");
      if (fs.existsSync(exe)) shell.openPath(exe);
      sendJson(res, 200, { ok: true });
    } else if (url.startsWith("/atziri-pob/stats")) {
      ensureBuild(logger)
        .then(async () => await send(logger, { cmd: "stats" }))
        .then((data) => {
          lastError = null;
          sendJson(res, 200, data);
        })
        .catch(fail);
    } else if (url.startsWith("/atziri-pob/compare") && req.method === "POST") {
      readBody(req)
        .then(async (item) => {
          await ensureBuild(logger);
          return await send(logger, { cmd: "compare", item });
        })
        .then((data) => { sendJson(res, 200, data); })
        .catch(fail);
    } else {
      sendJson(res, 404, {});
    }
  });
  app.on("will-quit", stop);
  // keep the poe.ninja character fresh (only when that source is chosen, and
  // only while the game is open; slower after errors)
  setInterval(() => {
    if (!gameRunning) return;
    refreshNinja(logger).catch(() => undefined);
  }, NINJA_EVERY_MS);


}
