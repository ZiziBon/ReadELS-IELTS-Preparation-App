// OverIELTS desktop app: main process.
// Data lives in a "data" folder next to the app (the project folder when run from source,
// or next to OverIELTS.exe when packaged), with one automatic backup per day.
const { app, BrowserWindow, ipcMain, shell, dialog, safeStorage } = require("electron");
const path = require("path");
const fs = require("fs");

const BASE_DIR = app.isPackaged ? (process.env.PORTABLE_EXECUTABLE_DIR || path.dirname(process.execPath)) : __dirname;
const DATA_DIR = path.join(BASE_DIR, "data");
const DATA_FILE = path.join(DATA_DIR, "overielts-data.json");
const OLD_DATA_FILE = path.join(DATA_DIR, "readels-data.json");
const KEY_FILE = path.join(DATA_DIR, "zokir-key.bin");
const BACKUP_DIR = path.join(DATA_DIR, "backups");
const KEEP_BACKUPS = 14;

const emptyData = () => ({ app: "OverIELTS", version: 1, collections: {} });

// One-time move from the ReadELS file name (the old file is kept as a backup).
function migrateOldName() {
  try {
    if (!fs.existsSync(DATA_FILE) && fs.existsSync(OLD_DATA_FILE)) {
      const d = JSON.parse(fs.readFileSync(OLD_DATA_FILE, "utf8")); d.app = "OverIELTS";
      fs.writeFileSync(DATA_FILE, JSON.stringify(d), "utf8");
      fs.renameSync(OLD_DATA_FILE, OLD_DATA_FILE + ".old");
    }
  } catch (err) { console.error("migration failed", err); }
}

function readData() {
  try {
    const d = JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));
    if (d && typeof d.collections === "object") return d;
  } catch {}
  return emptyData();
}

let saveChain = Promise.resolve();
function writeData(json) {
  saveChain = saveChain.then(async () => {
    await fs.promises.mkdir(DATA_DIR, { recursive: true });
    const tmp = DATA_FILE + ".tmp";
    await fs.promises.writeFile(tmp, json, "utf8");
    await fs.promises.rename(tmp, DATA_FILE);
  }).catch(err => console.error("save failed", err));
  return saveChain;
}

function dailyBackup() {
  try {
    if (!fs.existsSync(DATA_FILE)) return;
    fs.mkdirSync(BACKUP_DIR, { recursive: true });
    const stamp = new Date().toISOString().slice(0, 10);
    const target = path.join(BACKUP_DIR, `overielts-${stamp}.json`);
    if (!fs.existsSync(target)) fs.copyFileSync(DATA_FILE, target);
    const old = fs.readdirSync(BACKUP_DIR).filter(f => /^overielts-\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort();
    old.slice(0, Math.max(0, old.length - KEEP_BACKUPS)).forEach(f => fs.unlinkSync(path.join(BACKUP_DIR, f)));
  } catch (err) { console.error("backup failed", err); }
}

function readKey() {
  try {
    const buf = fs.readFileSync(KEY_FILE);
    return safeStorage.isEncryptionAvailable() ? safeStorage.decryptString(buf) : buf.toString("utf8");
  } catch { return ""; }
}
function writeKey(key) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const buf = safeStorage.isEncryptionAvailable() ? safeStorage.encryptString(key) : Buffer.from(key, "utf8");
  fs.writeFileSync(KEY_FILE, buf);
}

let win;
function createWindow() {
  win = new BrowserWindow({
    width: 1240, height: 860, minWidth: 380, minHeight: 500,
    title: "OverIELTS", backgroundColor: "#F3EDE3", autoHideMenuBar: true,
    icon: path.join(__dirname, "assets", "icon.png"),
    webPreferences: { preload: path.join(__dirname, "preload.js"), contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: true }
  });
  win.removeMenu();
  win.loadFile(path.join(__dirname, "app", "index.html"));
  // Links open in the default browser, never inside the app.
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:/.test(url)) shell.openExternal(url); return { action: "deny" }; });
  win.webContents.on("will-navigate", (e, url) => { if (!url.startsWith("file:")) { e.preventDefault(); if (/^https?:/.test(url)) shell.openExternal(url); } });
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on("second-instance", () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  app.whenReady().then(() => {
    app.setAppUserModelId("com.overielts.app");
    migrateOldName();
    dailyBackup();
    createWindow();
  });
  app.on("window-all-closed", () => { saveChain.finally(() => app.quit()); });
}

// ---------- IPC ----------
ipcMain.handle("data:load", () => ({ data: readData(), dataDir: DATA_DIR, hasKey: !!readKey() }));
ipcMain.handle("data:save", (_e, json) => {
  if (typeof json !== "string" || json.length > 50e6) return false;
  return writeData(json).then(() => true);
});
ipcMain.handle("data:openFolder", async () => { await fs.promises.mkdir(DATA_DIR, { recursive: true }); return shell.openPath(DATA_DIR); });
ipcMain.handle("data:export", async () => {
  const { canceled, filePath } = await dialog.showSaveDialog(win, {
    title: "Export OverIELTS backup",
    defaultPath: path.join(app.getPath("documents"), `OverIELTS-backup-${new Date().toISOString().slice(0, 10)}.json`),
    filters: [{ name: "OverIELTS backup", extensions: ["json"] }]
  });
  if (canceled || !filePath) return { ok: false };
  await saveChain;
  await fs.promises.writeFile(filePath, JSON.stringify(readData(), null, 2), "utf8");
  return { ok: true, filePath };
});
ipcMain.handle("data:import", async () => {
  const { canceled, filePaths } = await dialog.showOpenDialog(win, {
    title: "Import OverIELTS or ReadELS backup", properties: ["openFile"], filters: [{ name: "OverIELTS backup", extensions: ["json"] }]
  });
  if (canceled || !filePaths[0]) return { ok: false };
  try {
    const d = JSON.parse(await fs.promises.readFile(filePaths[0], "utf8"));
    if (!d || typeof d.collections !== "object") return { ok: false, error: "That file isn't an OverIELTS backup." };
    dailyBackup();
    await writeData(JSON.stringify(d));
    return { ok: true };
  } catch { return { ok: false, error: "That file couldn't be read." }; }
});
ipcMain.handle("ai:setKey", (_e, key) => { if (typeof key !== "string" || !key.trim()) return false; writeKey(key.trim()); return true; });
ipcMain.handle("ai:clearKey", () => { try { fs.unlinkSync(KEY_FILE); } catch {} return true; });
ipcMain.handle("ai:ask", async (_e, { prompt, model, maxTokens }) => {
  const key = readKey();
  if (!key) return { error: "No API key saved.", code: "not_granted" };
  try {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01" },
      body: JSON.stringify({ model: String(model || "claude-opus-5-5"), max_tokens: Math.min(+maxTokens || 2000, 8000), messages: [{ role: "user", content: String(prompt) }] })
    });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) {
      const code = res.status === 401 || res.status === 403 ? "bad_key" : res.status === 429 ? "rate_limited" : "upstream_error";
      return { error: j?.error?.message || `Request failed (${res.status})`, code };
    }
    const text = (j.content || []).filter(b => b.type === "text").map(b => b.text).join("");
    return { text, stop: j.stop_reason };
  } catch (err) {
    return { error: "Couldn't reach Claude. Check your internet connection.", code: "offline" };
  }
});
