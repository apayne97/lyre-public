// ADR 0032: the Setlist page. The row logic lives in songs.js (shared, no DOM); the page
// is checked statically, since there is no browser in CI.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { loadLyre, plain } = require("./helpers/load-lyre.js");
const {
  parseSongText, parseSetlistText, resolveSetlist, transposeSong, semitonesBetween, pitchClassOf, noteInfoFromName,
  setlistRowKey, formatRowKey, setlistStructure, setlistStructureItems, setlistShownSong, cycleSetlist, readSongBlocks, registerSong, viewModeFor,
} = loadLyre();

const root = path.join(__dirname, "..");
const read = (f) => fs.readFileSync(path.join(root, f), "utf8");
const pc = (name) => { const i = noteInfoFromName(name); return pitchClassOf(i.letter, i.acc); };

const AUTUMN = `Title: Autumn Leaves
Artist: Cannonball
Original Key: Am
BPM: 120
Structure: Intro, A, B, A, Coda

Intro:
| Am | Dm7 | G7 | Cmaj7

A:
| Am | Dm7 | G7 | Cmaj7

B:
| F | Bm7b5 | E7 | Am

Coda:
| Am`;
const BOSSA = `Title: Blue Bossa
Artist: Kenny Dorham
Time: 3/4

A:
| Cm | Fm7 | Dm7b5 | G7

Drill:
-[Tag] rehearsal
| Cm | Cm

B:
| Ebm | Ab7`;
const NOKEY = "Title: Words Only\nArtist: X\n\nA:\n> just lyrics";
const SET = `Setlist: Friday gig
DefaultView: Live

Autumn Leaves | Gm | capo 2
Blue Bossa | Cm
Blue Bossa | F# | tritone
Words Only | Bb
Autumn Leaves
Missing Song | D`;

const songs = () => [AUTUMN, BOSSA, NOKEY].map(parseSongText);

test("the key shown for each entry is the key the song's own transpose ends up in", () => {
  const set = parseSetlistText(SET);
  const parsed = songs();
  const entries = resolveSetlist(set, parsed.map((p, i) => ({ key: String(i), title: p.title, artist: p.artist })));
  for (const e of entries) {
    if (!e.songKey) continue;
    const song = parsed[Number(e.songKey)];
    const k = setlistRowKey(song, e);
    if (!e.key || !song.measures.some(m => m.some(ev => !ev.rest))) continue;
    assert.equal(k.played, e.key.text);
    // what the page tells Progressions to apply: the same semitone shift the song's own transpose uses
    assert.equal(k.semitones, semitonesBetween(song.originalKey, e.key.root));
    // and transposing the song by it lands on the key shown: the first chord's root is the song's key here
    const first = ev => ev.find(x => !x.rest).root;
    const moved = transposeSong(song, k.semitones, false);
    const rootOf = (s) => first(s.measures.find(m => m.some(x => !x.rest)));
    assert.equal(pc(rootOf(moved)), (pc(rootOf(song)) + k.semitones) % 12);
    // the signed shift shown and the 0..11 shift are the same movement
    if (k.shift) assert.equal(((k.shift % 12) + 12) % 12, k.semitones);
    else assert.equal(k.semitones, 0);
  }
});

test("the key text: played key alone, or played key with own key and signed shift", () => {
  const [autumn, bossa, nokey] = songs();
  const entry = (text) => parseSetlistText(`Setlist: S\n\nX | ${text}`).entries[0];
  assert.equal(formatRowKey(setlistRowKey(autumn, entry("Gm"))), "Am -2\u2192 Gm");
  assert.equal(formatRowKey(setlistRowKey(autumn, entry("Cm"))), "Am +3\u2192 Cm");
  assert.equal(formatRowKey(setlistRowKey(autumn, entry("Am"))), "Am");
  assert.equal(formatRowKey(setlistRowKey(bossa, entry("F#"))), "C +6\u2192 F\u266F");
  assert.equal(formatRowKey(setlistRowKey(autumn, { key: null, note: null })), "Am");
  assert.equal(formatRowKey(setlistRowKey(nokey, { key: null, note: null })), "–");
  assert.equal(formatRowKey(setlistRowKey(nokey, entry("Bb"))), "B\u266D");
});

test("with no entry key the song's own opening key (Transposed Key: if set) is shown", () => {
  const s = parseSongText("Title: T\nArtist: A\nOriginal Key: C\nTransposed Key: D\n\nA:\n| C | G");
  assert.equal(setlistRowKey(s, null).played, "D");
  assert.equal(formatRowKey(setlistRowKey(s, null)), "C +2\u2192 D"); // the song-level key shows as a move too
});

test("structure: the Structure: header, or the section names in file order", () => {
  const [autumn, bossa] = songs();
  assert.deepEqual(plain(setlistStructure(autumn, "rehearsal")), ["I", "A1", "B", "A2", "C"]);
  assert.deepEqual(plain(setlistStructure(bossa, "rehearsal")), ["A", "D", "B"]);
});

test("structure follows the mode: Live leaves out rehearsal sections, Rehearsal leaves out live ones", () => {
  const [, bossa] = songs();
  assert.deepEqual(plain(setlistStructure(bossa, "live")), ["A", "B"]);
  const withHeader = parseSongText("Title: T\nArtist: A\nStructure: A, Drill, B, Show\n\nA:\n| C\n\nDrill:\n-[Tag] rehearsal\n| D\n\nB:\n| E\n\nShow:\n-[Tag] live\n| F");
  assert.deepEqual(plain(setlistStructure(withHeader, "live")), ["A", "B", "S"]);
  assert.deepEqual(plain(setlistStructure(withHeader, "rehearsal")), ["A", "D", "B"]);
});

test("a song's mode: saved, else the set's DefaultView, else the song's, else Rehearsal", () => {
  assert.equal(viewModeFor("none", { defaultView: "live" }, "rehearsal"), "rehearsal");
  assert.equal(viewModeFor("none", { defaultView: "live", defaultViewSet: true }, null), "live");
  assert.equal(viewModeFor("none", { defaultView: "rehearsal" }, null), "rehearsal"); // no header: not a choice
  assert.equal(viewModeFor("none", {}, null), "rehearsal");
  assert.equal(viewModeFor("none", undefined, "live"), "live");
});

test("readSongBlocks sorts songs, setlists and unreadable blocks; registerSong merges a repeated Title+Artist", () => {
  const registry = {};
  const r = readSongBlocks([AUTUMN, SET, "Setlist:\n\nA", "Title: Bad\nArtist: B\n\nV:\n| C | G | ("], (p) => { registerSong(registry, p); });
  assert.deepEqual(Object.keys(plain(r.setlists)), ["friday gig"]);
  assert.equal(r.errors.length >= 1, true);
  assert.deepEqual(Object.values(registry).map(s => s.title), ["Autumn Leaves"]);
  const again = parseSongText(AUTUMN.replace("BPM: 120", "BPM: 90"));
  const key = registerSong(registry, again);
  assert.equal(Object.keys(registry).length, 1);
  assert.equal(registry[key].bpm, 90);
});

test("setlist.html: its ids exist, it loads the shared scripts, and no loading code is copied into it", () => {
  const html = read("setlist.html");
  const ids = new Set([...html.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]));
  const wanted = [...html.matchAll(/getElementById\(\s*"([^"]+)"/g)].map(m => m[1]);
  assert.deepEqual(wanted.filter(i => !ids.has(i)), []);
  for (const f of ["songs.js", "songsource.js", "drive.js", "localfile.js", "theme.js"]) assert.ok(html.includes(`<script src="${f}">`), f);
  for (const dup of ["function parseSetlistText", "function loadSongsFromDrive", "function activeSource", "fetch(\"songs-data.txt\")", "function resolveSetlist"]) {
    assert.ok(!html.includes(dup), `${dup} is copied into setlist.html`);
  }
  // read-only: no write paths
  for (const w of ["saveSongToDrive", "deleteSongFromDrive", "createWritable", "method: \"POST\"", "method: \"DELETE\""]) assert.ok(!html.includes(w), w);
  // the 0025 control and the options bar
  assert.match(html, /data-view="rehearsal"/);
  assert.match(html, /data-view="live"/);
  assert.ok(!html.includes("slOptions"), "the View options dropdown is gone (ADR 0033)");
  for (const n of [1, 2, 3, 4, 5]) assert.ok(html.includes(`data-level="${n}"`), `level ${n}`);
});

test("the level is kept on the device and never written to the songs file; defaults per ADR 0033", () => {
  const html = read("setlist.html");
  assert.match(html, /prefSet\("SetlistLevel", opts\.level\)/); // session memory; only the Settings page writes the file (ADR 0037)
  assert.ok(!/storeSave/.test(html.slice(html.indexOf("function saveOpts"), html.indexOf("function saveOpts") + 120)));
  assert.match(html, /cols: \{ key: true, structure: true, notes: true, bpm: false, time: false, artist: false \}, level: 3 \}/);
});

test("a row's title opens that song on this page; an unmatched title is not a link", () => {
  const html = read("setlist.html");
  assert.match(html, /title\.href = `setlist\.html#set=\$\{encodeURIComponent\(rec\.set\.name\)\}`/);
  assert.match(html, /createElement\(song \? "a" : "span"\)/);
  assert.ok(!html.includes("progressions.html#set="));
  assert.ok(!read("progressions.html").includes("openSetFromHash"));
});

test("every page links to the Setlist page, and Progressions loads the shared scripts instead of its own copies", () => {
  for (const f of ["theory.html", "progressions.html", "setlist.html"]) assert.ok(read(f).includes('href="setlist.html"'), f);
  const prog = read("progressions.html");
  assert.ok(prog.includes('<script src="songsource.js">'));
  for (const gone of ["function activeSource", "function sourceNeedsReconnect", "function slugFor", "function sameSong", "function storedViewMode", "let driveFileId", "let localFileHandle"]) {
    assert.ok(!prog.includes(gone), `${gone} is still copied in progressions.html`);
  }
});

test("the stylesheet has the phone layout, 44 px targets and a print style for the Setlist page", () => {
  const css = read("style.css");
  assert.match(css, /@media print[\s\S]*\.sl-row/);
  assert.match(css, /\.sl-note \{[^}]*min-height: 44px/);
  assert.match(css, /\.sl-title \{[^}]*min-height: 44px/);
});

test("a minor key name (Am, Cm) is read as its root, not as a flat", () => {
  assert.deepEqual(plain(noteInfoFromName("Am")), { letter: "A", acc: 0 });
  assert.deepEqual(plain(noteInfoFromName("Bbm")), { letter: "B", acc: -1 });
  assert.deepEqual(plain(noteInfoFromName("F#m")), { letter: "F", acc: 1 });
});

test("ADR 0033: structure is shown with the nav's abbreviations; levels 1-5 are on the page", () => {
  const [autumn] = songs();
  assert.deepEqual(plain(setlistStructureItems(autumn, "rehearsal").map(o => [o.name, o.label])),
    [["Intro", "I"], ["A", "A1"], ["B", "B"], ["A", "A2"], ["Coda", "C"]]);
  const html = read("setlist.html");
  assert.match(html, /data-level="5"/);
  assert.ok(!/data-level="5"[^>]*disabled/.test(html));
  assert.match(html, /an old saved Compact \/ Roomy maps to level 2 \/ 3/);
});

test("level 5 draws the entry as Progressions would: the entry's key, then the mode", () => {
  const [autumn, bossa] = songs();
  const entry = (text) => parseSetlistText(`Setlist: S\n\nX | ${text}`).entries[0];
  const rootOf = (s) => s.measures.find(m => m.some(x => !x.rest)).find(x => !x.rest).root;
  assert.equal(pc(rootOf(setlistShownSong(autumn, entry("Gm"), "rehearsal"))), pc("G"));
  assert.equal(rootOf(setlistShownSong(bossa, entry("F#"), "rehearsal")), "F#"); // sharp target: sharp spelling
  assert.equal(rootOf(setlistShownSong(bossa, entry("Gb"), "rehearsal")), "F#"); // Progressions' key circle spells it F#
  assert.equal(rootOf(setlistShownSong(autumn, { key: null }, "rehearsal")), "A"); // no entry key: untouched
  assert.deepEqual(plain(setlistShownSong(bossa, entry("Cm"), "live").sections.map(s => s.name)), ["A", "B"]);
});

test("chart.js holds the chart code and both pages load it; Progressions no longer defines it", () => {
  const chart = read("chart.js");
  for (const f of ["function renderLeadsheet", "function renderStructureNav", "function buildChordEventEl", "function getWrapBars"]) assert.ok(chart.includes(f), f);
  for (const page of ["progressions.html", "setlist.html"]) assert.ok(read(page).includes('<script src="chart.js">'), page);
  for (const f of ["function renderLeadsheet", "function renderStructureNav", "function buildChordEventEl", "function getWrapBars"]) assert.ok(!read("progressions.html").includes(f), f);
  assert.ok(!read("setlist.html").includes("function renderLeadsheet"));
});

test("Prev / Next cycle through the matched entries and wrap round; unmatched ones are skipped", () => {
  const e = (k) => ({ songKey: k });
  const list = [e("a"), e(null), e("c"), e("d")];
  assert.equal(cycleSetlist(list, 0, 1), 2);
  assert.equal(cycleSetlist(list, 3, 1), 0); // wraps to the first
  assert.equal(cycleSetlist(list, 0, -1), 3); // and back to the last
  assert.equal(cycleSetlist(list, 2, -1), 0); // skips the unmatched one
  assert.equal(cycleSetlist(list, null, 1), 0);
  assert.equal(cycleSetlist(list, null, -1), 3);
  assert.equal(cycleSetlist([e(null)], 0, 1), null);
  assert.equal(cycleSetlist([], null, 1), null);
});

test("the setlist editor dialog has form controls and a text toggle (ADR 0034)", () => {
  const html = require("node:fs").readFileSync(require("node:path").join(__dirname, "..", "setlist.html"), "utf8");
  for (const id of ["setEditor", "sfName", "sfView", "sfSongs", "sfAddSel", "setEditorText", "setEditorMode", "setEditorSave", "setEditorDelete"]) {
    assert.match(html, new RegExp(`id="${id}"`), id);
  }
});

test("level 5 plays the chart with the shared playback.js and has Play, metronome and BPM", () => {
  const fs = require("node:fs"), path = require("node:path");
  const read = (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
  const setlist = read("setlist.html"), prog = read("progressions.html"), playback = read("playback.js");
  for (const html of [setlist, prog]) assert.match(html, /<script src="playback\.js">/);
  for (const id of ["playBtn", "metronome", "bpm", "bpmLabel"]) assert.match(setlist, new RegExp(`id="${id}"`), id);
  assert.match(playback, /function playProgression\(/);
  assert.match(playback, /function startPlayback\(/);
  assert.doesNotMatch(prog, /function playProgression\(/); // one copy, shared
});

test("the Rehearsal | Live section pills are Progressions-only", () => {
  const fs = require("node:fs"), path = require("node:path");
  const read = (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
  assert.match(read("progressions.html"), /window\.pickSectionView = async/);
  assert.doesNotMatch(read("setlist.html"), /pickSectionView/); // chart.js draws pills only where this exists
});

test("the notation size slider is on Progressions only; the Setlist page follows its saved value", () => {
  const fs = require("node:fs"), path = require("node:path");
  const read = (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
  assert.match(read("progressions.html"), /id="notationZoom"/);
  assert.doesNotMatch(read("setlist.html"), /id="notationZoom"/);
  assert.match(read("chart.js"), /NOTATION_ZOOM_KEY/);
});

test("Progressions' toolbar and transport are sticky, and level 5's transport sits in the sticky header", () => {
  const fs = require("node:fs"), path = require("node:path");
  const read = (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
  const css = read("style.css");
  assert.match(css, /\.prog-toolbar \{ position: sticky/);
  assert.match(css, /main > \.chord-name \{ position: sticky/);
  const setlist = read("setlist.html");
  assert.ok(setlist.indexOf('id="slTransport"') > setlist.indexOf('class="sl-sticky"') && setlist.indexOf('id="slTransport"') < setlist.indexOf('id="slWarning"'));
});

test("the set outline sticks below the sticky header", () => {
  const fs = require("node:fs"), path = require("node:path");
  assert.match(fs.readFileSync(path.join(__dirname, "..", "style.css"), "utf8"), /\.sl-outline \{[^}]*position: sticky; top: calc\(var\(--sl-sticky-top/);
  assert.match(fs.readFileSync(path.join(__dirname, "..", "setlist.html"), "utf8"), /--sl-sticky-top/);
});
