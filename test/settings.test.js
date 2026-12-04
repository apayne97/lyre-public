// ADR 0037: settings live in the songs file as `Settings:` / `Settings: <device>` blocks.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");
const { loadLyre, plain } = require("./helpers/load-lyre.js");
const L = loadLyre();

const SHARED = `Settings:
# written by the Settings page
BPM: 110
Metronome: off
Sound: auto
Voicing: rootless
SmoothVoicing: on
BeatWidth: 56
LyricSize: 17
Wrap: 4
DefaultView: Rehearsal
ExpandStructure: off
Theme: dark
SetlistLevel: 3`;
const IPAD = `Settings: iPad
LyricSize: 22
Theme: light
SetlistLevel: 5
NotationZoom: 110
EditorPlain: on`;

test("every name parses to its value", () => {
  const p = plain(L.parseSettingsText(SHARED));
  assert.equal(p.device, null);
  assert.deepEqual(p.warnings, []);
  assert.deepEqual(p.values, { BPM: 110, Metronome: false, Sound: "auto", Voicing: "rootless", SmoothVoicing: true, BeatWidth: 56, LyricSize: 17, Wrap: 4, DefaultView: "rehearsal", ExpandStructure: false, Theme: "dark", SetlistLevel: 3 });
  const d = plain(L.parseSettingsText(IPAD));
  assert.equal(d.device, "iPad");
  assert.deepEqual(d.values, { LyricSize: 22, Theme: "light", SetlistLevel: 5, NotationZoom: 110, EditorPlain: true });
});

test("names are case-insensitive; Wrap accepts off", () => {
  const p = plain(L.parseSettingsText("Settings:\nbpm: 90\nWRAP: OFF\ntheme: Light"));
  assert.deepEqual(p.values, { BPM: 90, Wrap: "off", Theme: "light" });
});

test("a mistake costs one line: unknown names and bad values warn and are ignored", () => {
  const p = plain(L.parseSettingsText("Settings: iPad\nBPM: 400\nTheme: purple\nColour: red\nBeatWidth: 60\nWrap: 0\nMetronome: maybe\n# note\n\nNotationZoom: 10"));
  assert.deepEqual(p.values, { BeatWidth: 60 });
  assert.equal(p.warnings.length, 6);
  assert.match(p.warnings[0], /Settings: iPad.*BPM.*"400"/);
  assert.match(p.warnings[2], /"Colour: red" is not a setting/);
});

test("a | in a value is ordinary text, not a bar line (0031 does not apply)", () => {
  const p = plain(L.parseSettingsText("Settings:\nSound: piano | x"));
  assert.deepEqual(p.values, { Sound: "piano | x" });
  assert.deepEqual(p.warnings, []);
});

test("isSettingsBlock and the device name", () => {
  assert.equal(L.isSettingsBlock(SHARED), true);
  assert.equal(L.isSettingsBlock("Title: x\n\nA"), false);
  assert.equal(L.isSettingsBlock("Setlist: x\n\nA"), false);
  assert.equal(L.settingsBlockDevice(SHARED), null);
  assert.equal(L.settingsBlockDevice(IPAD), "iPad");
});

test("a repeated block warns and the first one wins; device names compare case-insensitively", () => {
  const r = plain(L.readSettingsBlocks([SHARED, "Settings:\nBPM: 50", IPAD, "Settings: IPAD\nTheme: dark"]));
  assert.equal(r.shared.BPM, 110);
  assert.equal(Object.keys(r.devices).length, 1);
  assert.equal(r.devices.ipad.values.Theme, "light");
  assert.equal(r.warnings.length, 2);
});

test("a settings block is never a song: the loader skips it and a bad line never blocks songs", () => {
  const seen = [];
  const read = L.readSongBlocks([SHARED, "Settings:\nBPM: nope", "Title: A\n\n| C |", IPAD], (p) => seen.push(p.title));
  assert.deepEqual(seen, ["A"]);
  assert.deepEqual(plain(read.errors), []);
});

test("a song with an error does not stop settings loading", () => {
  const r = plain(L.readSettingsBlocks(["Title: Bad\n\n|C|D|", SHARED]));
  assert.equal(r.shared.BPM, 110);
});

test("a settings block is keyed on its device and never matches a song or a set", () => {
  const key = L.blockSaveKey(IPAD);
  assert.equal(L.driveBlockMatches(IPAD, key.title, key.artist, key.setlist), true);
  assert.equal(L.driveBlockMatches("Settings: IPAD\nTheme: dark", key.title, key.artist, key.setlist), true);
  assert.equal(L.driveBlockMatches(SHARED, key.title, key.artist, key.setlist), false);
  assert.equal(L.driveBlockMatches("Title: Untitled\n\n| C |", key.title, key.artist, key.setlist), false);
  assert.equal(L.driveBlockMatches("Setlist: iPad\n\nA", key.title, key.artist, key.setlist), false);
  assert.equal(L.driveBlockMatches(IPAD, "Untitled", "", false), false);
});

test("serialize round-trips and writes in the documented order", () => {
  const vals = plain(L.parseSettingsText(SHARED)).values;
  const text = L.serializeSettings(null, vals);
  assert.deepEqual(plain(L.parseSettingsText(text)).values, vals);
  assert.match(text, /^Settings:\n# written by the Settings page\nBPM: 110\nMetronome: off\n/);
  assert.equal(L.serializeSettings("iPad", {}), "");
  assert.match(L.serializeSettings("iPad", { DefaultView: "live", Wrap: "off" }), /^Settings: iPad\n[^\n]*\nWrap: off\nDefaultView: Live$/);
});

test("upsert: the shared block is added first, device blocks after the last settings block", () => {
  const songs = ["Title: A\n\n| C |", "Setlist: S\n\nA"];
  let b = L.applySettingsChanges(songs, [{ device: "iPad", values: { Theme: "light" } }]);
  assert.equal(b.length, 3);
  assert.equal(L.settingsBlockDevice(b[2]), "iPad");
  b = L.applySettingsChanges(b, [{ device: null, values: { BPM: 90 } }]);
  assert.equal(b[0].split("\n")[0], "Settings:");
  b = L.applySettingsChanges(b, [{ device: "laptop", values: { Theme: "dark" } }]);
  assert.deepEqual(b.map(x => x.split("\n")[0]), ["Settings:", "Title: A", "Setlist: S", "Settings: iPad", "Settings: laptop"]);
});

test("upsert replaces only the changed blocks", () => {
  const blocks = [SHARED, "Title: A\n\n| C |", IPAD];
  const b = L.applySettingsChanges(blocks, [{ device: "ipad", values: { Theme: "dark" } }]);
  assert.equal(b[0], SHARED);
  assert.equal(b[1], blocks[1]);
  assert.match(b[2], /^Settings: ipad\n/);
  assert.deepEqual(plain(L.parseSettingsText(b[2])).values, { Theme: "dark" });
});

test("an empty block is removed; a rename moves the block", () => {
  const blocks = [SHARED, "Title: A\n\n| C |", IPAD];
  assert.equal(L.applySettingsChanges(blocks, [{ device: "iPad", values: {} }]).length, 2);
  assert.equal(L.applySettingsChanges(blocks, [{ device: null, values: {} }]).length, 2);
  const r = L.applySettingsChanges(blocks, [{ device: "tablet", from: "iPad", values: { Theme: "light" } }]);
  assert.equal(r.length, 3);
  assert.equal(L.settingsBlockDevice(r[2]), "tablet");
});

test("precedence: live > device-song > song header > device block > shared > built-in", () => {
  const r = (layers) => plain(L.resolveSetting("LyricSize", layers));
  assert.deepEqual(r({}), { value: 17, source: "built-in" });
  assert.deepEqual(r({ shared: 18 }), { value: 18, source: "shared" });
  assert.deepEqual(r({ shared: 18, deviceBlock: 22 }), { value: 22, source: "device" });
  assert.deepEqual(r({ shared: 18, deviceBlock: 22, song: 30 }), { value: 30, source: "song" });
  assert.deepEqual(r({ deviceBlock: 22, song: 30, deviceSong: 12 }), { value: 12, source: "device-song" });
  assert.deepEqual(r({ deviceBlock: 22, song: 30, deviceSong: 12, live: 14 }), { value: 14, source: "live" });
});

// ---- the browser side, with in-memory storage ----
function browser(local = {}) {
  const mk = (o) => ({ getItem: (k) => (k in o ? o[k] : null), setItem: (k, v) => { o[k] = String(v); }, removeItem: (k) => { delete o[k]; } });
  const session = {};
  const ctx = { localStorage: mk(local), sessionStorage: mk(session), JSON, Number, String, Object, Array };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(__dirname, "..", "settings.js"), "utf8") + "\n;this.api = { prefGet, prefSet, setDeviceName, cacheSettingsFromBlocks, clearSessionSettings, legacyDeviceValues };", ctx);
  return { api: ctx.api, local, session };
}

test("with no settings in the file, today's localStorage preferences apply", () => {
  const b = browser({ "lyre-theme": "light", "lyre-voicing-smooth": "1", "lyre-lyric-size": "20", "lyre-setlist-view": '{"level":4}' });
  assert.equal(b.api.prefGet("Theme"), "light");
  assert.equal(b.api.prefGet("SmoothVoicing"), true);
  assert.equal(b.api.prefGet("LyricSize"), 20);
  assert.equal(b.api.prefGet("SetlistLevel"), 4);
  assert.equal(b.api.prefGet("Sound"), undefined);
  b.api.prefSet("Theme", "dark");
  assert.equal(b.local["lyre-theme"], "dark");
});

test("with settings: device block beats shared, a device with no name uses shared, session memory beats both", () => {
  const b = browser({ "lyre-theme": "light" });
  b.api.setDeviceName("iPad");
  b.api.cacheSettingsFromBlocks([SHARED, IPAD]);
  assert.equal(b.api.prefGet("LyricSize"), 22);
  assert.equal(b.api.prefGet("Theme"), "light");
  assert.equal(b.api.prefGet("BPM"), 110);
  assert.equal(b.api.prefGet("EditorPlain"), true);
  assert.equal(b.api.prefGet("Wrap"), 4);
  b.api.prefSet("LyricSize", 30); // a live control: session memory, not the file, not localStorage
  assert.equal(b.api.prefGet("LyricSize"), 30);
  assert.equal(b.local["lyre-lyric-size"], undefined);
  b.api.clearSessionSettings();
  assert.equal(b.api.prefGet("LyricSize"), 22);
  assert.equal(b.local["lyre-theme"], undefined); // the old preference keys are cleared by a Save

  const noName = browser();
  noName.api.cacheSettingsFromBlocks([SHARED, IPAD]);
  assert.equal(noName.api.prefGet("LyricSize"), 17);
  assert.equal(noName.api.prefGet("EditorPlain"), undefined);
});

test("a file with no settings clears the cache, so the legacy keys apply again", () => {
  const b = browser({ "lyre-theme": "light" });
  b.api.cacheSettingsFromBlocks([SHARED]);
  assert.equal(b.api.prefGet("Theme"), "dark");
  b.api.cacheSettingsFromBlocks(["Title: A\n\n| C |"]);
  assert.equal(b.api.prefGet("Theme"), "light");
});

test("first-load migration reads this device's own keys and writes nothing", () => {
  const b = browser({ "lyre-theme": "light", "lyre-lyric-size": "22", "lyre-sound": "auto", "lyre-voicing-smooth": "0" });
  assert.deepEqual(plain(b.api.legacyDeviceValues()), { Sound: "auto", SmoothVoicing: false, LyricSize: 22, Theme: "light" });
});

// ---- Drive guard: re-apply once when modifiedTime moved, then stop ----
function driveCtx({ moves }) {
  const calls = [];
  let t = 0, content = "Title: A\n\n| C |";
  const ctx = {
    calls, driveAccessToken: "t", JSON, Error, Array, Object,
    fetch: async (url, init) => {
      if (url.includes("fields=modifiedTime")) { calls.push("mtime"); t += moves.shift() ? 1 : 0; return { ok: true, json: async () => ({ modifiedTime: String(t) }) }; }
      if (url.includes("fields=id,name,trashed,mimeType")) return { ok: true, status: 200, json: async () => ({ id: "id", name: "songs-data.txt", trashed: false }) };
      if (url.includes("alt=media")) { calls.push("read"); return { ok: true, text: async () => content }; }
      if (init && init.method === "PATCH") { calls.push("write"); content = init.body; return { ok: true, status: 200, json: async () => ({ id: "id", name: "songs-data.txt", trashed: false }) }; }
      throw new Error("unexpected " + url);
    },
  };
  vm.createContext(ctx);
  const src = ["settings.js", "songs.js", "drive.js"].map(f => fs.readFileSync(path.join(__dirname, "..", f), "utf8")).join("\n");
  vm.runInContext(src + "\n;driveAccessToken = \"t\"; this.api = { saveSettingsToDrive, saveSongToDrive };", ctx);
  return ctx;
}
// moves: whether the file "moves" at each modifiedTime read (before, check, before, check)
test("a Drive file that did not change is written once", async () => {
  const c = driveCtx({ moves: [0, 0] });
  await c.api.saveSettingsToDrive("id", [{ device: null, values: { BPM: 90 } }]);
  assert.deepEqual(c.calls, ["mtime", "read", "mtime", "write"]);
});
test("a Drive file that changed during a save is re-read and re-applied once", async () => {
  const c = driveCtx({ moves: [0, 1, 0, 0] });
  await c.api.saveSettingsToDrive("id", [{ device: null, values: { BPM: 90 } }]);
  assert.deepEqual(c.calls, ["mtime", "read", "mtime", "mtime", "read", "mtime", "write"]);
});
test("a second miss stops with the message and writes nothing", async () => {
  const c = driveCtx({ moves: [0, 1, 0, 1] });
  await assert.rejects(c.api.saveSongToDrive("id", "Title: B\n\n| C |"), /The file changed while saving; try again\./);
  assert.ok(!c.calls.includes("write"));
});

// ---- precedence through the real readers, and the pages ----
function pageCtx(local) {
  const mk = (o) => ({ getItem: (k) => (k in o ? o[k] : null), setItem: (k, v) => { o[k] = String(v); }, removeItem: (k) => { delete o[k]; } });
  const ctx = { localStorage: mk(local), sessionStorage: mk({}), JSON, Number, String, Object, Array, console };
  vm.createContext(ctx);
  for (const f of ["theory.js", "settings.js", "songs.js"]) vm.runInContext(fs.readFileSync(path.join(__dirname, "..", f), "utf8"), ctx);
  vm.runInContext("this.api = { viewModeFor, parseSongText, setDeviceName, cacheSettingsFromBlocks };", ctx);
  return ctx.api;
}

test("DefaultView: a song header beats the device block, the device block beats the shared one", () => {
  const a = pageCtx({});
  a.setDeviceName("iPad");
  a.cacheSettingsFromBlocks(["Settings:\nDefaultView: Rehearsal", "Settings: iPad\nDefaultView: Live"]);
  const plain1 = a.parseSongText("Title: A\n\n| C |");
  const header = a.parseSongText("Title: B\nDefaultView: Rehearsal\n\n| C |");
  assert.equal(a.viewModeFor("none", plain1, null), "live");          // device block
  assert.equal(a.viewModeFor("none", header, null), "rehearsal");     // song header
  assert.equal(a.viewModeFor("none", plain1, "rehearsal"), "rehearsal"); // a set's DefaultView
  const b = pageCtx({});
  b.cacheSettingsFromBlocks(["Settings:\nDefaultView: Live"]);
  assert.equal(b.viewModeFor("none", b.parseSongText("Title: A\n\n| C |"), null), "live"); // shared
  assert.equal(pageCtx({}).viewModeFor("none", plain1, null), "rehearsal"); // built-in
});

test("the Settings page exists, every page links to it, and none reads a preference key by itself", () => {
  const read = (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
  const page = read("settings.html");
  const ids = new Set([...page.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]));
  for (const m of read("settingspage.js").matchAll(/\$\("([^"]+)"\)/g)) assert.ok(ids.has(m[1]), "settings.html lacks #" + m[1]);
  for (const f of ["theory.html", "progressions.html", "setlist.html"]) {
    const html = read(f);
    assert.ok(html.includes('href="settings.html"'), f);
    assert.ok(html.includes('<script src="themeboot.js">'), f);
    assert.ok(html.indexOf('src="settings.js"') !== -1 && html.indexOf('src="settings.js"') < html.indexOf('src="theme.js"'), f + ": settings.js before theme.js");
  }
  const prefKeys = ["lyre-theme", "lyre-sound", "lyre-voicing", "lyre-lyric-size", "lyre-expand-structure", "lyre-notation-zoom", "lyre-editor-plain", "lyre-editor-softwrap"];
  for (const f of ["theme.js", "views.js", "chart.js", "progressions.html", "setlist.html", "theory.html"]) {
    for (const k of prefKeys) assert.ok(!read(f).includes(`localStorage.getItem("${k}")`) && !read(f).includes(`localStorage.setItem("${k}"`), `${f} still reads ${k} directly`);
  }
});

test("Settings page: Save is disabled with a reason when it cannot write; the dev server writes through /api/settings", () => {
  const js = fs.readFileSync(path.join(__dirname, "..", "settingspage.js"), "utf8");
  for (const why of ["Viewing the public songs, which cannot be changed", "Sign in to save to My Drive", "Connect a songs file to keep settings"]) assert.ok(js.includes(why), why);
  assert.match(fs.readFileSync(path.join(__dirname, "..", "songstore.js"), "utf8"), /fetch\("\/api\/settings"/);
  assert.match(js, /fileRead && !fileHasSettings/); // first load asks, writes nothing until a click
});

test("settingsModelChanges: only what differs is written; rename, new device, delete and Reset all", () => {
  const orig = { shared: { BPM: 90 }, devices: [{ name: "iPad", from: "iPad", values: { Theme: "light" } }, { name: "phone", from: "phone", values: { LyricSize: 20 } }] };
  const clone = (o) => JSON.parse(JSON.stringify(o));
  assert.deepEqual(plain(L.settingsModelChanges(orig, clone(orig))), { changes: [], count: 0 });
  const w = clone(orig);
  w.shared.BPM = 100; w.devices[0].name = "tablet"; w.devices.splice(1, 1); w.devices.push({ name: "laptop", from: null, values: { Theme: "dark" } });
  const r = plain(L.settingsModelChanges(orig, w));
  assert.deepEqual(r.changes.map(c => [c.device, c.from, Object.keys(c.values).length]), [[null, undefined, 1], ["tablet", "iPad", 1], ["laptop", "laptop", 1], ["phone", undefined, 0]]);
  assert.equal(r.count, 1 + 1 + 1 + 1);
  const reset = clone(orig); reset.shared = {};
  assert.deepEqual(plain(L.settingsModelChanges(orig, reset)).changes, [{ device: null, values: {} }]);
  const empty = clone(orig); empty.devices.push({ name: "x", from: null, values: {} });
  assert.equal(L.settingsModelChanges(orig, empty).changes.length, 0); // a new device with nothing set writes nothing
});

test("devserver.py applies settings changes the way settings.js does", () => {
  const { execFileSync } = require("node:child_process");
  const blocks = ["Title: A\n\n| C |", "Setlist: S\n\nA"];
  const changes = [
    { device: "iPad", from: "iPad", text: "Settings: iPad\nTheme: light" },
    { device: null, from: null, text: "Settings:\nBPM: 90" },
    { device: "laptop", from: "laptop", text: "Settings: laptop\nTheme: dark" },
    { device: "tablet", from: "iPad", text: "Settings: tablet\nTheme: light" },
    { device: "laptop", from: "laptop", text: "" },
  ];
  const py = `import json,sys,importlib.util
spec=importlib.util.spec_from_file_location("ds","devserver.py"); m=importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
a=json.load(sys.stdin); print(json.dumps(m.apply_settings_changes(a["blocks"], a["changes"])))`;
  const out = JSON.parse(execFileSync("python3", ["-c", py], { cwd: path.join(__dirname, ".."), input: JSON.stringify({ blocks, changes }) }).toString());
  assert.deepEqual(out.map(b => b.split("\n")[0]), ["Settings:", "Title: A", "Setlist: S", "Settings: tablet"]);
  assert.equal(JSON.stringify(out), JSON.stringify(L.applySettingsChanges(blocks, changes.map(c => ({ device: c.device, from: c.from, text: c.text })))));
});
