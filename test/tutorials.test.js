// The tutorial is split into themed songs at the top of songs-data.txt:
// "Start here" (an index) and four themed tutorials. Every user-visible
// feature is demoed in exactly one of them. FEATURES maps each feature to
// its owner song and a detector; the tests fail if a feature is demoed in
// none or in more than one tutorial song. When you add a feature, add a row.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { loadLyre, plain } = require("./helpers/load-lyre.js");
const { parseSongText } = loadLyre();

const INDEX = "Start here";
const T1 = "Tutorial 1: Chart basics";
const T2 = "Tutorial 2: Lyrics";
const T3 = "Tutorial 3: Notation";
const T4 = "Tutorial 4: Rhythm and playback";
const TUTORIALS = [INDEX, T1, T2, T3, T4];

const raw = fs.readFileSync(path.join(__dirname, "..", "songs-data.txt"), "utf8");
const blocks = raw.split(/\n---\n/).filter(b => b.trim());
const titleOf = b => (/^Title:\s*(.+)$/m.exec(b) || [, ""])[1].trim();
const SONGS = Object.fromEntries(blocks.filter(b => TUTORIALS.includes(titleOf(b))).map(b => [titleOf(b), b]));

// header = everything up to the first blank line (the Notes: entries live there);
// body = the sections. Grammar detectors read the body only, so a pointer
// line in a Notes: header can quote grammar without counting as a demo.
const splitSong = text => {
  const i = text.search(/\n\s*\n/);
  const header = text.slice(0, i), body = text.slice(i);
  const sections = body.split(/\n(?=\S[^\n]*:\s*\n)/).map(s => s.trim()).filter(Boolean)
    .map(s => ({ name: s.split("\n")[0], lines: s.split("\n").slice(1) }));
  return { header, sections };
};
const PARSED = Object.fromEntries(Object.entries(SONGS).map(([t, b]) => [t, splitSong(b)]));

const isNotation = sec => sec.lines.some(l => /^-\[/.test(l));
const chartLines = sec => (isNotation(sec) ? [] : sec.lines.filter(l => l.trim() && !/^>/.test(l) && !/^\(\w+\)\s*$/.test(l)));
const lyricLines = sec => (isNotation(sec) ? [] : sec.lines.filter(l => /^>/.test(l)));
const noteLines = sec => sec.lines.filter(l => /^-\[Notes\]/.test(l));
const anyLine = (pick, re) => sec => pick(sec).some(l => re.test(l));
// a ">" line under a "-[Chords]" line is a block lyric
const blockLyric = sec => isNotation(sec) && sec.lines.some(l => /^>/.test(l)) && sec.lines.some(l => /^-\[Chords\]/.test(l));
const segs = l => l.replace(/^>\s*(\(\w+\)\s*)?/, "").split("|").length;
const pickup = sec => {
  const chords = chartLines(sec)[0], lyric = lyricLines(sec)[0];
  return !!chords && !!lyric && segs(lyric) > chords.split("|").length;
};
const crowded = sec => lyricLines(sec).some(l => l.replace(/^>\s*/, "").split("|").some(s => s.trim().split(/\s+/).length >= 8));

// feature -> [owner, detector over one section]. Section detectors only see the body.
const SECTION_FEATURES = {
  "chart: chord pins (@3, @3.3)": [T1, anyLine(chartLines, /[A-G][^|@]*@\d/)],
  "chart: % and %1 repeat bars": [T1, anyLine(chartLines, /(^|\|)\s*%\d?\s*(\||$)/)],
  "chart: - hold and N.C.": [T1, anyLine(chartLines, /\|\s*-\s*\||N\.C\./)],
  "chart: || row break": [T1, anyLine(chartLines, /\|\|/)],
  "chart: |: :|xN repeat signs": [T1, anyLine(chartLines, /:\|x\d/)],
  "chart: (3) odd meter": [T1, anyLine(chartLines, /\(\d+\)\s*[A-G]/)],
  "chart: new chord names": [T1, anyLine(chartLines, /sus[24]|add9|aug|dim7|ø|Δ|#9|b13/)],
  "lyrics: | bar splits": [T2, anyLine(lyricLines, /\|/)],
  "lyrics: word@beat pins": [T2, anyLine(lyricLines, /\w@\d/)],
  "lyrics: @beat.16th pins": [T2, anyLine(lyricLines, /@\d\.\d/)],
  "lyrics: pickup segment": [T2, pickup],
  "lyrics: last-beat pin": [T2, anyLine(lyricLines, /@4\s*(\||$)/)],
  "lyrics: shrink to fit (crowded bar)": [T2, crowded],
  "lyrics: (B1)/(B2) verse tags": [T2, anyLine(lyricLines, /^>\s*\(\w+\)/)],
  "notation: sticky :N durations": [T3, anyLine(noteLines, /\w:\d/)],
  "notation: -[Key] signature": [T3, anyLine(sec => sec.lines, /^-\[Key\]\s+[A-G][#b]?m?\s*$/)],
  "notation: -[Key] from a scale": [T3, anyLine(sec => sec.lines, /^-\[Key\]\s+[A-G][#b]?\s+[a-z]/)],
  "notation: repeat signs in a block": [T3, anyLine(sec => sec.lines.filter(l => /^-\[(Notes|Chords)\]/.test(l)), /\|:/)],
  "notation: -[Chords] auto": [T3, anyLine(sec => sec.lines, /^-\[Chords\]\s+auto/)],
  "notation: -[Chords] chart grammar": [T3, anyLine(sec => sec.lines.filter(l => /^-\[Chords\]/.test(l)), /%|N\.C\.|\|\|/)],
  "notation: lyrics in a block": [T3, blockLyric],
  "rhythm: -[Rhythm] lines": [T4, anyLine(sec => sec.lines, /^-\[Rhythm\]/)],
  "rhythm: -[Perc] lines": [T4, anyLine(sec => sec.lines, /^-\[Perc\]/)],
  "rhythm: tumbao voices and ties": [T4, anyLine(noteLines, /^-\[Notes\]\s*\(/)],
};
// Header-level (UI/playback) features: the first word(s) of a "Label:" entry in a Notes: header.
const HEADER_FEATURES = {
  "Transpose": T1, "Wrap": T1, "Theme": T1, "Scales page": T1, "Circle of Fifths": T1,
  "Bars and pins": T1, "Repeats and holds": T1, "Repeat signs": T1, "Odd meter": T1, "New chords": T1,
  "Lyric lines": T2, "Pickup": T2, "Shrink to fit": T2, "Lyrics with repeats": T2,
  "Notes and chords": T3, "Note durations": T3, "Key signatures": T3, "Key signature from a scale": T3, "Accidentals": T3,
  "Repeat signs in a block": T3, "Auto chords": T3, "Chords written once": T3, "Lyrics in a block": T3,
  "Long notation lines": T3, "MusicXML import": T3, "Import panel": T3,
  "Rhythm lines": T4, "Tumbao": T4, "Percussion": T4, "Play / Stop": T4,
  "Bar numbers and Play from a bar": T4, "Playback options": T4, "Sound": T4, "Instrument Play": T4,
  "Google Drive": INDEX, "Dev site": INDEX,
};
const headerLabels = title => [...PARSED[title].header.matchAll(/^ {2}([A-Za-z][^:\n]*):/gm)].map(m => m[1]);

test("the tutorial is five songs, Start here first, in order, and no old Feature Tutorial", () => {
  assert.deepEqual(blocks.slice(0, 5).map(titleOf), TUTORIALS);
  assert.ok(!blocks.some(b => titleOf(b) === "Feature Tutorial"));
});

test("tutorial songs parse cleanly", () => {
  for (const [title, text] of Object.entries(SONGS)) {
    const song = parseSongText(text);
    assert.ok(!song.error, `${title}: ${song.error}`);
    assert.deepEqual(plain(song.warnings), [], `${title}: warnings`);
  }
});

test("Start here lists the four tutorials, in order, one line each", () => {
  const h = PARSED[INDEX].header;
  const at = [T1, T2, T3, T4].map(t => h.indexOf(t));
  assert.ok(at.every(i => i >= 0), "every tutorial title appears in the index");
  assert.deepEqual([...at].sort((a, b) => a - b), at, "in order");
  for (const t of [T1, T2, T3, T4]) assert.equal(h.split("\n").filter(l => l.includes(t)).length, 1, `${t}: one line`);
});

test("every grammar feature is demoed in exactly one tutorial song, its owner", () => {
  for (const [feature, [owner, detect]] of Object.entries(SECTION_FEATURES)) {
    const where = TUTORIALS.filter(t => PARSED[t].sections.some(detect));
    assert.deepEqual(where, [owner], `${feature}: expected only in "${owner}", found in ${JSON.stringify(where)}`);
  }
});

test("Structure: lines are only in the lyrics tutorial (verse tags need them)", () => {
  const where = TUTORIALS.filter(t => /^Structure:/m.test(PARSED[t].header));
  assert.deepEqual(where, [T2]);
});

test("every Notes: feature entry lives in exactly one tutorial song, its owner", () => {
  for (const [label, owner] of Object.entries(HEADER_FEATURES)) {
    const where = TUTORIALS.filter(t => headerLabels(t).includes(label));
    assert.deepEqual(where, [owner], `Notes entry "${label}": expected only in "${owner}", found in ${JSON.stringify(where)}`);
  }
});

test("no Notes: entry is unmapped (a new entry needs a row in HEADER_FEATURES)", () => {
  for (const t of TUTORIALS) {
    for (const label of headerLabels(t)) assert.ok(label in HEADER_FEATURES, `${t}: unmapped Notes entry "${label}"`);
  }
});
