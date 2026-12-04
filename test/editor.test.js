// ADR 0024: the pure text helpers behind the song editor (header writing, outline,
// highlighting, Copy rhythm, wrap, section transforms) and the Wrap: header.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { loadLyre, plain } = require("./helpers/load-lyre.js");
const {
  parseSongText, setSongHeader, readSongHeader, resolveWrap, parseWrapSetting, songOutline,
  highlightSongText, copyRhythmLines, wrapNotationLines, SECTION_TEMPLATES, transformSection,
  applySettingsToText, addMissingHeaders, editorIsDirty, migrateNotesTag,
} = loadLyre();

const voices = (text, block = 0) => plain(parseSongText(text).notationBlocks[block].voices);
const song = (body) => `Title: T\nBeats: 4\n\nMelody:\n${body}`;

test("Wrap: header reads a number, off, and warns on junk", () => {
  assert.equal(parseSongText("Title: T\nWrap: 4\n\nV:\nC | F").wrap, 4);
  assert.equal(parseSongText("Title: T\nWrap: off\n\nV:\nC | F").wrap, 0);
  assert.equal(parseSongText("Title: T\nWrap: 0\n\nV:\nC | F").wrap, 0);
  assert.equal(parseSongText("Title: T\n\nV:\nC | F").wrap, null);
  const bad = parseSongText("Title: T\nWrap: lots\n\nV:\nC | F");
  assert.equal(bad.wrap, null);
  assert.match(bad.warnings.join(" "), /Wrap: couldn't read "lots"/);
});

test("saved Wrap resolves: device, then header, then old global, then off", () => {
  assert.equal(resolveWrap(8, 4, 6), 8);
  assert.equal(resolveWrap(0, 4, 6), 0); // a device "off" still wins
  assert.equal(resolveWrap(null, 4, 6), 4);
  assert.equal(resolveWrap(null, null, 6), 6);
  assert.equal(resolveWrap(null, null, null), 0);
  assert.equal(parseWrapSetting("off"), 0);
  assert.equal(parseWrapSetting("5"), 5);
  assert.equal(parseWrapSetting("x"), null);
});

test("setSongHeader replaces, inserts after the header block, or goes at the top", () => {
  assert.equal(setSongHeader("Title: A\nBPM: 90\n\nV:\nC", "BPM", 120), "Title: A\nBPM: 120\n\nV:\nC");
  assert.equal(setSongHeader("Title: A\nBPM: 90\n\nV:\nC", "Wrap", 4), "Title: A\nBPM: 90\nWrap: 4\n\nV:\nC");
  // a multi-line Notes: header counts as part of the block
  assert.equal(setSongHeader("Title: A\nNotes: x\n  more\n\nV:\nC", "Wrap", "off"), "Title: A\nNotes: x\n  more\nWrap: off\n\nV:\nC");
  // no header block: after Title when it is first, else at the top
  assert.equal(setSongHeader("Title: A\nV:\nC | F", "Wrap", 4), "Title: A\nWrap: 4\n\nV:\nC | F");
  assert.equal(setSongHeader("V:\nC | F", "BPM", 100), "BPM: 100\n\nV:\nC | F");
  assert.equal(readSongHeader("Title: A\nbpm: 90\n\nV:\nC", "BPM"), "90");
  assert.equal(readSongHeader("Title: A\n\nV:\nC", "BPM"), null);
  // the result still parses with the new header read
  assert.equal(parseSongText(setSongHeader("Title: A\nV:\nC | F", "Wrap", 4)).wrap, 4);
});

test("outline lists section headings, not headers, bars, lyrics or notation lines", () => {
  const text = "Title: A\nBeatWidth:\nScales:\n\nVerse:\nC | F\n> la:\n\nMelody:\n-[Notation] C4\n";
  const o = songOutline(text);
  assert.deepEqual(plain(o.map(x => x.name)), ["Verse", "Melody"]);
  assert.equal(text.slice(o[1].start, o[1].start + 7), "Melody:");
});

test("highlight keeps the text exactly, escaped, with bars and lengths marked", () => {
  const text = "Title: A & B\n\nVerse:\n-[Notation] C4:8@1 D4 | E4 <x>\n> la | la\n";
  const html = highlightSongText(text);
  const stripped = html.replace(/<span [^>]*>/g, "").replace(/<\/span>/g, "")
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
  assert.equal(stripped, text + " "); // + the filler for the empty last line
  assert.match(html, /hl-sect">Verse:/);
  assert.match(html, /hl-tag">-\[Notation\]/);
  assert.match(html, /hl-dur">:8</);
  assert.match(html, /hl-b0/);
  assert.match(html, /hl-b1/);
  assert.match(html, /&lt;x&gt;/);
  // lyric lines shade by their own bar split
  assert.match(html, /^&gt;<span class="hl-b0"> la /m);
});

test("bars are numbered per line (restarting each line), lyric lines get no numbers", () => {
  const html = highlightSongText("Title: A\n\nVerse:\nC | F | G\nD | E\n> | la | la\n");
  assert.deepEqual([...html.matchAll(/data-n="(\d+)"/g)].map(m => m[1]), ["1", "2", "3", "1", "2"]);
});

test("highlighting a long song reuses cached lines", () => {
  const text = Array.from({ length: 400 }, () => "C | F | G | C").join("\n");
  const cache = new Map();
  const a = highlightSongText(text, cache);
  assert.ok(cache.size > 0 && cache.size < 5);
  assert.equal(highlightSongText(text, cache), a);
});

test("Copy rhythm: the copied pins, put over the pitches, land every note where it was", () => {
  const cases = [
    { notes: ["-[Notation] C4@1.1 D4 E4 F4 | G4@2 A4@4"], pitches: "C4 D4 E4 F4 G4 A4" },
    { notes: ["-[Notation] (C4@1.1 D4@1.2 E4@1.3) F4@2 R@3 G4@4 | A4"], pitches: "C4 D4 E4 F4 R G4 A4" },
    { notes: ["-[Notation] [C4,E4]@1 [Dm7]@2.3 G4@4 | C5@3"], pitches: "[C4,E4] [Dm7] G4 C5" },
    { notes: ["-[Notation] C4 D4 E4 F4", "  | G4 A4 B4 C5"], pitches: "C4 D4 E4 F4 G4 A4 B4 C5" },
  ];
  for (const c of cases) {
    const r = copyRhythmLines(c.notes, 4);
    assert.ok(r.lines, JSON.stringify(r));
    assert.match(r.lines[0], /^-\[Rhythm\] /);
    const where = (ev) => plain(ev.filter(e => e.pitches || e.chordSymbol).map(e => e.pos));
    const paired = voices(song(`${r.lines.join("\n")}\n-[Notation] ${c.pitches}`));
    const direct = voices(song(c.notes.join("\n")));
    assert.deepEqual(where(paired[paired.length - 1]), where(direct[0]), c.notes.join(" / "));
  }
});

test("Copy rhythm: lengths are written unless lengths:false; ties are one slot; gap rests are not written", () => {
  assert.equal(copyRhythmLines(["-[Notation] C4@1-C4@3 D4@3"], 4, { lengths: false }).lines[0], "-[Rhythm] @1 @3");
  assert.equal(copyRhythmLines(["-[Notation] C4:8@1.1 D4 | G4:4 A4"], 4, { lengths: false }).lines[0], "-[Rhythm] @1 @1.3 | @1 @2");
  assert.equal(copyRhythmLines(["-[Notation] C4:8@1.1 D4 | G4:4 A4"], 4, { lengths: true }).lines[0], "-[Rhythm] :8@1 @1.3 | :4@1 @2");
  assert.equal(copyRhythmLines(["-[Notation] C4@1 D4@4"], 4, { lengths: false }).lines[0], "-[Rhythm] @1 @4");
  const cont = copyRhythmLines(["-[Notation] C4 D4 E4 F4", "  | G4 A4 B4 C5"], 4).lines;
  assert.equal(cont.length, 2);
  assert.match(cont[1], /^ {2}\| /);
});

test("Copy rhythm refuses other tags and repeat signs", () => {
  assert.match(copyRhythmLines(["-[Chords] C | G"], 4).error, /-\[Notation\]/);
  assert.match(copyRhythmLines(["-[Notation] |: C4 D4 :|x2"], 4).error, /repeat/);
});

test("wrap at N bars uses the indented continuation form and parses the same", () => {
  const one = "-[Notation] C4 D4 | E4 F4 | G4 A4 | B4 C5 | D5 E5";
  const r = wrapNotationLines([one], 2);
  assert.deepEqual(plain(r.lines), ["-[Notation] C4 D4 | E4 F4", "  | G4 A4 | B4 C5", "  | D5 E5"]);
  assert.deepEqual(voices(song(r.lines.join("\n"))), voices(song(one)));
  // re-wrapping an already wrapped line starts from the joined text
  assert.deepEqual(plain(wrapNotationLines(r.lines, 5).lines), [one]);
  assert.ok(wrapNotationLines([one], 0).error);
});

test("section templates parse without warnings", () => {
  for (const [k, t] of Object.entries(SECTION_TEMPLATES)) {
    const s = parseSongText(`Title: T\n\n${t.text}`);
    assert.equal(s.error, undefined, k);
    assert.deepEqual(plain(s.warnings), [], k);
  }
});

test("transpose a section moves chords and notes, only in that section", () => {
  const text = "Title: A\nBeats: 4\n\nVerse:\nC | F | G7\n\nMelody:\n-[Key] C\n-[Chords] C | F\n-[Notation] C4:8 D4 E4 F4 G4 B3 C4 D4 | R C5\n  | D5\n";
  const at = text.split("\n").indexOf("Melody:");
  const r = transformSection(text, at, "transpose", 2, false).text;
  assert.match(r, /^Verse:\nC \| F \| G7$/m); // untouched
  assert.match(r, /-\[Key\] D/);
  assert.match(r, /-\[Chords\] D \| G/);
  // notes: same music two semitones up
  const up = voices(r)[1], base = voices(text)[1];
  assert.equal(up.length, base.length);
  const pitchNum = (n) => n.pitches ? n.pitches[0].octave * 12 + { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[n.pitches[0].letter] + n.pitches[0].acc : null;
  base.forEach((n, i) => { if (n.pitches) assert.equal(pitchNum(up[i]), pitchNum(n) + 2); assert.equal(up[i].dur, n.dur); });
  // a section of chords transposes too
  const v = transformSection(text, 3, "transpose", -3, false).text;
  assert.match(v, /^A \| D \| E7$/m);
});

test("transpose keeps inherited octaves right when a note crosses an octave line", () => {
  const text = "Title: A\n\nM:\n-[Notation] B3 C D\n"; // B3 C3? no: bare notes inherit B3's octave
  const r = transformSection(text, 2, "transpose", 1, false).text;
  const base = voices(text)[0].flat ? voices(text)[0] : voices(text)[0];
  const up = voices(r)[0];
  const num = n => n.pitches[0].octave * 12 + { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[n.pitches[0].letter] + n.pitches[0].acc;
  assert.deepEqual(up.filter(n => n.pitches).map(num), base.filter(n => n.pitches).map(n => num(n) + 1));
});

test("change octave shifts every note of the section and refuses to leave 0-9", () => {
  const text = "Title: A\n\nM:\n-[Notation] C4 D E [E4,G4] R | F5\n";
  const r = transformSection(text, 2, "octave", 1).text;
  assert.match(r, /-\[Notation\] C5 D E \[E5,G5\] R \| F6/);
  assert.ok(transformSection("Title: A\n\nM:\n-[Notation] C9", 2, "octave", 1).error);
});

test("clean drops octave digits and note lengths the parser infers anyway", () => {
  const text = "Title: A\n\nM:\n-[Notation] C4:8 D4:8 E4:8 F4:4 G4:4 | A4:4 B4:4 C5:4\n  | D5:4 C4:4\n";
  const r = transformSection(text, 2, "clean").text;
  assert.equal(r, "Title: A\n\nM:\n-[Notation] C4:8 D E F:4 G | A B C5\n  | D C4\n");
  assert.deepEqual(voices(r), voices(text));
});

test("the textarea and its mirror share one layout rule (ADR 0024)", () => {
  const css = fs.readFileSync(path.join(__dirname, "..", "style.css"), "utf8");
  const rule = /\.editor-layer\s*\{([^}]*)\}/.exec(css);
  assert.ok(rule, ".editor-layer rule missing");
  for (const prop of ["font-family", "font-size", "line-height", "letter-spacing", "padding", "border", "tab-size", "white-space", "overflow-wrap"]) {
    assert.ok(new RegExp(`(^|[\\s;])${prop}\\s*:`).test(rule[1]), `.editor-layer must set ${prop}`);
  }
  // the overlay makes the textarea's own text transparent but keeps the caret
  assert.match(css, /-webkit-text-fill-color:\s*transparent/);
  assert.match(css, /caret-color:/);
  const html = fs.readFileSync(path.join(__dirname, "..", "progressions.html"), "utf8");
  assert.match(html, /<pre class="editor-layer editor-mirror" id="songMirror"/);
  assert.match(html, /<textarea id="songText" class="editor-layer"/);
});

test("the editor script only looks up ids the page has", () => {
  const html = fs.readFileSync(path.join(__dirname, "..", "progressions.html"), "utf8");
  const ids = new Set([...html.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]));
  const fn = html.slice(html.indexOf("function initSongEditor"), html.indexOf("async function init()"));
  const missing = [...fn.matchAll(/getElementById\("([^"]+)"\)/g)].map(m => m[1]).filter(i => !ids.has(i));
  assert.deepEqual(missing, []);
});

test("applySettingsToText writes only the settings that differ from the headers", () => {
  const text = "Title: A\nBPM: 90\nWrap: 4\n\nV:\nC";
  const r = applySettingsToText(text, { BPM: "90", Wrap: "4", LyricSize: "20", DefaultView: "live", "Transposed Key": null });
  assert.deepEqual(plain(r.changed), ["LyricSize", "DefaultView"]);
  assert.equal(r.text, "Title: A\nBPM: 90\nWrap: 4\nLyricSize: 20\nDefaultView: live\n\nV:\nC");
  assert.equal(applySettingsToText(text, { Wrap: "off" }).text, "Title: A\nBPM: 90\nWrap: off\n\nV:\nC");
  assert.deepEqual(plain(applySettingsToText(text, { Wrap: "4", BPM: 90 }).changed), []); // number vs text, same value
});

test("addMissingHeaders adds only the absent header lines, in template order", () => {
  const r = addMissingHeaders("Title: A\nBPM: 90\n\nV:\nC");
  assert.deepEqual(plain(r.added), ["Artist", "Original Key", "Beats"]);
  assert.equal(r.text, "Title: A\nArtist:\nOriginal Key: C\nBeats: 4\nBPM: 90\n\nV:\nC");
  assert.deepEqual(plain(addMissingHeaders(r.text).added), []);
  const bare = addMissingHeaders("V:\nC | F");
  assert.equal(bare.added.length, 5);
  assert.equal(parseSongText(bare.text).error, undefined);
  assert.equal(addMissingHeaders("").text.split("\n")[0], "Title:");
});

test("editorIsDirty compares the text with the last loaded or saved text", () => {
  assert.equal(editorIsDirty("a\nb", "a\nb"), false);
  assert.equal(editorIsDirty("a\r\nb", "a\nb"), false);
  assert.equal(editorIsDirty("a\nb ", "a\nb"), true);
});

test("the editor has no duplicate view controls and offers Save & Continue", () => {
  const html = fs.readFileSync(path.join(__dirname, "..", "progressions.html"), "utf8");
  assert.ok(!/id="vs(Bpm|BeatWidth|LyricSize|Wrap)"/.test(html));
  assert.ok(!html.includes("vs-write"));
  assert.match(html, /id="saveSongBtn"[^>]*>Save &amp; Continue/);
  assert.match(html, /id="saveSettingsBtn"/);
  assert.match(html, /id="editorDirty"/);
});

test("every Add... dialog entry parses cleanly in its place", () => {
  const { ADD_ENTRIES } = loadLyre();
  assert.ok(ADD_ENTRIES.length >= 10);
  for (const e of ADD_ENTRIES) {
    assert.ok(e.label && e.what && e.example, e.id);
    let text;
    if (e.kind === "header") text = `${e.example}\n\nVerse:\nC | F | G | C`;
    else if (e.kind === "section") text = `Title: T\nBeats: 4\n\nVerse:\nC | F\n\n${e.example}`;
    else if (e.id === "chordsLine" || e.id === "notes" || e.id === "rhythm") text = song(`-[Chords] C | F | G | C\n${e.example}`);
    else if (e.id === "perc") text = song(e.example);
    else text = song(`${e.example}\n-[Chords] C | F | G | C\n-[Notation] C4 D4 E4 F4 | G4 F4 E4 D4`);
    const r = parseSongText(text);
    assert.equal(r.error, undefined, `${e.id}: ${r.error}`);
    assert.deepEqual(plain(r.warnings || []), [], `${e.id}: ${(r.warnings || []).join(" ")}`);
  }
});

test("-[Notes] is deprecated: it still reads, with a warning, and -[Notation] reads the same", () => {
  const body = "Chords:\n-[Chords] C | F\n";
  const a = parseSongText(song("-[Notation] C4 D4 E4 F4 | G4 F4 E4 D4"));
  const b = parseSongText(song("-[Notes] C4 D4 E4 F4 | G4 F4 E4 D4"));
  assert.deepEqual(plain(a.warnings || []), []);
  assert.equal(plain(b.warnings).length, 1);
  assert.match(b.warnings[0], /"-\[Notes\]" is the old name.*"-\[Notation\]"/);
  assert.deepEqual(plain(a.notationBlocks), plain(b.notationBlocks));
  assert.match(copyRhythmLines(["-[Notes] C4 D4"], 4).lines[0], /^-\[Rhythm\]/); // editor tools still work on the old name
});

test("migrateNotesTag renames only -[Notes] lines, not the Notes: header", () => {
  const t = "Title: A\nNotes: keep me\n\nM:\n-[Notes] C4 D4\n  | E4 F4\n-[Chords] C | F\n-[notes] G4\n";
  const r = migrateNotesTag(t);
  assert.equal(r.count, 2);
  assert.equal(r.text, "Title: A\nNotes: keep me\n\nM:\n-[Notation] C4 D4\n  | E4 F4\n-[Chords] C | F\n-[Notation] G4\n");
  assert.equal(migrateNotesTag(r.text).count, 0);
});
