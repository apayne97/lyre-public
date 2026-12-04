// ADR 0025: Rehearsal and Live views. A line tagged (rehearsal) or (live), or a
// section tagged -[Tag], is hidden in the other mode.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { loadLyre, plain } = require("./helpers/load-lyre.js");
const { parseSongText, songForView, warningsForView } = loadLyre();

const deq = (a, b) => assert.deepEqual(plain(a), b);
const song = body => parseSongText(`Title: T\nArtist: A\n\n${body}`);
const lyricsOf = (s, sec = 0, row = 0) => s.sections[sec].rows[row].lyrics.map(l => ({ text: l.text, variant: l.variant, view: l.view || null }));

test("a lyric line takes (rehearsal) or (live), case-insensitive, and the tag is not part of the text", () => {
  const s = song("V:\nC | G\n> (Live) hello\n> (REHEARSAL) there\n> always");
  deq(lyricsOf(s), [
    { text: "hello", variant: null, view: "live" },
    { text: "there", variant: null, view: "rehearsal" },
    { text: "always", variant: null, view: null },
  ]);
});

test("a view tag and an occurrence tag work together, either order", () => {
  const s = song("V:\nC | G\n> (V1) (live) one\n> (live) (V2) two");
  deq(lyricsOf(s), [
    { text: "one", variant: "V1", view: "live" },
    { text: "two", variant: "V2", view: "live" },
  ]);
});

test("only the exact words count: (lively), (live music) and a stray (live) later are lyrics", () => {
  const s = song("V:\nC | G\n> (lively) a\n> (live music) b\n> c (live) d");
  deq(lyricsOf(s).map(l => [l.text, l.view]), [["a", null], ["(live music) b", null], ["c (live) d", null]]);
});

test("a backslash writes the words: \\(live) is sung, not a tag", () => {
  const s = song("V:\nC | G\n> \\(live) we are Lyre\n> \\(rehearsal) too");
  deq(lyricsOf(s).map(l => [l.text, l.view]), [["(live) we are Lyre", null], ["(rehearsal) too", null]]);
});

test("rehearsal and live are never occurrence labels", () => {
  const s = song("V:\nC | G\n> (live) x");
  assert.equal(s.sections[0].rows[0].lyrics[0].variant, null);
});

test("a hidden lyric does not shift (V1) slots: they are fixed at parse time", () => {
  const text = "V:\n|: C | G :|x2\n> (V1) (live) first pass\n> (V1) second pass";
  const s = song(text);
  const lyrics = s.sections[0].rows[0].lyrics;
  deq(lyrics.map(l => [l.text, l.pass]), [["first pass", 0], ["second pass", 1]]);
  const rehearsal = songForView(s, "rehearsal"), live = songForView(s, "live");
  deq(rehearsal.sections[0].rows[0].lyrics.map(l => [l.text, l.pass]), [["second pass", 1]]); // the live line is hidden; the other keeps slot 1
  deq(live.sections[0].rows[0].lyrics.map(l => [l.text, l.pass]), [["first pass", 0], ["second pass", 1]]);
  const hid = songForView(song("V:\n|: C | G :|x2\n> (V1) (rehearsal) first pass\n> (V1) second pass"), "live");
  deq(hid.sections[0].rows[0].lyrics.map(l => [l.text, l.pass]), [["second pass", 1]]);
});

test("songForView drops lyric lines tagged for the other mode, and returns an untagged song as is", () => {
  const plain = song("V:\nC | G\n> hello");
  assert.equal(songForView(plain, "live"), plain);
  const s = song("V:\nC | G\n> (rehearsal) practice words\n> (live) stage words\n> both");
  deq(songForView(s, "live").sections[0].rows[0].lyrics.map(l => l.text), ["stage words", "both"]);
  deq(songForView(s, "rehearsal").sections[0].rows[0].lyrics.map(l => l.text), ["practice words", "both"]);
  assert.equal(s.sections[0].rows[0].lyrics.length, 3, "the parsed song is untouched");
});

const NOTES = "V:\n-[Chords] C | G\n-[Notation] (rehearsal) C4 D E F | G A B C5\n-[Notation] (live) C5 | G4\n-[Notation] C4 | C4";

test("a -[Notation] line takes a view tag; a legato group (D4 F4) is not a tag", () => {
  const s = song(NOTES);
  const b = s.notationBlocks[0];
  assert.equal(b.voices.length, 4); // the chord labels and three note lines
  deq(b.voiceViews, [null, "rehearsal", "live", null]);
  assert.equal(songForView(s, "live").notationBlocks[0].voices.length, 3);
  deq(songForView(s, "live").notationBlocks[0].voiceViews, [null, "live", null]);
  deq(songForView(s, "rehearsal").notationBlocks[0].voiceViews, [null, "rehearsal", null]);
  const legato = song("V:\n-[Chords] C\n-[Notation] (D4 F4) G4");
  assert.equal(legato.notationBlocks[0].voiceViews, undefined);
});

test("a [Rhythm] line keeps its group after a view tag", () => {
  const s = song("V:\n-[Chords] C | G\n-[Rhythm] (live) (@1.1 @2.1) | (@1.1 @2.1)\n-[Notation] (live) (C4 D4) | (G4 A4)");
  assert.equal(s.notationBlocks[0].voices.length, 2);
  deq(s.notationBlocks[0].voiceViews, [null, "live"]);
  deq(s.warnings, []);
});

test("a hidden voice is still parsed: an error in it fails the song in both modes", () => {
  const r = song("V:\n-[Chords] C\n-[Notation] (live) C4 H9");
  assert.ok(r.error);
});

test("a notation block with every voice hidden is dropped", () => {
  const s = song("V:\n-[Chords] C | G\n-[Notation] (rehearsal) C4 | D4");
  assert.equal(songForView(s, "live").notationBlocks.length, 1);
  const only = song("V:\n| C | G\nM:\n-[Notation] (rehearsal) C4 | D4");
  assert.equal(songForView(only, "live").notationBlocks.length, 0);
});

test("-[Tag] hides a whole section in the other mode: chart rows, staff and lyrics", () => {
  const s = song("Verse:\nC | G\n> la\n\nDrill:\n-[Tag] rehearsal\n-[Chords] Am | Dm\n-[Notation] A4 | D4\n> drill words\n\nOutro:\n| F | C");
  assert.equal(s.sections.find(x => x.name === "Drill").view, "rehearsal");
  const live = songForView(s, "live"), reh = songForView(s, "rehearsal");
  deq(live.sections.map(x => x.name), ["Verse", "Outro"]);
  assert.equal(live.notationBlocks.length, 0);
  deq(reh.sections.map(x => x.name), ["Verse", "Drill", "Outro"]);
  assert.equal(reh.notationBlocks.length, 1);
  assert.equal(live.measures.length, 4, "measures are rebuilt from the sections that remain");
  assert.equal(reh.measures.length, 6);
});

test("-[Tag] is accepted in a chart section and in a lyrics-only section, and is case-insensitive", () => {
  const s = song("A:\n-[Tag] LIVE\n| C | G\n\nB:\n-[tag] Rehearsal\n> only words\n\nC:\n| F");
  deq(s.warnings, []);
  deq(songForView(s, "live").sections.map(x => x.name), ["A", "C"]);
  assert.equal(songForView(s, "live").lyricsBlocks.length, 0);
  assert.equal(songForView(s, "rehearsal").lyricsBlocks.length, 1);
  deq(songForView(s, "rehearsal").sections.map(x => x.name), ["C"]);
});

test("-[Tag]: an unknown word, a contradiction and a second line each warn", () => {
  const unknown = song("A:\n-[Tag] practice\n| C");
  assert.ok(unknown.warnings.some(w => w.includes('"practice"')), unknown.warnings.join("|"));
  assert.equal(unknown.sections[0].view, undefined);
  const both = song("A:\n-[Tag] rehearsal live\n| C");
  assert.ok(both.warnings.some(w => /both rehearsal and live/.test(w)));
  assert.equal(both.sections[0].view, undefined);
  const twice = song("A:\n-[Tag] live\n-[Tag] rehearsal\n| C");
  assert.ok(twice.warnings.some(w => /twice/.test(w)));
  assert.equal(twice.sections[0].view, "live");
  const mixed = song("A:\n-[Tag] live bogus\n| C");
  assert.equal(mixed.sections[0].view, "live");
  assert.ok(mixed.warnings.some(w => w.includes('"bogus"')));
});

test("DefaultView: header, with a warning for anything else", () => {
  assert.equal(parseSongText("Title: T\nDefaultView: Live\n\nV:\n| C").defaultView, "live");
  assert.equal(parseSongText("Title: T\nDefaultView: rehearsal\n\nV:\n| C").defaultView, "rehearsal");
  assert.equal(parseSongText("Title: T\n\nV:\n| C").defaultView, "rehearsal");
  const blank = parseSongText("Title: T\nDefaultView:\n\nV:\n| C");
  assert.equal(blank.defaultView, "rehearsal");
  deq(blank.warnings, []);
  const bad = parseSongText("Title: T\nDefaultView: stage\n\nV:\n| C");
  assert.equal(bad.defaultView, "rehearsal");
  assert.ok(bad.warnings.some(w => w.includes('"stage"')));
});

test("Structure skips a section hidden in the mode, with a warning", () => {
  const s = parseSongText("Title: T\nStructure: Verse, Drill, Out\n\nVerse:\n| C\n\nDrill:\n-[Tag] rehearsal\n| G\n\nOut:\n| F");
  const live = songForView(s, "live");
  deq(live.structure.map(e => e.name), ["Verse", "Out"]);
  deq(live.viewWarnings, ['Structure lists "Drill", which is hidden in Live.']);
  deq(songForView(s, "rehearsal").structure.map(e => e.name), ["Verse", "Drill", "Out"]);
  deq(songForView(s, "rehearsal").viewWarnings, []);
});

test("a warning about a line the mode hides is still listed, marked (hidden in Live)", () => {
  // a lyric with a pin past the bar count warns; tagged (rehearsal) it is hidden in Live
  const s = song("V:\nC | G\n> (rehearsal) one | two | three | four");
  assert.ok(s.warnings.length > 0, "the hidden line is still checked");
  const inLive = warningsForView(songForView(s, "live"), "live");
  const inRehearsal = warningsForView(songForView(s, "rehearsal"), "rehearsal");
  assert.ok(inLive.every(w => w.endsWith("(hidden in Live)")), inLive.join("|"));
  assert.ok(inRehearsal.every(w => !w.includes("hidden in")), inRehearsal.join("|"));
});

test("a tagged section's own warnings are marked hidden too", () => {
  const s = song("A:\n-[Tag] rehearsal\n| C | | G\n\nB:\n| F");
  assert.ok(s.warnings.length > 0);
  assert.ok(warningsForView(songForView(s, "live"), "live").every(w => w.includes("(hidden in Live)")));
});

test("a lyrics-only section can tag single lines", () => {
  const s = song("V:\n| C\n\nWords:\n> (live) stage line\n> (rehearsal) practice line\n> always");
  deq(s.lyricsBlocks[0].lines, [["stage line"], ["practice line"], ["always"]]);
  deq(songForView(s, "live").lyricsBlocks[0].lines, [["stage line"], ["always"]]);
});

test("transposing keeps the view tags on notation voices", () => {
  const s = song(NOTES);
  const t = loadLyre().transposeSong(s, 2, false);
  deq(t.notationBlocks[0].voiceViews, plain(s.notationBlocks[0].voiceViews));
});

test("page wires the control, the stored mode, the strip's DefaultView and the badge", () => {
  const html = fs.readFileSync(path.join(__dirname, "..", "progressions.html"), "utf8");
  assert.match(html, /id="viewMode"/);
  assert.match(html, /data-view="rehearsal"/);
  assert.match(html, /data-view="live"/);
  assert.match(fs.readFileSync(path.join(__dirname, "..", "songs.js"), "utf8"), /lyre-view-song:/);
  assert.match(html, /DefaultView/);
  assert.match(html, /songForView\(/);
  // changing the mode stops playback before it redraws
  const handler = html.slice(html.indexOf("function setViewMode"));
  assert.ok(handler.indexOf("resetTransport()") > 0 && handler.indexOf("resetTransport()") < handler.indexOf("renderLeadsheet("));
  // the control sits after the filter panel closes (a phone hides the panel, not the switch)
  assert.ok(html.indexOf('id="viewMode"') > html.indexOf("</div>", html.indexOf('class="filter-panel"')));
});

// ADR 0034: the section pills write the -[Tag] line into the song text.
const { setSectionViewTag } = loadLyre();
const TAGGED = "Title: T\nArtist: A\n\nVerse:\n(V)\n| C | G |\n\nDrill:\n| Am | F |\n-[Tag] rehearsal\n\nMontuno:\n-[Notation] C4 D4\n";

test("setSectionViewTag adds a tag after the section's last line, and the result still parses", () => {
  const out = setSectionViewTag(TAGGED, "Verse", "live");
  assert.match(out, /\| C \| G \|\n-\[Tag\] live\n/);
  const s = parseSongText(out);
  assert.equal(s.error, undefined);
  assert.equal(s.sections.find(x => x.name === "Verse").view, "live");
  assert.equal(s.sections.find(x => x.name === "Verse").abbr, "V"); // a "(V)" line still comes first
});

test("setSectionViewTag replaces and clears a tag, on a notation block too", () => {
  assert.match(setSectionViewTag(TAGGED, "Drill", "live"), /-\[Tag\] live/);
  assert.doesNotMatch(setSectionViewTag(TAGGED, "Drill", "live"), /-\[Tag\] rehearsal/);
  assert.doesNotMatch(setSectionViewTag(TAGGED, "drill", null), /\[Tag\]/i);
  const out = setSectionViewTag(TAGGED, "Montuno", "rehearsal");
  assert.match(out, /Montuno:\n-\[Notation\] C4 D4\n-\[Tag\] rehearsal\n/);
  assert.equal(parseSongText(out).notationBlocks.find(b => b.name === "Montuno").view, "rehearsal");
});

test("setSectionViewTag leaves other sections alone and returns null for an unknown name", () => {
  const out = setSectionViewTag(TAGGED, "Verse", "live");
  assert.equal(out.replace("-[Tag] live\n", ""), TAGGED);
  assert.equal(setSectionViewTag(TAGGED, "Chorus", "live"), null);
});

// ADR 0036: neither pill selected = "all": nothing is hidden.
test("mode \"all\" shows every tagged line and section, and every Structure entry", () => {
  const s = parseSongText("Title: T\nArtist: A\nStructure: V, Drill\n\nV:\nC | G\n> (live) spoken\n> (rehearsal) count in\n> always\n\nDrill:\n-[Tag] rehearsal\nC | G\n");
  assert.equal(songForView(s, "all"), s);
  assert.equal(lyricsOf(songForView(s, "all")).length, 3);
  assert.equal(songForView(s, "all").sections.length, 2);
  assert.equal(songForView(s, "live").sections.length, 1);
  deq(warningsForView(s, "all"), []);
});

test("the stored mode accepts \"all\", and the pills toggle it", () => {
  const src = fs.readFileSync(path.join(__dirname, "..", "songs.js"), "utf8");
  assert.match(src, /v === "live" \|\| v === "rehearsal" \|\| v === "all"/);
  const html = fs.readFileSync(path.join(__dirname, "..", "progressions.html"), "utf8");
  assert.match(html, /setViewMode\(b\.dataset\.view === viewMode \? "all" : b\.dataset\.view\)/);
  const sl = fs.readFileSync(path.join(__dirname, "..", "setlist.html"), "utf8");
  assert.match(sl, /off \? "all" : b\.dataset\.view/);
});
