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
