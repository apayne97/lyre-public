// ADR 0028: a setlist is a "Setlist:" block in the songs file, played through on the
// Progressions page with swipe and Prev/Next.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { loadLyre, plain } = require("./helpers/load-lyre.js");
const {
  isSetlistBlock, parseSetlistText, resolveSetlist, stepSetlist, swipeDecision,
  parseSongHeaderTitleArtist, driveBlockMatches, splitDriveBlocks,
} = loadLyre();

const EXAMPLE = `Setlist: Friday gig
DefaultView: Live

Autumn Leaves | Gm | capo 2
Blue Bossa | Cm
So What | Dm | cut 2nd verse
Fly Me to the Moon - Frank Sinatra | Am | segue into next
Misty | Eb`;

const SONGS = [
  { key: "autumn", title: "Autumn Leaves", artist: "" },
  { key: "bossa", title: "Blue Bossa", artist: "Kenny Dorham" },
  { key: "fly1", title: "Fly Me to the Moon", artist: "Frank Sinatra" },
  { key: "fly2", title: "Fly Me to the Moon", artist: "Bart Howard" },
  { key: "misty", title: "Misty", artist: "" },
];

test("a block whose header starts with Setlist: is a setlist; a song is not", () => {
  assert.equal(isSetlistBlock(EXAMPLE), true);
  assert.equal(isSetlistBlock("\n  setlist: x\n\nA"), true);
  assert.equal(isSetlistBlock("Title: T\n\nVerse:\nC | G"), false);
});

test("the ADR's example parses: name, DefaultView and one entry per line", () => {
  const set = parseSetlistText(EXAMPLE);
  assert.equal(set.name, "Friday gig");
  assert.equal(set.defaultView, "live");
  assert.deepEqual(plain(set.warnings), []);
  assert.deepEqual(plain(set.entries.map(e => [e.text, e.key && e.key.text, e.note])), [
    ["Autumn Leaves", "Gm", "capo 2"],
    ["Blue Bossa", "Cm", null],
    ["So What", "Dm", "cut 2nd verse"],
    ["Fly Me to the Moon - Frank Sinatra", "Am", "segue into next"],
    ["Misty", "Eb", null],
  ]);
  assert.equal(set.entries[0].key.root, "G");
});

test("Key is optional: - or empty means the song's own key; Note keeps any | in it", () => {
  const set = parseSetlistText("Setlist: S\n\nA | - | n1\nB |  | n2\nC\nD | F | a | b");
  assert.deepEqual(plain(set.entries.map(e => [e.key, e.note])), [[null, "n1"], [null, "n2"], [null, null], [{ text: "F", root: "F" }, "a | b"]]);
});

test("blank lines and # lines are ignored", () => {
  const set = parseSetlistText("Setlist: S\n\n# a comment\nA\n\n   \nB | C");
  assert.deepEqual(plain(set.entries.map(e => e.text)), ["A", "B"]);
  assert.deepEqual(plain(set.warnings), []);
});

test("a key that is not a note name warns and is ignored; the entry stays", () => {
  const set = parseSetlistText("Setlist: S\n\nA | H\nB | Gm | ok\nC | G7");
  assert.deepEqual(plain(set.entries.map(e => e.key && e.key.text)), [null, "Gm", null]);
  assert.equal(set.warnings.length, 2);
  assert.match(set.warnings[0], /"A": couldn't read the key "H"/);
  assert.match(set.warnings[1], /"C".*"G7"/);
});

test("DefaultView takes Rehearsal or Live, case-insensitively; anything else warns", () => {
  assert.equal(parseSetlistText("Setlist: S\nDefaultView: REHEARSAL\n\nA").defaultView, "rehearsal");
  const bad = parseSetlistText("Setlist: S\nDefaultView: stage\n\nA");
  assert.equal(bad.defaultView, null);
  assert.match(bad.warnings[0], /DefaultView: couldn't read "stage"/);
  assert.deepEqual(plain(parseSetlistText("Setlist: S\nDefaultView:\n\nA").warnings), []);
});

test("no name is an error; other header lines warn", () => {
  assert.match(parseSetlistText("Setlist:\n\nA").error, /needs a name/);
  const set = parseSetlistText("Setlist: S\nBPM: 90\n\nA");
  assert.match(set.warnings[0], /"BPM: 90" is ignored/);
});

test("titles match loaded songs case-insensitively; Title - Artist picks between songs of one title", () => {
  const set = parseSetlistText("Setlist: S\n\nautumn leaves\nBLUE BOSSA - kenny dorham\nFly Me to the Moon - Bart Howard\nFly Me to the Moon - Frank Sinatra\nMisty");
  const r = resolveSetlist(set, SONGS);
  assert.deepEqual(plain(r.map(e => e.songKey)), ["autumn", "bossa", "fly2", "fly1", "misty"]);
  assert.deepEqual(plain(r.map(e => e.warning)), [null, null, null, null, null]);
});

test("two songs share a title and the entry gives no artist: the first is used, with a warning", () => {
  const r = resolveSetlist(parseSetlistText("Setlist: S\n\nFly Me to the Moon"), SONGS);
  assert.equal(r[0].songKey, "fly1");
  assert.match(r[0].warning, /More than one song is titled "Fly Me to the Moon"/);
});

test("a title that matches no song keeps its line, has no song, and warns", () => {
  const r = resolveSetlist(parseSetlistText("Setlist: S\n\nAutumn Leaves\nNo Such Song\nMisty"), SONGS);
  assert.equal(r.length, 3);
  assert.equal(r[1].songKey, null);
  assert.match(r[1].warning, /No song named "No Such Song"/);
});

test("Next/Prev skip unmatched entries and stop at either end", () => {
  const r = resolveSetlist(parseSetlistText("Setlist: S\n\nAutumn Leaves\nNope\nMisty\nNope 2"), SONGS);
  assert.equal(stepSetlist(r, 0, 1), 2);
  assert.equal(stepSetlist(r, 2, -1), 0);
  assert.equal(stepSetlist(r, 0, -1), null);
  assert.equal(stepSetlist(r, 2, 1), null); // only an unmatched entry is left after it
});

test("a set is saved and found under its name, never as a song (and a song never as a set)", () => {
  assert.deepEqual(plain(parseSongHeaderTitleArtist(EXAMPLE)), { title: "Friday gig", artist: "", setlist: true });
  const song = "Title: Friday gig\nArtist:\n\nVerse:\nC | G";
  assert.equal(driveBlockMatches(EXAMPLE, "Friday gig", "", true), true);
  assert.equal(driveBlockMatches(EXAMPLE, "Friday gig", "", false), false);
  assert.equal(driveBlockMatches(song, "Friday gig", "", true), false);
  assert.equal(driveBlockMatches(song, "Friday gig", "", false), true);
});

test("a set travels in the songs file: it splits out of the \\n---\\n blocks", () => {
  const file = `Title: A\nArtist: x\n\nV:\nC | G\n---\n${EXAMPLE}\n---\nTitle: B\n\nV:\nF | G\n`;
  const blocks = splitDriveBlocks(file);
  assert.equal(blocks.length, 3);
  assert.deepEqual(plain(blocks.map(isSetlistBlock)), [false, true, false]);
});

test("the public songs file's demo set parses cleanly and finds all its songs", () => {
  const raw = fs.readFileSync(path.join(__dirname, "..", "songs-data.txt"), "utf8");
  const blocks = raw.split(/\n---\n/).filter(b => b.trim());
  const sets = blocks.filter(isSetlistBlock);
  assert.ok(sets.length >= 1, "songs-data.txt has a demo setlist");
  const songs = blocks.filter(b => !isSetlistBlock(b)).map(b => ({ key: b, ...parseSongHeaderTitleArtist(b) }));
  for (const text of sets) {
    const set = parseSetlistText(text);
    assert.ok(!set.error);
    assert.deepEqual(plain(set.warnings), []);
    for (const e of resolveSetlist(set, songs)) assert.ok(e.songKey, `${set.name}: ${e.text}: ${e.warning}`);
  }
});

// ---- swipe: deliberate, mostly horizontal, at least a third of the width ----
const swipe = (o) => swipeDecision({ dx: 0, dy: 0, width: 375, startedInScroller: false, blocked: false, ...o });

test("a long horizontal drag goes to the next song (left) or the previous (right)", () => {
  assert.equal(swipe({ dx: -200, dy: 10 }), 1);
  assert.equal(swipe({ dx: 200, dy: -10 }), -1);
});

test("a short drag (under a third of the width) is ignored", () => {
  assert.equal(swipe({ dx: -120 }), 0); // 375 / 3 = 125
  assert.equal(swipe({ dx: -125 }), 1);
});

test("a mostly vertical drag (a scroll) is ignored", () => {
  assert.equal(swipe({ dx: -200, dy: 150 }), 0);
  assert.equal(swipe({ dx: -200, dy: 100 }), 1);
});

test("a drag that starts on a horizontally scrolling area, or while the editor/popover is open, is ignored", () => {
  assert.equal(swipe({ dx: -300, startedInScroller: true }), 0);
  assert.equal(swipe({ dx: -300, blocked: true }), 0);
});

test("an unknown width never swipes", () => {
  assert.equal(swipe({ dx: -300, width: 0 }), 0);
});

// ---- static checks on the page (there is no browser in CI) ----
const html = fs.readFileSync(path.join(__dirname, "..", "progressions.html"), "utf8");
const css = fs.readFileSync(path.join(__dirname, "..", "style.css"), "utf8");

test("the set strip, drawer and Prev/Next exist in progressions.html, and the script only uses ids that do", () => {
  const ids = new Set([...html.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]));
  for (const id of ["setStrip", "setName", "setPos", "setDrawerBtn", "setDrawer", "setList", "setPrevBtn", "setNextBtn", "setExitBtn", "setEditBtn", "setDeleteBtn", "setNote", "newSetlistBtn"]) {
    assert.ok(ids.has(id), `#${id} is in the page`);
  }
  const wanted = new Set([...html.matchAll(/getElementById\(\s*"(set[A-Z]\w*|newSetlistBtn)"/g)].map(m => m[1]));
  assert.deepEqual([...wanted].filter(i => !ids.has(i)), []);
});

test("Prev/Next buttons are at least 56 px tall and sit at the bottom of the screen", () => {
  const rule = /\.set-nav button \{([^}]*)\}/.exec(css)[1];
  assert.match(rule, /min-height:\s*56px/);
  assert.match(/\.set-nav \{([^}]*)\}/.exec(css)[1], /position:\s*fixed[^}]*bottom:\s*0/s);
});

test("setlists never reach the song list: readSongBlocks routes them away before parseSongText", () => {
  const src = fs.readFileSync(path.join(__dirname, "..", "songs.js"), "utf8");
  const body = src.slice(src.indexOf("function readSongBlocks"));
  const at = body.indexOf("isSetlistBlock(text)");
  assert.ok(at > 0 && at < body.indexOf("parseSongText(text)"));
  assert.ok(html.slice(html.indexOf("async function loadSavedSongs")).includes("readSongBlocks("));
});
