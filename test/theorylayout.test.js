// Theory page layout: foldable chord options and Progression, sticky header with Play and Speed.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { loadLyre } = require("./helpers/load-lyre.js");
const { readFoldState, writeFoldState } = loadLyre();

const root = path.join(__dirname, "..");
const html = fs.readFileSync(path.join(root, "theory.html"), "utf8");
const css = fs.readFileSync(path.join(root, "style.css"), "utf8");
const memoryStorage = (init = {}) => ({ data: { ...init }, getItem(k) { return k in this.data ? this.data[k] : null; }, setItem(k, v) { this.data[k] = String(v); } });

test("fold state: shown by default, remembered once hidden, shown again after unhiding", () => {
  const st = memoryStorage();
  assert.equal(readFoldState(st, "k"), false);
  writeFoldState(st, "k", true);
  assert.equal(readFoldState(st, "k"), true);
  writeFoldState(st, "k", false);
  assert.equal(readFoldState(st, "k"), false);
});

test("fold state: unreadable or odd stored values mean shown, and a throwing storage is survived", () => {
  assert.equal(readFoldState(memoryStorage({ k: "maybe" }), "k"), false);
  const broken = { getItem() { throw new Error("blocked"); }, setItem() { throw new Error("blocked"); } };
  assert.equal(readFoldState(broken, "k"), false);
  assert.doesNotThrow(() => writeFoldState(broken, "k", true));
});

test("each panel has its own key, kept out of the songs file and Settings", () => {
  const st = memoryStorage();
  writeFoldState(st, "lyre-theory-chord-options-hidden", true);
  assert.equal(readFoldState(st, "lyre-theory-progression-hidden"), false);
  for (const key of ["lyre-theory-chord-options-hidden", "lyre-theory-progression-hidden"]) {
    assert.ok(html.includes(key), key);
  }
});

test("the fold buttons point at bodies that exist", () => {
  const ids = new Set([...html.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]));
  for (const [btn, body] of [["chordOptionsToggle", "chordButtons"], ["chordSetToggle", "chordSetBody"]]) {
    assert.ok(ids.has(btn) && ids.has(body), `${btn} / ${body}`);
    assert.ok(html.includes(`id="${btn}" aria-controls="${body}"`), `${btn} aria-controls`);
  }
});

test("Scale | Chord, Play and Speed live in the sticky header, not the rail", () => {
  const header = html.slice(html.indexOf('<header class="theory-header"'), html.indexOf("</header>"));
  for (const id of ["modeSwitch", "playBtn", "playChordBtn", "tempo", "viewMode"]) {
    assert.ok(header.includes(`id="${id}"`), `${id} is in the header`);
  }
  const rail = html.slice(html.indexOf('<aside class="sidebar">'), html.indexOf("</aside>"));
  for (const id of ["modeSwitch", "playBtn", "tempo"]) assert.ok(!rail.includes(`id="${id}"`), `${id} left the rail`);
  assert.match(css, /\.theory-header \{[^}]*position: sticky;[^}]*z-index: 40/);
});
