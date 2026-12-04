// Chord progressions for the Progressions page, defined in a compact plain-
// text chart format (parsed below) rather than hand-built JS objects — so
// new songs can be typed/pasted, either into this file or into the "Add
// your own" textarea on the page itself, without touching any JS.
//
// Format:
//   Title: <name>
//   Artist: <name>
//   Beats: <beats per measure, default 4>   (N quarter-note beats: the same as "Time: N/4")
//   Time: <N/D>   the time signature (D is 2, 4 or 8), e.g. "Time: 7/8" or "Time: 7/8 3+2+2"
//                 (the +'s group the beats). The BEAT is the 1/D note: in 7/8 a beat is an
//                 eighth, BPM counts eighths, and "@5" is the fifth eighth. 6/8, 9/8, 12/8,
//                 7/8, 5/8 and 5/4 have default groups; "-[Time] 7/8" under a section
//                 heading changes the meter for that section only (ADR 0030).
//   BPM: <default tempo for this song, optional>
//   BeatWidth: <default pixels-per-beat for this song, optional>
//   LyricSize: <default lyric caption font size in px, optional>
//   Wrap: <bars per line in the drawn chart and notation: a whole number from
//          1 up, or "off" / 0 for no wrapping; optional>
//   (blank line)
//   Verse:
//   Em7 | A7 | Em7 | A7
//   Em7 | A7 | Em7 | A7
//
//   Chorus:
//   Cmaj7 | D7 | Em7 | Em7
//
// A section can set its own structure-nav abbreviation with a standalone
// "(XYZ)" line right under its heading (before any chords) — e.g.
// "Interlude:\n(Int)" — overriding the default auto-abbreviation
// (initials of each word), needed wherever two names would otherwise
// collide (Intro/Interlude both auto-abbreviate to "I").
//
// Bars are separated by "|". Chords within a bar are separated by spaces
// and spaced evenly across the bar by count — 1 chord fills the whole bar,
// 2 chords land on beats 1 & 3 (in 4/4), 4 chords land on beats 1,2,3,4 —
// the standard lead-sheet convention, so you don't write beat numbers by
// hand. For anything uneven (e.g. beats 1, 3, 4), pin a chord to a beat
// explicitly with "@<beat>" — e.g. "Em7 A7@3 Bm7@4" puts Em7 at its default
// (beat 1), A7 at beat 3, Bm7 at beat 4; only the chords that need pinning
// need the "@", the rest still fall back to even spacing by count. For a
// chord landing between beats (funk/syncopated hits), add a 16th-note
// subdivision — "@<beat>.<16th>", the same 1-indexed "1 e & a" count the
// lyric pins use (1 = on the beat/same as omitting it, 2 = "e", 3 = "&",
// 4 = "a") — e.g. "C-7@3.4" lands on the "a" right before beat 4. A bar
// that's just "%" repeats the previous bar's chord(s) in that same line —
// e.g. "Em7 | A7 | % | %" is the same as "Em7 | A7 | Em7 | A7" — the
// classic lead-sheet repeat sign (iRealPro uses the same convention). A
// bar can also hold just the previous bar's LAST N chords instead of all
// of them, with "%<N>" — e.g. after "Bb-7 C-7@3 Dbmaj7@4", a "%1" bar
// holds just that Dbmaj7 for the whole next bar (refit onto beat 1,
// rather than kept at wherever it was pinned before); "%" alone (no
// number) still means "repeat everything, exact positions and all". A
// bare "-" also holds the previous bar's last chord (same as "%1"
// harmonically), but renders as an empty bar — no chord symbol shown,
// just the ordinary beat-number markers — for when nothing new is
// happening and repeating the symbol would just be visual noise. A
// whole ROW can repeat too, with "[<N>x]" trailing the line — e.g.
// "Em7 | A7 [6x]" plays that 2-bar row 6 times through before moving on,
// without retyping it or splitting it into 6 separate rows; shown as a
// "×6" label next to the row.
// Chord symbols: root (A-G, optional #/b) + quality + optional 7/9/11/13 +
// optional alterations. Supported quality tokens (checked
// longest-match first): maj7/M7/Δ (major7), ø/h (half-diminished7),
// dim/o/° (diminished, also works with a 7 for a full diminished 7th),
// mmaj/-Δ (minor-major7), m+/-+ (minor augmented — minor triad, sharp 5),
// m/- (minor), aug/+ (augmented), sus4, sus2 (suspended — no 3rd; triad
// only, no 7th/9th/etc size), nothing (major/dominant). Alterations:
// b5/#5, b9/#9, #11, b13 — e.g. "G7#9b13", "Dm7b5" (equivalent to "Dø7" —
// a b5 on a plain m7 IS a half-diminished chord, same math either way).
// "add" chords skip the 7th entirely — a plain triad plus one extra tone:
// add2, add4, add6/6 (the "6" chord, e.g. "C6" or "Cm6"), add9, add11,
// add13 — e.g. "Cadd2" is C-E-G-D, not a 9th chord missing its 7th.
//
// Sections & line breaks: a line by itself ending in ":" (e.g. "Verse:",
// "Chorus:") starts a new named section, shown with its own label to the
// left of the lead sheet. Within a section, every source line is its own
// row (a hard line break) — and a double bar "||" also forces a row break
// mid-line, if you'd rather type a whole section as one paragraph. Songs
// with no section headers at all just render as one unlabeled section.
//
// Lyrics: one or more lines starting with ">" attach to the chord row above
// them — one shared row of boxed measures, then every lyric line that goes
// with it (verse 1, verse 2, ... all sung over the same changes) stacked
// underneath as plain text:
//   Em7 | A7
//   > My friends feel it's their appointed duty
//   > They keep trying to tell me
// A lyric line with no "|" and no pins just flows evenly across the row's
// bars. To land a word on a beat, split the line into bars with "|" — one
// segment per bar, the same delimiter a chord row uses — and pin the word
// with "@<beat>[.<16th>]" right after it, the same bar-relative convention
// a chord's own pin uses (see parseBarTokens above): "@1" is on the beat,
// and the optional 16th is 1 for on the beat, 2 = "e", 3 = "&", 4 = "a":
//   Cmaj7 | A-7 | D-7 | G7
//   > | hello world@1 | how are you@3.3 | this goes with D-7 | and this with G7
// A segment with no pin just flows from beat 1 of its own bar. A pin in a
// line with no "|" (the old "@<bar>.<beat>" form) is a parse error that
// gives the converted line (ADR 0018).
// A line that has "|" says whether it has a pickup by how it starts (ADR
// 0023): the words before the first "|" are the pickup (sung in the bar
// played just before; in the section's gutter if there is none), a leading
// "|" means no pickup, and the segments after it are bar 1, bar 2, ... "> hello | world"
// on a single-bar row hangs "hello" before bar 1 and puts "world" on beat 1.
// A trailing "|" is ignored, so a one-bar row with pins is "> | word@3 more".
// Words never overprint: a bar's crowded text shrinks (down to 60%), and a
// word pinned in a bar's last beat that would run past the barline is
// right-aligned to end at it (see fitLyricFragments).
// "N.C." (No Chord, any casing/dots) on its own line is a one-bar rest —
// silent, no chord shown but still takes up time — for lyric lines that
// fall between changes.
// A lyric line can also be tagged to one specific occurrence of a
// repeated section — "> (V1) ..." only shows when that occurrence
// (Structure's 1st "Verse", say) is the one selected in the structure
// nav, instead of always shown alongside every other line the way an
// untagged one still is:
//   Em7 | A7
//   > (V1) first verse, these words
//   > (V2) second verse, different words
// The tag should match whatever label the structure nav actually shows
// for that occurrence (see SECTION_ABBR_RE above for overriding it).
//
// A section doesn't need any chords at all: one with no bar lines at
// all — every line starting with ">" — becomes a standalone lyrics
// block instead, e.g. a spoken intro or an outro you haven't set
// changes for yet:
//   Bridge:
//   > words with no chords under them yet
//   > more words, same deal
// Shown as its own plain-text block (no chord grid), same idea as a
// notation block below but for words instead of notes/rhythm. The
// "(V1)"/"(V2)" occurrence tagging above only applies to lyrics
// attached to an actual chord row — a standalone block always shows
// every line, since there's no chord row occurrence to tie it to.
// A standalone line can still use "|" to split itself into bars, same
// delimiter as a chord row — each bar's words render in their own boxed
// bar, lining the block up visually with a chord section's per-bar grid
// even though there's no chord content: "> words for bar one | and bar
// two". A line with no "|" at all is just treated as one single bar.
// A song can also have no chord sections anywhere at all, as long as it
// has at least one notation block and/or lyrics block — see the
// `sections.length === 0` check below.

function parseChordSymbol(text) {
  const m = /^([A-Ga-g])([#b]?)(.*)$/.exec(text.trim());
  if (!m) return null;
  const root = m[1].toUpperCase() + (m[2] || "");
  let rest = m[3];

  // (?!\d), not \b: back-to-back alterations like "7b5b9" have no word boundary between 5 and b.
  let alt5 = "default";
  const altLevel = {};
  rest = rest.replace(/(b|#)5(?!\d)/, (_, s) => { alt5 = s === "b" ? "b" : "s"; return ""; });
  rest = rest.replace(/(b|#)13(?!\d)/, (_, s) => { altLevel[13] = s === "b" ? "b" : "s"; return ""; });
  rest = rest.replace(/(b|#)11(?!\d)/, (_, s) => { altLevel[11] = s === "b" ? "b" : "s"; return ""; });
  rest = rest.replace(/(b|#)9(?!\d)/, (_, s) => { altLevel[9] = s === "b" ? "b" : "s"; return ""; });

  const QUALITY_PREFIXES = [
    { re: /^(maj|M|Δ)/, quality: "major", seventhKey: "major7" },
    { re: /^(ø|h)/, quality: "diminished", seventhKey: "halfdim7" },
    { re: /^(dim|o|°)/, quality: "diminished", seventhKey: "dim7" },
    { re: /^(mmaj|-Δ)/i, quality: "minor", seventhKey: "minMaj7" },
    // "m+"/"-+" (minor triad, sharp 5) is conventionally called "minor
    // augmented" — checked before the plain "m|-" entry below, since that
    // would otherwise eat just the "m" and leave a dangling "+".
    { re: /^(m|-)\+/, quality: "minor", seventhKey: "minor7", forceAlt5: "s" },
    { re: /^(m|-)/, quality: "minor", seventhKey: "minor7" },
    { re: /^(aug|\+)/, quality: "augmented", seventhKey: "aug7" },
    { re: /^sus4/i, quality: "sus4", seventhKey: null },
    { re: /^sus2/i, quality: "sus2", seventhKey: null },
  ];
  let quality = "major", seventhKey = "dominant7";
  for (const p of QUALITY_PREFIXES) {
    const mm = p.re.exec(rest);
    if (mm) {
      quality = p.quality; seventhKey = p.seventhKey; rest = rest.slice(mm[0].length);
      if (p.forceAlt5) alt5 = p.forceAlt5;
      break;
    }
  }
  rest = rest.trim();

  // "add2"/"add9"/etc, or bare "6" (the standard way to write what's really
  // an "add6") — a plain triad plus one extra tone, no 7th at all.
  const addMatch = /^add(2|4|6|9|11|13)$/i.exec(rest);
  if (addMatch || rest === "6") {
    const addTone = addMatch ? Number(addMatch[1]) : 6;
    const chord = { quality, size: "triad", seventhKey, alt5, alt9: "omit", alt11: "omit", alt13: "omit", addTone };
    return { root, chord };
  }

  const bareNum = rest === "" ? 0 : Number(rest);
  if (rest !== "" && ![7, 9, 11, 13].includes(bareNum)) return null;

  const highestAlt = Math.max(0, ...Object.keys(altLevel).map(Number));
  const numSize = Math.max(bareNum, highestAlt);
  const size = numSize === 0 ? "triad" : numSize === 7 ? "7th" : numSize === 9 ? "9th" : numSize === 11 ? "11th" : "13th";

  const altFor = (level) => altLevel[level] || (level <= bareNum ? "nat" : "omit");
  const chord = { quality, size, seventhKey, alt5, alt9: altFor(9), alt11: altFor(11), alt13: altFor(13) };
  return { root, chord };
}

// One bar's worth of chord tokens (already split off the "|" delimiters) ->
// {events} with each event's beat resolved, or {error}.
// "@<beat>" pins a chord to a beat; an optional "@<beat>.<16th>" pins it to
// a 16th-note subdivision of that beat too — the same 1-indexed "1 e & a"
// count the lyric "@<measure>.<beat>.<16th>" pins use (1 = on the beat,
// same as omitting it; 2 = "e"; 3 = "&"; 4 = "a"). No "<measure>" part
// here since a chord token is already scoped to one specific bar.
function parseBarTokens(bar, meterOrBeats) {
  const mt = asMeter(meterOrBeats), beatsPerMeasure = mt.beats;
  const tokens = bar.split(/\s+/).filter(Boolean);
  const events = [];
  for (let i = 0; i < tokens.length; i++) {
    let token = tokens[i];
    let explicitBeat = null;
    let sixteenth = 1;
    const beatMatch = /^(.*)@(\d+)(?:\.(\d+))?$/.exec(token);
    if (beatMatch) {
      token = beatMatch[1];
      explicitBeat = Number(beatMatch[2]);
      if (beatMatch[3] !== undefined) sixteenth = Number(beatMatch[3]);
      if (explicitBeat < 1 || explicitBeat > beatsPerMeasure) {
        return { error: `Beat ${explicitBeat} is out of range in "${tokens[i]}" (this song has ${beatsPerMeasure} beats per bar).` };
      }
      const subErr = subBeatError(sixteenth, mt, tokens[i]);
      if (subErr) return { error: subErr };
    }
    const parsed = parseChordSymbol(token);
    if (!parsed) return { error: `Couldn't parse chord "${token}" in bar "${bar}".` };
    const beat = explicitBeat !== null ? explicitBeat : 1 + Math.round((i * beatsPerMeasure) / tokens.length);
    events.push({ root: parsed.root, chord: parsed.chord, beat, sixteenth });
  }
  return { events };
}

// ---------- Time signature (ADR 0030) ----------
// A METER is { beats, unit, upb, groups }: `beats` per bar, each one the 1/`unit`
// note (unit 2, 4 or 8), `upb` = units (16th notes) per beat = 16 / unit, and
// `groups` the beat-count of each group in the bar ([2,2,3]) or null for none.
// Everything stored in 16th units stays as it was; only the bar length
// (barUnits = beats * upb) and the units per beat stop being a hard-coded 4.
// Every function that used to take `beatsPerMeasure` takes a meter OR that number
// (a plain number means N/4), so older callers keep working.
const TIME_UNITS = [2, 4, 8];
const DEFAULT_GROUPS = { "6/8": [3, 3], "9/8": [3, 3, 3], "12/8": [3, 3, 3, 3], "7/8": [2, 2, 3], "5/8": [2, 3], "5/4": [3, 2] };

function defaultGroups(beats, unit) { return DEFAULT_GROUPS[`${beats}/${unit}`] || null; }

function makeMeter(beats, unit = 4, groups) {
  const g = groups === undefined ? defaultGroups(beats, unit) : groups;
  return { beats, unit, upb: 16 / unit, groups: g && g.length ? g : null };
}

// A bar's meter from a meter, a bar (events array carrying its meter) or a plain beat count.
function asMeter(x) {
  if (x && typeof x === "object") {
    if (x.upb) return x;
    if (x.beatsPerMeasure) return makeMeter(x.beatsPerMeasure, x.unitsPerBeat ? 16 / x.unitsPerBeat : 4, x.groups || null);
  }
  return makeMeter(typeof x === "number" ? x : 4, 4, null);
}

// The bar length in 16th units: barUnits(7/8 meter) = 14, barUnits(4) = 16.
function barUnits(x) { const m = asMeter(x); return m.beats * m.upb; }

// Copies a meter onto a parsed bar (the events array), the fields views read.
function stampMeter(bar, mt) {
  bar.beatsPerMeasure = mt.beats; bar.unitsPerBeat = mt.upb; bar.groups = mt.groups;
  return bar;
}

// Beat numbers (1-based) that start a group: [1, 3, 5] for 7/8 2+2+3; [1] when ungrouped.
function groupStarts(x) {
  const m = asMeter(x);
  const starts = [1];
  if (m.groups) { let at = 1; for (const g of m.groups.slice(0, -1)) { at += g; starts.push(at); } }
  return starts;
}

// "7/8", "7/8 3+2+2" (or just "3+2+2" with a beat count) -> { meter } or { error }.
function parseTimeSpec(text, where = "Time") {
  const m = /^(\d+)\/(\d+)(?:\s+(\d+(?:\+\d+)+))?$/.exec(text.trim());
  if (!m) return { error: `${where}: couldn't read "${text.trim()}" (expected e.g. "7/8", "6/8" or "7/8 3+2+2").` };
  const beats = Number(m[1]), unit = Number(m[2]);
  if (beats < 1) return { error: `${where}: a bar needs at least 1 beat ("${text.trim()}").` };
  if (!TIME_UNITS.includes(unit)) return { error: `${where}: the bottom number must be 2, 4 or 8 ("${text.trim()}").` };
  let groups;
  if (m[3] !== undefined) {
    groups = m[3].split("+").map(Number);
    const sum = groups.reduce((a, b) => a + b, 0);
    if (sum !== beats) return { error: `${where}: the groups ${m[3]} add up to ${sum}, but "${m[1]}/${m[2]}" has ${beats} beats.` };
  }
  return { meter: makeMeter(beats, unit, groups) };
}

// "(...)" at the start of a bar: "(N)", "(n/d)" or "(a+b+c)" -> that bar's meter
// within a section whose meter is `base`, or { error }. ADR 0030: "(N)" is N
// beats of the section's unit; "(n/d)" is the same length in the section's own
// beats when that is a whole number of them, otherwise it sets the unit to d
// for that one bar; "(a+b+c)" is the groups (and length) in the section's unit.
function parseBarMeterOverride(inner, base) {
  const at = `"(${inner})"`;
  let m;
  if ((m = /^(\d+)$/.exec(inner))) {
    const n = Number(m[1]);
    return { meter: n === base.beats ? base : makeMeter(n, base.unit) };
  }
  if ((m = /^(\d+)\+(\d+(?:\+\d+)*)$/.exec(inner))) {
    const groups = inner.split("+").map(Number);
    return { meter: makeMeter(groups.reduce((a, b) => a + b, 0), base.unit, groups) };
  }
  if ((m = /^(\d+)\/(\d+)$/.exec(inner))) {
    const n = Number(m[1]), d = Number(m[2]);
    if (n < 1 || !TIME_UNITS.includes(d)) return { error: `The bar length ${at} needs a bottom number of 2, 4 or 8.` };
    const units = n * 16 / d;
    if (units % base.upb === 0) return { meter: units / base.upb === base.beats ? base : makeMeter(units / base.upb, base.unit) };
    return { meter: makeMeter(n, d) };
  }
  return { error: `Couldn't read the bar length ${at} (expected (N), (n/d) or (a+b+c)).` };
}

// A sub-beat pin (".N" in "@beat.N") must be one of the beat's `upb` slots.
function subBeatError(sub, mt, token) {
  if (sub >= 1 && sub <= mt.upb) return null;
  const note = { 2: "half", 4: "quarter", 8: "eighth" }[mt.unit];
  return `Sub-beat ".${sub}" is out of range in "${token}": a beat here is a ${note} note, which splits into ${mt.upb} 16th${mt.upb === 1 ? "" : "s"} (".1" to ".${mt.upb}").`;
}

// Seconds per 16th-note unit at `bpm` beats a minute in meter `x`.
function secPer16th(bpm, x) { return 60 / bpm / asMeter(x).upb; }

// The same speed written as beats a minute of another meter: 120 in 4/4 is 240 in 7/8.
function bpmInMeter(bpm, fromMeter, toMeter) { return bpm * asMeter(fromMeter).upb / asMeter(toMeter).upb; }

// ADR 0030 tempo across a meter change: a section with its own "-[BPM] N" plays
// at N of ITS beats a minute; one without keeps the 16th-note speed of what
// came before (`prevSec16`, the header BPM's in the first section), so the
// eighth stays constant. Returns { sec16, bpm } with bpm in the section's beats.
function sectionTempo(x, ownBpm, prevSec16) {
  const m = asMeter(x);
  if (ownBpm) return { sec16: secPer16th(ownBpm, m), bpm: ownBpm };
  return { sec16: prevSec16, bpm: 60 / prevSec16 / m.upb };
}

// ADR 0030 playback timeline. `entries` are the rows in PLAY order ({ section,
// row }, repeats already expanded). Walks every bar once and returns
// { bars, totalUnits, totalSec } where each bar is { entry, bar, measure,
// meter, startUnit, startSec, sec16, units }: positions in 16th units (bars
// of different lengths just add up) and seconds, each section playing at its
// own tempo (sectionTempo: its -[BPM], else the 16th speed carried over).
// `headerBpm` (the song's own BPM, may be null) lets a section's -[BPM] follow
// the BPM slider: it scales by bpm / headerBpm.
function playbackBars(entries, headerMeter, headerBpm, bpm) {
  const hm = asMeter(headerMeter);
  const speed = headerBpm ? bpm / headerBpm : 1;
  let prev = secPer16th(bpm, hm), unit = 0, sec = 0;
  const bars = [];
  entries.forEach((entry, ei) => {
    const section = entry.section || {};
    const sm = section.meter ? asMeter(section.meter) : hm;
    prev = sectionTempo(sm, section.bpm ? section.bpm * speed : null, prev).sec16;
    entry.row.measures.forEach((measure, bi) => {
      const mt = measure.beatsPerMeasure ? asMeter(measure) : sm;
      const units = barUnits(mt);
      bars.push({ entry: ei, bar: bi, measure, meter: mt, startUnit: unit, startSec: sec, sec16: prev, units });
      unit += units; sec += units * prev;
    });
  });
  return { bars, totalUnits: unit, totalSec: sec };
}

const NC_RE = /^N\.?C\.?$/i;

// A single chord/rest bar -> its events array (a rest bar is one event
// flagged `rest: true`, still occupying a full bar of time).
function parseBar(bar, meterOrBeats) {
  if (NC_RE.test(bar)) return { events: [{ rest: true, beat: 1, sixteenth: 1 }] };
  return parseBarTokens(bar, meterOrBeats);
}

// "[<N>x]" at the end of a chord line was the old row repeat ("Em7 | A7 [6x]").
// It is gone (ADR 0017): repeats are "|: ... :|xN" everywhere. This regex now
// only DETECTS the old spelling so the parser can say what to write instead.
const REPEAT_SUFFIX_RE = /\s*\[(\d+)x\]\s*$/i;

// The error for one old-style line: names the section and line, and the exact
// replacement. Collected by parseSongSections (see `legacy`), so every
// occurrence is reported at once, along with any other parse error.
function legacyRepeatMessage(where, line) {
  const m = REPEAT_SUFFIX_RE.exec(line);
  const body = line.slice(0, m.index).trim();
  const tag = /^-\[Chords\]\s*/i.exec(body);
  const sign = (tag ? tag[0] : "") + "|: " + body.slice(tag ? tag[0].length : 0) + " :|x" + m[1];
  return `${where}: "[${m[1]}x]" is no longer a repeat: write "|: ... :|x${m[1]}" around the bars to repeat ("${line.trim()}" becomes "${sign}").`;
}

// ADR 0031: every bar line and repeat sign ("|", "||", "|:", ":|", ":|xN", ":|:")
// needs whitespace on each side (or the line's start/end). A glued one is
// reported with the spacing to write, and the line is read as if it had been
// spaced so the glue doesn't also cascade into a second, vaguer error. Returns
// { text, glued: [{ token, fix }] }. "|:" before a digit is a bar line and a
// note length ("|:8@1" -> "| :8@1", ADR 0027), not a repeat-open.
const BAR_SIGN_RE = /^(?:\|\|?|\|:|:\||:\|x\d+|:\|:)$/;
function spaceBarLines(text) {
  if (!text.includes("|")) return { text, glued: [] };
  const glued = [];
  let pos = 0; // where the token starts in `text`
  const fixed = text.split(/(\s+)/).map(tok => {
    const at = pos;
    pos += tok.length;
    if (!tok.includes("|") || BAR_SIGN_RE.test(tok)) return tok;
    const fix = tok.replace(/\|:(?=\d)/g, "| :")
      .replace(/:\|:|:\|x\d+|:\||\|\|:?|\|:?/g, m => ` ${m} `)
      .trim().replace(/\s+/g, " ");
    glued.push({ token: tok, fix, at });
    return fix;
  }).join("");
  return { text: fixed, glued };
}
const gluedBarMessage = (where, g) => `${where}: "${g.token}" has a bar line stuck to it: write "${g.fix}" (a bar line or repeat sign needs a space on each side).`;

// Where the ADR 0031 glued tokens of a song's text are, in the editor's own terms: its line (1-based),
// the bar on that line (the number the editor draws above the bar, which restarts on every line), the
// section it is in ("" before the first heading), and its character range in `text` (what the editor
// paints red). Lyric (">") lines, headings and the header block are not bar-line text and are skipped.
const SIGN_PREFIX_RE = /^(?:\|\||\|:|:\|:|:\|x\d+|:\||\|)+/;
function chartStartOffset(text) {
  const trimmed = text.trim();
  const lead = text.length - text.trimStart().length;
  const blankIdx = trimmed.search(/\n\s*\n/);
  if (blankIdx === -1) return lead;
  const rest = trimmed.slice(blankIdx);
  return lead + blankIdx + (rest.length - rest.trimStart().length);
}
function findGluedBars(text) {
  const found = [];
  const chartStart = chartStartOffset(text);
  let section = "", offset = 0;
  text.split("\n").forEach((line, i) => {
    const lineStart = offset;
    offset += line.length + 1;
    if (lineStart < chartStart) return;
    const t = line.trim();
    if (t === "" || /^\s*>/.test(line)) return;
    const heading = !t.includes("|") && /^(.+):$/.exec(t);
    if (heading) { section = heading[1].trim(); return; }
    const sp = spaceBarLines(line);
    if (!sp.glued.length) return;
    // The editor's own bar split (see highlightSongLine): the "-" / "-[Tag]" marker is not a bar.
    const marker = /^(\s*-\s*\[[^\]]*\])/.exec(line) || /^(\s*-)/.exec(line);
    const from = marker ? marker[0].length : 0;
    const bars = []; // [start, end) of each non-blank piece between bar signs
    let p = from;
    for (const part of line.slice(from).split(/(:\|:|\|:|:\|(?:x\d+)?|\|\||\|)/)) {
      if (part.trim() !== "" && !BAR_SIGN_RE.test(part)) bars.push([p, p + part.length]);
      p += part.length;
    }
    for (const g of sp.glued) {
      const content = g.at + (SIGN_PREFIX_RE.exec(g.token) || [""])[0].length;
      let bar = bars.findIndex(([a, b]) => content >= a && content < b) + 1;
      if (bar === 0) bar = bars.length + 1;
      found.push({ line: i + 1, bar, section, token: g.token, fix: g.fix, start: lineStart + g.at, end: lineStart + g.at + g.token.length });
    }
  });
  return found;
}
// "Section "Verse", line 3, bar 1" / "Line 3, bar 1" (no section name to show before the first heading).
function barLocation(g, kind) {
  const at = `line ${g.line}, bar ${g.bar}`;
  if (g.section) return `${kind || "Section"} "${g.section}", ${at}`;
  return at.charAt(0).toUpperCase() + at.slice(1);
}
// The parse error with each glued-token message (written where the section's lines are read, which no
// longer know their line) given its line and bar, and no empty `Section ""` anywhere.
function locateGluedErrors(error, text) {
  const glued = findGluedBars(text);
  const used = new Set();
  const out = error.split("\n").map(msg => {
    const m = /"((?:[^"\\]|\\.)*)" has a bar line stuck to it/.exec(msg);
    if (!m) return msg;
    const gi = glued.findIndex((g, k) => !used.has(k) && g.token === m[1]);
    if (gi < 0) return msg;
    used.add(gi);
    const prefix = msg.slice(0, m.index);
    const p = /^(Section|Notation block) "[^"]*"(.*)$/.exec(prefix);
    if (!p) return msg;
    const rest = p[2].replace(/^: ?$/, "");
    return barLocation(glued[gi], p[1]) + (rest ? rest : ": ") + msg.slice(m.index);
  }).join("\n");
  return out.replace(/Section "": /g, "").replace(/Section ""/g, "The part before the first section");
}

// The editor's "Fix bar spacing" button: rewrite every glued bar line or repeat sign in a song's
// text with the spacing the ADR 0031 error asks for ("|Bb-7" -> "| Bb-7"). Lyric lines (">") and
// the Title/Artist lines are left alone. Returns { text, count } (count = tokens fixed).
function fixBarSpacing(text) {
  let count = 0;
  const out = text.split("\n").map(line => {
    if (/^\s*>/.test(line) || /^\s*(?:Title|Artist):/i.test(line)) return line;
    const sp = spaceBarLines(line);
    count += sp.glued.length;
    return sp.text;
  }).join("\n");
  return { text: out, count };
}

// An inline "(V1)"/"(V2)" right after a ">" — e.g. "> (V1) first verse" —
// ties that one lyric line to one specific occurrence of a repeated
// section (see updateSectionSelection/applyLyricVariant in
// progressions.html): it's only shown when that occurrence's chip is the
// one selected, instead of always shown the way an untagged line still
// is. The tag should match whatever label the structure nav actually
// ends up showing for that occurrence (its own "(XYZ)" abbreviation if
// it set one, or the auto-generated one otherwise).
// ADR 0025: "rehearsal" and "live" are reserved for view tags, never an occurrence label.
const LYRIC_VARIANT_RE = /^\((?!(?:rehearsal|live)\))([A-Za-z0-9]+)\)\s*/i;

// ADR 0025: a line tagged "(rehearsal)" or "(live)" is hidden in the other
// view mode. Only the exact word counts, as the first token after the line's
// marker, or just after an occurrence label; "\(live)" writes the words.
const VIEW_TAG_RE = /^\((rehearsal|live)\)(?:\s+|$)/i;
const VIEW_ESCAPE_RE = /^\\(?=\((?:rehearsal|live)\))/i;
function splitViewTag(text) {
  const m = VIEW_TAG_RE.exec(text);
  if (m) return { view: m[1].toLowerCase(), text: text.slice(m[0].length) };
  if (VIEW_ESCAPE_RE.test(text)) return { view: null, text: text.slice(1), escaped: true };
  return { view: null, text };
}
// The text after a ">" (already trimmed) -> { text, variant, view }.
function readLyricTags(raw) {
  const first = splitViewTag(raw);
  let view = first.view, text = first.text;
  const variantMatch = LYRIC_VARIANT_RE.exec(text);
  const variant = variantMatch ? variantMatch[1] : null;
  if (variantMatch) text = text.slice(variantMatch[0].length);
  if (!view && !first.escaped) { const second = splitViewTag(text); view = second.view; text = second.text; }
  return { text, variant, view };
}
// Record which view a run of warnings (warnings[from..]) came from, so the
// viewer can say "(hidden in Live)" for a warning about a line it is not showing.
function noteWarningViews(map, warnings, from, view) {
  if (view) for (let i = from; i < warnings.length; i++) map[warnings[i]] = view;
}

// ---------- Lyric lines (ADR 0018) ----------
// A lyric line is either flowing (no "|", no pins) or bar-split (has "|",
// pins are bar-relative "word@beat[.16th]"). A pin in a line with no "|" is
// the removed "@bar.beat" form and is a parse error.
const LYRIC_ANY_PIN_RE = /\S@\d/;
const LYRIC_OLD_PIN_RE = /(\S+)@(\d+)\.(\d+)(?:\.(\d+))?/g;

// The segments of a bar-split lyric line, one per bar. One trailing "|"
// with nothing after it is ignored, so "word@3 more |" is a one-bar line.
function splitLyricSegments(text) {
  const segs = text.split("|").map(s => s.trim());
  if (segs.length > 1 && segs[segs.length - 1] === "") segs.pop();
  return segs;
}

// ADR 0023: a bar-split lyric line starts with the pickup (the words before
// the first "|", empty when the line starts with "|") and the bar segments
// follow it: bar 1, bar 2, ...
function lyricLineShape(text) {
  const segs = splitLyricSegments(text);
  return { pickup: segs[0], bars: segs.slice(1) };
}

// The old unsplit "@bar.beat[.16th]" line rewritten as a bar-split one, or
// null when its pins don't read as bar.beat. Words between pins go with the
// pin before them; text before the first pin is bar 1's, except before a
// first "@1.1" pin, where it was a pickup (its own leading segment).
function convertOldLyricPins(text, numBars) {
  const pins = [];
  const re = new RegExp(LYRIC_OLD_PIN_RE.source, "g");
  let m;
  while ((m = re.exec(text))) pins.push({ start: m.index, word: m[1], bar: Number(m[2]), beat: Number(m[3]), six: m[4] !== undefined ? Number(m[4]) : 1, after: m.index + m[0].length });
  if (!pins.length || pins.some(p => p.bar < 1)) return null;
  const bars = Array.from({ length: numBars }, () => []);
  const lead = text.slice(0, pins[0].start).trim();
  const pickup = lead && pins[0].bar === 1 && pins[0].beat === 1 && pins[0].six === 1;
  if (lead && !pickup) bars[0].push(lead);
  pins.forEach((p, i) => {
    const end = i + 1 < pins.length ? pins[i + 1].start : text.length;
    const rest = text.slice(p.after, end).trim();
    bars[Math.min(numBars - 1, p.bar - 1)].push(`${p.word}@${p.beat}${p.six > 1 ? "." + p.six : ""}${rest ? " " + rest : ""}`);
  });
  const segs = bars.map(b => b.join(" "));
  while (segs.length > 1 && segs[segs.length - 1] === "") segs.pop();
  return (pickup ? [lead, ...segs] : ["", ...segs]).join(" | ").trim().replace(/\|  \|/g, "| |").replace(/\|  \|/g, "| |");
}

// Checks one lyric line (variant tag already removed) against the row's bar
// count. Errors go to `errors` (collected with the other old-grammar errors,
// so one message lists every occurrence), warnings to `warnings`.
function checkLyricLine(text, numBars, meterOrBeats, where, errors, warnings, ctx = {}) {
  const mt = asMeter(meterOrBeats), beatsPerMeasure = mt.beats;
  if (!text.includes("|")) {
    if (!LYRIC_ANY_PIN_RE.test(text)) return;
    const conv = convertOldLyricPins(text, numBars);
    errors.push(`${where}: lyric line "${text}" has pins but no "|": split it into bars with "|" and write pins as word@beat (was word@bar.beat), e.g. "| w1@3 w2 | w3@1".${conv ? ` Replace with: "${conv}".` : ""}`);
    return;
  }
  const { pickup, bars } = lyricLineShape(text);
  if (pickup && LYRIC_ANY_PIN_RE.test(pickup)) warnings.push(`${where}: pins in a pickup segment ("${pickup}") are ignored.`);
  if (bars.length > numBars) {
    warnings.push(ctx.passRow
      // ADR 0021: on a chord line cut by repeat signs, a line fills one row's pass.
      ? `${where}: a ">" lyric line has ${bars.length} bar segments; row ${ctx.passRow} has ${numBars} bar${numBars === 1 ? "" : "s"}. Split a line into rows with "||", or write one line per pass.`
      : `${where}: a ">" lyric line has ${bars.length} bar segments but its chord row has ${numBars} bar${numBars === 1 ? "" : "s"}; the extra segments are ignored.`);
  } else if (bars.length < numBars) {
    // ADR 0022: the last bars get no words. A line meant to be short is written out with empty segments ("| |").
    const first = bars.length + 1;
    const missing = first === numBars ? `bar ${numBars} has` : `bars ${first} to ${numBars} have`;
    const hint = pickup ? ` If "${pickup.replace(/@\d+(?:\.\d+)*/g, "").trim()}" is bar 1, start the line with "|".` : "";
    warnings.push(`${where}: a ">" lyric line has ${bars.length} bar segment${bars.length === 1 ? "" : "s"} but its chord row has ${numBars} bar${numBars === 1 ? "" : "s"}; ${missing} no words. Add a "|" where a word splits across a barline, or write an empty segment ("| |") for a bar left blank on purpose.${hint}`);
  }
  bars.forEach((seg) => {
    if (!LYRIC_ANY_PIN_RE.test(seg)) return;
    for (const m of seg.matchAll(/(\S+)@(\d+)\.(\d+)\.(\d+)/g)) {
      errors.push(`${where}: lyric pin "${m[0]}" has a measure number: in a bar-split line a pin is word@beat[.16th], bars come from "|" (write "${m[1]}@${m[3]}.${m[4]}" in the segment for bar ${m[2]}).`);
    }
    for (const m of seg.matchAll(/(\S+)@(\d+)(?:\.(\d+))?(?![\d.])/g)) {
      const beat = Number(m[2]), six = m[3] !== undefined ? Number(m[3]) : 1;
      if (beat < 1 || beat > beatsPerMeasure || six < 1 || six > mt.upb) warnings.push(`${where}: lyric pin "${m[0]}" is outside the bar (beat 1 to ${beatsPerMeasure}, 16th 1 to ${mt.upb}); it is placed at the bar's end.`);
    }
  });
}

// Layout for one bar's fragments of one lyric line (ADR 0018), pure so it
// can be tested without a browser. `frags` are in order: { x, w, lastBeat }
// — x the pin position in px from the bar's left edge, w the natural width at
// full size. `barW` is the bar's width. Returns { left, scale, right,
// crowded } per fragment: `right` true means anchor its right end at `left`
// instead of its left end (last-beat word that would cross the barline).
// Text width does not scale exactly with font size (hinting), so a shrunk
// fragment aims at 97% of its room.
const LYRIC_PAD = 4, LYRIC_GAP = 4, LYRIC_MIN_SCALE = 0.6, LYRIC_FIT_SLACK = 0.97;
function fitLyricFragments(frags, barW) {
  const edge = barW - LYRIC_PAD;
  const out = frags.map(f => ({ left: f.x, scale: 1, right: false, crowded: false }));
  const startOf = (i) => out[i].right ? out[i].left - frags[i].w * out[i].scale : out[i].left;
  // Right to left, so the next fragment's final start is known.
  for (let i = frags.length - 1; i >= 0; i--) {
    const f = frags[i], o = out[i];
    if (f.w <= 0) continue;
    if (f.lastBeat && f.x + f.w > edge) o.right = true, o.left = edge;
    const room = o.right ? edge : (i + 1 < frags.length ? startOf(i + 1) - LYRIC_GAP : edge) - f.x;
    o.scale = Math.max(LYRIC_MIN_SCALE, Math.min(1, room * LYRIC_FIT_SLACK / f.w));
    o.crowded = f.w * o.scale > room + 0.5;
  }
  return out;
}

// ---------- Melody / notation blocks ----------
// A section is a NOTATION BLOCK, not a chord section, when EVERY one of its
// lines starts with "-" — one "-" line per independent voice (no name
// needed), each with its own note-token stream. Any number of notation
// blocks can appear in a chart; they render together as a row of small
// self-contained staff figures above the whole leadsheet, NOT aligned to
// specific chord-chart measures — the @<pos> numbers inside a block are
// local coordinates for laying out that one figure only, e.g.:
//   Melody:
//   - [E4,G4]@1.1 [E,G] [F,A] [G,B] | [G,B] [F,A] [E,G] [D,F]
//   - C3@1.1 B2 A G | F
//   Montuno:
//   - [G4,G5]@1.1 [C5,Eb5]@1.3 [Ab4,Ab5]@1.4
// ("Melody"/"Montuno" are just section names like Verse/Chorus — nothing
// about the name itself matters, only the "-"-prefixed lines do.) A
// standalone "Key: <name>" line right after the heading (before any "-"
// voice line — same slot as a chord section's "(XYZ)" abbreviation, see
// SECTION_ABBR_RE) draws a traditional key signature after the clef
// instead of spelling every accidental out on each note — see
// parseKeySignature below for the accepted forms ("Eb", "F#", "Cm", "C
// minor", "C aeolian" all work).
//
// "|" splits a voice line into bars, exactly like a chord row — every bar
// is independent (nothing sustains across a "|", see parseMelodyVoiceLine)
// and its own position pins don't carry a measure number, just
// "@<beat>[.<16th>]", so a bar's text is copy-pasteable as-is to repeat it
// later in the same voice without renumbering anything.
//
// Voice-line grammar: space-separated tokens, each one of:
//   R                    a rest
//   C4, F#3, Bb2         a single pitch (letter + optional #/b + octave)
//   [E4,G4]              2+ comma-separated pitches sounding together
//   [C], [G7], [Dm7]     exactly ONE item, no comma -> a CHORD SYMBOL (same
//                        grammar parseChordSymbol uses for the chord chart
//                        above), auto-voiced via buildChord() rather than
//                        spelled out note by note
// Any token can carry an explicit position: "@<beat>" (1 part) = a quarter
// note, "@<beat>.<16th>" (2 parts) = a 16th note — more precision, a
// shorter note, same "1 e & a" 16th-count the chord/lyric pins use.
// Omitting "@..." entirely infers the NEXT position at whatever resolution
// the previous token used, so a run of same-length notes doesn't need a
// pin on every one — and a bare note with no octave digit inherits the
// previous note's octave the same way. A bracket does both per-slot,
// matched by position within the bracket, and only when the bracket is the
// same size as the one before it — a size change needs explicit octaves on
// every note.
// Two (or more) tokens joined with NO space via "-" form an explicit-
// duration chain: "A@p1-B@p2" means A's duration is bounded by B's own
// position instead of falling back to the default resolution-based
// duration. Same pitch(es) on both ends merges into one held note spanning
// that whole range; different pitch means A ends and B begins right there.
// This is also how you write an 8th note or a dotted duration, neither of
// which the default two-tier (quarter/16th) rule can express on its own —
// only gaps landing on one standard notated duration (16th/8th/dotted-8th/
// quarter/dotted-quarter/half/dotted-half/whole-measure) are supported;
// anything else is a chart error. A dash-chain, like a legato group, can't
// cross a "|" either.
// A TRAILING "-" on a chain ("E4@3-", "C4@1.1-D4@2-") holds its last note
// to the END of its bar — the only way to write a note that reaches the
// barline and is longer than its pin's default (a half note on beat 3, a
// whole note "C4@1-"), since there's no next token inside the bar to chain
// to. Same standard-duration rule applies.
//
// A voice can also be split across TWO "-" lines instead of one — a bare
// rhythm line (position pins only, no pitches) immediately followed by a
// bare pitch line (a flat pitch/chord/rest list, no positions) — see
// isRhythmOnlyLine below for why and exactly how they zip together.
const STD_DURATIONS_16THS = [1, 2, 3, 4, 6, 8, 12]; // 16th,8th,dotted-8th,quarter,dotted-quarter,half,dotted-half — whole-measure is beatsPerMeasure*4, checked separately since it depends on the time signature

// [beat] / [beat,sixteenth] -> position in 16th-note units from the start
// of the CURRENT BAR (the caller adds the bar's own absolute offset), plus
// the resolution (in the same units) that position-part-count implies —
// same two-tier convention chord-bar pins use ("@<beat>" = quarter note,
// "@<beat>.<16th>" = 16th note), deliberately, so this is the same pin
// grammar everywhere a bar exists rather than its own bespoke one.
function posToUnits(parts, meterOrBeats) {
  const { upb } = asMeter(meterOrBeats);
  const [beat, sixteenth] = parts;
  if (parts.length === 1) return { pos: (beat - 1) * upb, resUnits: upb };
  return { pos: (beat - 1) * upb + (sixteenth - 1), resUnits: 1 };
}

// A single melody pitch, OR a bare letter with no octave (inheritance —
// see parseMelodyVoiceLine) -> {letter, acc, octave}, octave null when
// omitted. undefined (not null) means "didn't parse as a pitch at all".
function parseMelodyPitchOrBare(item) {
  const full = parseMelodyPitch(item); // theory.js — requires the octave digit
  if (full) return full;
  const m = /^([A-Ga-g])([#b]?)$/.exec(item);
  if (!m) return undefined;
  return { letter: m[1].toUpperCase(), acc: m[2] === "#" ? 1 : m[2] === "b" ? -1 : 0, octave: null };
}

// ADR 0015: the text after a ":" that isn't a supported duration.
function durationError(text, token) {
  return `Duration ":${text}" in "${token}" isn't supported — use :1 :2 :4 :8 :16, with an optional "." for dotted (:2. :4. :8.), and it must fit in one bar.`;
}
const DURATION_NAMES = { 1: "a sixteenth note", 2: "an eighth note", 3: "a dotted eighth note", 4: "a quarter note", 6: "a dotted quarter note", 8: "a half note", 12: "a dotted half note", 16: "a whole note" };

// One "-" (dash-)chain LINK — everything between dashes in one
// whitespace-separated chunk — -> its own kind + optional position, before
// any inference/duration-chaining has been resolved (see
// parseMelodyVoiceLine, which does that across the whole line).
function parseMelodyChainLink(str) {
  const posMatch = /@(\d+)(?:\.(\d+))?$/.exec(str);
  let body = posMatch ? str.slice(0, posMatch.index) : str;
  const posParts = !posMatch ? null : [Number(posMatch[1]), posMatch[2]]
    .filter(x => x !== undefined).map(Number);

  // ADR 0015: an optional ":N" / ":N." duration suffix sits between the token
  // and its "@" pin ("C4:8@3", "[E4,G4]:8", "R:4"). The colon is split off
  // here so everything below sees the plain token.
  let durUnits = null;
  const durMatch = /^(\[[^\]]*\]|[^:\[\]]+):(.*)$/.exec(body);
  if (durMatch) {
    body = durMatch[1];
    const d = /^(1|2|4|8|16)(\.)?$/.exec(durMatch[2]);
    const units = d ? (16 / Number(d[1])) * (d[2] ? 1.5 : 1) : NaN;
    if (!Number.isInteger(units)) return { error: durationError(durMatch[2], str) };
    durUnits = units;
  }

  if (/^r$/i.test(body)) return { kind: "rest", posParts, durUnits };

  const bracketMatch = /^\[(.+)\]$/.exec(body);
  if (bracketMatch) {
    const items = bracketMatch[1].split(",").map(s => s.trim()).filter(Boolean);
    if (items.length === 0) return { error: `Empty note group "${str}".` };
    if (items.length === 1) {
      const parsedChord = parseChordSymbol(items[0]);
      if (!parsedChord) return { error: `Couldn't parse "${items[0]}" as a chord symbol in "${str}".` };
      return { kind: "chordSymbol", root: parsedChord.root, chord: parsedChord.chord, posParts, durUnits };
    }
    const pitches = items.map(parseMelodyPitchOrBare);
    if (pitches.some(p => p === undefined)) return { error: `Couldn't parse a pitch in "${str}".` };
    return { kind: "note", pitches, posParts, durUnits };
  }

  const p = parseMelodyPitchOrBare(body);
  if (p === undefined) return { error: `Couldn't parse melody token "${str}".` };
  return { kind: "note", pitches: [p], posParts, durUnits };
}

function sameEntryPitches(a, b) {
  if (a.rest || b.rest || a.chordSymbol || b.chordSymbol) return false;
  if (!a.pitches || !b.pitches || a.pitches.length !== b.pitches.length) return false;
  return a.pitches.every((p, i) => p.letter === b.pitches[i].letter && p.acc === b.pitches[i].acc && p.octave === b.pitches[i].octave);
}

// One "-"-prefixed voice line's raw text (leading "-" already stripped) ->
// its flat sequence of sounding events — `{pos, dur, pitches}` (literal
// pitches), `{pos, dur, chordSymbol: {root, chord}}` (auto-voiced chord),
// or `{pos, dur}` (a rest) — or {error}. `pos`/`dur` are both in 16th-note
// units, local to this one voice's own timeline.
//
// "|" splits the line into bars, same as a chord row — each bar's own
// position pins are bar-relative ("@<beat>"/"@<beat>.<16th>", no leading
// measure number, identical grammar to a chord bar's own pins) rather than
// counting up from the start of the whole voice. This is deliberate: a
// bar's text becomes copy-pasteable as-is to repeat it later in the same
// voice (or splice into another voice/song) without renumbering anything,
// which an absolute "@<measure>.<beat>.<16th>" scheme couldn't offer. The
// tradeoff is that nothing (dash-chain OR legato group) can sustain a note
// across a "|" — each bar is independent by construction; every "(...)"
// legato group must open and close within one bar.
function parseMelodyVoiceLine(line, meterOrBeats, opts) {
  const mt = asMeter(meterOrBeats), beatsPerMeasure = mt.beats, barLen = barUnits(mt);
  const bars = line.trim().split("|").map(s => s.trim()).filter(Boolean);
  if (bars.length === 0) return { error: "Notation voice has no notes." };

  let lastOctave = null, lastBracketOctaves = null; // persist across bars — no reason a bar boundary should force respelling an octave
  let stickyDur = null; // ADR 0015: the last ":N" duration (in 16ths) — persists across bars, null until a line sets one
  const flat = [];

  for (let barIdx = 0; barIdx < bars.length; barIdx++) {
    const barText = bars[barIdx];
    const barBase = barIdx * barLen;
    const chunks = barText.split(/\s+/).filter(Boolean);
    let pos = 0, resUnits = mt.upb; // assumed one-beat resolution until the first explicit pin overrides it — resets every bar
    let inLegato = false; // see the "(...)" note below — never carries across a "|"

    // A "(" / ")" wrapping several space-separated notes — e.g.
    // "(E4@1.1 F4@1.2 G4@1.3)" — marks that whole run legato: instead of a
    // rest filling any gap between one note's default duration and the
    // next note's start (the ordinary behavior — see the gap-filling pass
    // below), each note's duration stretches to meet the next one, same
    // outcome as dash-chaining every single pair but without needing a
    // dash at each step. Only the note AT the closing ")" falls back to
    // normal (capped/gap-filled) behavior for what comes after it — the
    // group's own end doesn't reach past it.
    for (const rawChunk of chunks) {
      let chunk = rawChunk;
      let legatoStart = false, legatoEnd = false;
      if (chunk.startsWith("(")) { chunk = chunk.slice(1); legatoStart = true; }
      if (chunk.endsWith(")")) { chunk = chunk.slice(0, -1); legatoEnd = true; }
      if (chunk === "") return { error: `"${rawChunk}" has nothing in it.` };
      // `legato` on an entry means "reaches forward to meet the NEXT entry" —
      // true for every chunk in an active group except the one that closes it
      // (including a lone "(A)" group, start and end on the same chunk), so
      // the group's own end still falls back to normal capped/gap-filled
      // behavior for whatever follows, in vs out of the group alike.
      const chunkLegato = (inLegato || legatoStart) && !legatoEnd;
      if (legatoStart) inLegato = true;

      const parts = chunk.split(/-(?![^\[\]]*\])/).filter(Boolean); // not a "-" inside "[...]" — "[C-7]" is a chord, not a chain
      for (let i = 0; i < parts.length; i++) {
        const parsed = parseMelodyChainLink(parts[i]);
        if (parsed.error) return { error: parsed.error };

        if (parsed.durUnits !== null) {
          if (parsed.durUnits !== barLen && !STD_DURATIONS_16THS.includes(parsed.durUnits)) {
            return { error: durationError(/:([^:]*)$/.exec(parts[i])[1].replace(/@.*$/, ""), parts[i]) };
          }
          stickyDur = parsed.durUnits;
        }
        let linkPos, linkRes;
        if (parsed.posParts) {
          if (parsed.posParts[0] < 1 || parsed.posParts[0] > beatsPerMeasure) {
            return { error: `Beat ${parsed.posParts[0]} is out of range in "${chunk}" (this song has ${beatsPerMeasure} beats per bar).` };
          }
          if (parsed.posParts.length > 1) {
            const subErr = subBeatError(parsed.posParts[1], mt, chunk);
            if (subErr) return { error: subErr };
          }
          const r = posToUnits(parsed.posParts, mt);
          linkPos = r.pos; linkRes = stickyDur ?? r.resUnits; // a pin sets the position only once a ":N" is in force
        } else {
          linkPos = pos; linkRes = stickyDur ?? resUnits;
        }
        if (linkPos >= barLen) {
          return { error: `"${chunk}" lands beyond the end of bar ${barIdx + 1} (this song has ${beatsPerMeasure} beats per bar).` };
        }
        if (stickyDur !== null && linkPos + linkRes > barLen) {
          return { error: `"${parts[i]}" at beat ${1 + Math.floor(linkPos / mt.upb)} lasts ${DURATION_NAMES[linkRes] || "a whole bar"}, which runs past the end of bar ${barIdx + 1} (this song has ${beatsPerMeasure} beats per bar).` };
        }
        pos = linkPos + linkRes;
        resUnits = linkRes;

        const entry = { pos: barBase + linkPos, resUnits: linkRes, chainEnd: i === parts.length - 1, legato: chunkLegato };
        // Only for the editor's Copy rhythm (ADR 0024): where a "(" opens/closes.
        entry.groupStart = legatoStart && i === 0;
        entry.groupEnd = legatoEnd && i === parts.length - 1;
        if (entry.chainEnd && chunk.endsWith("-")) entry.toBarEnd = true; // trailing "-": held to the end of the bar
        if (parsed.kind === "rest") {
          entry.rest = true;
        } else if (parsed.kind === "chordSymbol") {
          entry.chordSymbol = parsed;
          lastOctave = null; lastBracketOctaves = null; // a chord symbol has no octave lineage to hand down
        } else {
          const sameShape = lastBracketOctaves && lastBracketOctaves.length === parsed.pitches.length;
          const resolved = parsed.pitches.map((p, idx) => {
            if (p.octave !== null) return p;
            const inherited = parsed.pitches.length === 1 ? lastOctave : (sameShape ? lastBracketOctaves[idx] : null);
            return inherited === null ? null : { ...p, octave: inherited };
          });
          if (resolved.some(p => p === null)) {
            return { error: `"${chunk}" omits an octave with no matching previous note/group to inherit it from.` };
          }
          entry.pitches = resolved;
          if (resolved.length === 1) lastOctave = resolved[0].octave;
          else lastBracketOctaves = resolved.map(p => p.octave);
        }
        flat.push(entry);
      }
      if (legatoEnd) inLegato = false;
    }
    if (inLegato) return { error: `Bar ${barIdx + 1} has an unclosed "(" — every legato group must open and close within the same bar.` };
  }

  // Turn the flat link list into actual sounding events. Consecutive links
  // within the same dash-chain that are the literal same pitch(es) merge
  // into ONE held note (not re-attacked) — its duration reaches all the way
  // to wherever a genuinely different pitch (or the chain's own end)
  // follows, not just to the next same-pitch marker's own position, since
  // that marker contributes no audible attack of its own. A link that isn't
  // part of any merge, and is still explicitly chained onward, is bounded
  // by the very next link's position; otherwise it falls back to its own
  // resolution-derived default duration.
  const events = [];
  for (let i = 0; i < flat.length; ) {
    const e = flat[i];
    let j = i;
    while (!flat[j].chainEnd && j + 1 < flat.length && sameEntryPitches(flat[j], flat[j + 1])) j++;
    const chained = !flat[j].chainEnd && j + 1 < flat.length;
    const toEnd = flat[j].toBarEnd;
    const dur = toEnd ? (Math.floor(flat[j].pos / barLen) + 1) * barLen - e.pos
      : chained ? (flat[j + 1].pos - e.pos) : (j > i ? (flat[j].pos - e.pos) : e.resUnits);
    if ((chained || j > i || toEnd) && dur !== barLen && !STD_DURATIONS_16THS.includes(dur)) {
      return { error: `A held note at beat ${1 + Math.floor((e.pos % barLen) / mt.upb)} doesn't land on a standard note value.` };
    }
    // The merged event's OWN forward-reach comes from its last link
    // (flat[j], adjacent to whatever follows), not its first (e) — matters
    // when a dash-chain happens to end on the chunk that closes a "(...)"
    // legato group.
    const legato = flat[j].legato;
    const ev = e.rest ? { pos: e.pos, dur, legato }
      : e.chordSymbol ? { pos: e.pos, dur, chordSymbol: { root: e.chordSymbol.root, chord: e.chordSymbol.chord }, legato }
      : { pos: e.pos, dur, pitches: e.pitches, legato };
    // opts.markWritten (Copy rhythm): flag events that were written in the
    // text, as opposed to the rests added to fill gaps, which have no flag.
    if (opts && opts.markWritten) ev.written = { groupStart: e.groupStart, groupEnd: flat[j].groupEnd };
    events.push(ev);
    i = j + 1;
  }
  if (events.length === 0) return { error: "Notation voice has no notes." };

  return fillGapsAndCompleteMeasure(events, mt);
}

// Shared by both melody and percussion voice lines. A dash-chained event's
// duration already reaches exactly to wherever the next thing starts, by
// construction. Two other cases: a legato event (see the "(...)" note in
// parseMelodyVoiceLine above — its OWN flag already means "reaches forward
// to meet the next event"; never true for percussion, which has no legato
// syntax, and false on whichever chunk closes a "(...)" group, so the
// group's end doesn't drag whatever follows it into the stretch too)
// behaves the same way, stretching to meet the next event, no rest needed.
// Anything else (the ordinary case: bare or explicitly-
// pinned, just space-separated, not inside "(...)") only has its own
// resolution-derived default duration, with no awareness of what comes
// next — it can run PAST where the next event starts (silently
// overlapping — trimmed here instead), or end BEFORE the next one
// starts, leaving a real gap that was rendering as nothing at all — no
// rest, no error, just missing time. Filled in here with rests, greedily
// decomposed into standard durations (a whole-measure rest included, for
// a gap that spans one) — and finally, once the real events are done,
// the same decomposition completes whatever's left of the FINAL measure,
// since real notation always shows a full bar, rests included, even when
// the actual musical content stops partway through it.
function fillGapsAndCompleteMeasure(events, meterOrBeats) {
  const mt = asMeter(meterOrBeats), barLen = barUnits(mt);
  const decompDurations = [...STD_DURATIONS_16THS, barLen].sort((a, b) => b - a);
  // ADR 0030: with groups, a rest never crosses a group boundary (so 7/8 2+2+3 rests as 4, 4, 6, not 14).
  const boundaries = mt.groups ? groupStarts(mt).slice(1).map(b => (b - 1) * mt.upb) : [];
  const distToBoundary = at => { const o = at % barLen, next = boundaries.find(b => b > o); return next === undefined ? Infinity : next - o; };
  const withGapsFilled = [];
  for (let k = 0; k < events.length; k++) {
    const { legato, ...ev } = events[k];
    const next = events[k + 1];
    const legatoPair = next && legato;
    const dur = next ? (legatoPair ? (next.pos - ev.pos) : Math.min(ev.dur, next.pos - ev.pos)) : ev.dur;
    if (legatoPair && dur !== barLen && !STD_DURATIONS_16THS.includes(dur)) {
      return { error: `A legato note at beat ${1 + Math.floor((ev.pos % barLen) / mt.upb)} doesn't land on a standard note value.` };
    }
    withGapsFilled.push({ ...ev, dur });
    if (!next || legatoPair) continue;
    let gapPos = ev.pos + dur;
    while (gapPos < next.pos) {
      // Never let one decomposed rest cross a measure boundary — real
      // notation always confines a rest to the measure it's in, so a gap
      // spanning a barline (e.g. beat 3 of one measure to beat 1 of the
      // next) needs at least two rests either side of it, not one rest
      // that happens to land on the barline in the middle.
      const distToBarline = barLen - (gapPos % barLen);
      const remaining = Math.min(next.pos - gapPos, distToBarline, distToBoundary(gapPos));
      const chunk = decompDurations.find(d => d <= remaining);
      withGapsFilled.push({ pos: gapPos, dur: chunk });
      gapPos += chunk;
    }
  }

  const lastEv = withGapsFilled[withGapsFilled.length - 1];
  const lastEnd = lastEv.pos + lastEv.dur;
  const measureEnd = Math.ceil(lastEnd / barLen) * barLen;
  let tailPos = lastEnd;
  while (tailPos < measureEnd) {
    const chunk = decompDurations.find(d => d <= Math.min(measureEnd - tailPos, distToBoundary(tailPos)));
    withGapsFilled.push({ pos: tailPos, dur: chunk });
    tailPos += chunk;
  }
  return { events: withGapsFilled };
}

// A notation block's key signature: "-[Key] <name>" (or the old standalone
// "Key: <name>" line right after the block's heading). The signature is the
// accidental each LETTER carries when a scale is spelled with its own letter
// steps (one letter per note for a 7-note scale), so it is not limited to the
// circle of fifths: "E byzantine" (E F G# A B C D#) gets just G# and D#, and
// "D dorian" (the notes of C major) gets none. Accepted names:
//   "Ab", "F#"                 a major key
//   "Cm", "C min"              a minor key
//   "C minor", "C aeolian"     same, via the scale name
//   "E byzantine", "D dorian"  a tonic plus any SCALES name (see findScaleKey)
// A letter the scale uses with two different accidentals (the blues scale's
// G-flat and G, the 8-note diminished scales) carries none, and the notes show
// their own accidentals. Returns { accidentals: {letter: +1|-1}, tonic, scale }
// ("scale" is the SCALES key), plus `warning` when the tonic can't be spelled
// without a double accidental (the signature is then empty), or {error} for a
// name that isn't a tonic + scale.
// The accidentals a scale rooted on `tonic` puts on each letter, or null when
// spelling it needs a double accidental (spellDegree would then move the note
// to a different letter, so it is no longer one letter per note).
function keySignatureAccidentals(tonic, scaleKey) {
  const s = SCALES[scaleKey];
  const rootLetter = LETTERS.indexOf(tonic[0]);
  const seen = {};
  for (let i = 0; i < s.intervals.length; i++) {
    const d = spellDegree(tonic, s.intervals[i], s.letterSteps[i]);
    if (d.letter !== LETTERS[(rootLetter + s.letterSteps[i]) % 7]) return null;
    (seen[d.letter] = seen[d.letter] || new Set()).add(d.acc);
  }
  const accidentals = {};
  for (const letter in seen) {
    const [acc] = seen[letter];
    if (seen[letter].size === 1 && acc !== 0) accidentals[letter] = acc;
  }
  return accidentals;
}
function parseKeySignature(name) {
  const text = name.trim();
  let tonic, scale;
  const m = /^([A-Ga-g])([#b]?)\s+(.+)$/.exec(text);
  const scaleKey = m && findScaleKey(m[3]);
  if (scaleKey) {
    tonic = m[1].toUpperCase() + m[2];
    scale = scaleKey;
  } else {
    const k = /^([A-Ga-g])([#b]?)\s*(m|min)?$/i.exec(text);
    if (!k) return { error: `Couldn't parse "${name}" as a key (expected e.g. "Ab", "Cm" or "E byzantine").` };
    tonic = k[1].toUpperCase() + (k[2] ? k[2].toLowerCase() : "");
    scale = k[3] ? "minor" : "major";
  }
  const accidentals = keySignatureAccidentals(tonic, scale);
  if (!accidentals) {
    return { accidentals: {}, tonic, scale, warning: `"${name}" needs a double accidental, so no key signature is drawn (notes show their own accidentals).` };
  }
  return { accidentals, tonic, scale };
}

// A PERCUSSION voice line — "|" splits it into bars same as a melody
// voice, and every token within a bar is a bare bar-relative position
// ("1", "2.3" — beat[.16th], no leading measure number, no letter prefix
// at all since there's no pitch to separate it from with "@"). Deliberately
// simpler than a melody voice line: every hit must be explicitly
// positioned — no bare-position inference, no dash-chained held notes, no
// legato groups — since a percussion pattern is normally written out in
// full anyway. Duration still comes from the position's own part-count,
// same rule as a melody note's default (1 part = quarter, 2 parts = 16th)
// — so it renders with the exact same notehead/stem/flag visuals as a
// pitched voice, just without a pitch to place vertically.
function isPercussionToken(tok) {
  return tok === "|" || /^\d+(\.\d+)?$/.test(tok);
}
function parsePercussionVoiceLine(line, meterOrBeats) {
  const mt = asMeter(meterOrBeats), beatsPerMeasure = mt.beats, barLen = barUnits(mt);
  const bars = line.trim().split("|").map(s => s.trim()).filter(Boolean);
  if (bars.length === 0) return { error: "Notation voice has no hits." };
  const events = [];
  for (let barIdx = 0; barIdx < bars.length; barIdx++) {
    const tokens = bars[barIdx].split(/\s+/).filter(Boolean);
    if (tokens.length === 0) return { error: `Bar ${barIdx + 1} has no hits.` };
    for (const token of tokens) {
      const m = /^(\d+)(?:\.(\d+))?$/.exec(token);
      if (!m) return { error: `Couldn't parse percussion hit "${token}".` };
      const parts = [m[1], m[2]].filter(x => x !== undefined).map(Number);
      if (parts[0] < 1 || parts[0] > beatsPerMeasure) {
        return { error: `Beat ${parts[0]} is out of range in "${token}" (this song has ${beatsPerMeasure} beats per bar).` };
      }
      if (parts.length > 1) {
        const subErr = subBeatError(parts[1], mt, token);
        if (subErr) return { error: subErr };
      }
      const { pos, resUnits } = posToUnits(parts, mt);
      if (pos >= barLen) {
        return { error: `"${token}" lands beyond the end of bar ${barIdx + 1} (this song has ${beatsPerMeasure} beats per bar).` };
      }
      events.push({ pos: barIdx * barLen + pos, dur: resUnits, hit: true });
    }
  }
  // Same gap/overlap/final-measure handling melody voices get — a hit's
  // own default duration has no awareness of the next hit either, so
  // without this a pattern that doesn't perfectly tile its measure was
  // just missing rests (and possibly silently overlapping) with nothing
  // shown for it.
  return fillGapsAndCompleteMeasure(events, mt);
}

// A melody notation block can split ONE voice across TWO adjacent "-"
// lines instead of fusing pitch and position into every token: a
// RHYTHM line (bare position pins, optionally "(...)"-grouped, "|"
// bar-separated — no pitch content at all) immediately followed by a
// PITCH line (a flat, bar-agnostic list of pitches/chords/rests, no "@"
// or "|" or "(...)" at all). This is the whole point of the "|"-relative
// pin redesign: once a bar's rhythm no longer embeds which bar it is, the
// SAME rhythm text can be reused (copy-pasted, "|"-joined) across as many
// bars as the pattern actually repeats for — e.g. a 2-bar montuno vamped
// under a 4-bar chord loop — while the pitch line just lists what plays
// at each of those slots, in order, once. Detected by shape (no explicit
// marker needed): a rhythm-only line followed by a pitch-only line pair up
// automatically; anything else (including today's default, a single line
// fusing pitch+position per token) is untouched.
//   Montuno:
//   - (@1.1 @2.1 @2.3 @3.3 @4.3) | (@1.3 @2.3 @3.1 @4)
//   - [G3,G4] [C4,Eb4] [Ab3,Ab4] [C4,Eb4] [G3,G4] [C4,Eb4] [Ab3,Ab4] [Ab3,Ab4] [C4,Eb4]
// ADR 0027: a pin may carry a sticky note length before the "@" (":8@1.1"), the
// same place and values as on a notes line (0015). The length text is checked
// later, by the note parser, once it is spliced onto a pitch ("C4:8@1.1").
const RHYTHM_PIN = /^(\(*)(:[\d.]+)?(@\d+(?:\.\d+)?)(\)*)$/;
const isRhythmToken = t => t === "|" || RHYTHM_PIN.test(t);
function isRhythmOnlyLine(tokens) {
  return tokens.length > 0 && tokens.every(isRhythmToken);
}
// Does a rhythm line carry any ":N" length? (ADR 0027)
const rhythmHasLengths = tokens => tokens.some(t => t !== "|" && RHYTHM_PIN.test(t) && RHYTHM_PIN.exec(t)[2]);
// The error for a [Rhythm] line that isRhythmOnlyLine rejected: names the first
// offending token, and when it's a bar line stuck to a pin ("@4|") says how to fix it.
function rhythmLineError(tokens, blockName) {
  const bad = tokens.find(t => !isRhythmToken(t));
  const where = `Notation block "${blockName}": `;
  if (bad && bad.includes("|")) {
    const spaced = bad.replace(/\|+/g, " | ").trim().replace(/\s+/g, " ");
    if (spaced.split(" ").every(isRhythmToken)) {
      return `${where}"${bad}" has a bar line stuck to it: write "${spaced}" (a "|" needs a space on each side in a [Rhythm] line, so "| :8@1" and not "|:8@1", which is a repeat sign).`;
    }
  }
  return `${where}a [Rhythm] line must be only position pins like "(@1.1 @2.1) | @1", each optionally with a note length before the @ (":8@1.1") — no pitches.${bad ? ` First thing that isn't a pin: "${bad}".` : ""}`;
}
function isPitchOnlyLine(tokens) {
  return tokens.length > 0 && tokens.every(t => !/[@|():]/.test(t)); // a ":N" duration makes a line self-timed (ADR 0015), never a pitch list to pair with a rhythm line
}

// Splices a rhythm line's position pins onto a pitch line's bare tokens,
// in order, producing the same fused text parseMelodyVoiceLine already
// understands — so the two-line form is sugar over the one-line form, not
// a second parser to maintain. "|" passes through untouched (doesn't
// consume a pitch); every other rhythm token gets the next pitch token
// spliced in between its own leading "("s and trailing ")"/pin.
function mergeRhythmAndPitchLines(rhythmTokens, pitchTokens) {
  const out = [];
  let pi = 0;
  for (const rt of rhythmTokens) {
    if (rt === "|") { out.push("|"); continue; }
    if (pi >= pitchTokens.length) {
      return { error: `The rhythm line has more position pins than the pitch line has pitches (${pitchTokens.length}).` };
    }
    const m = RHYTHM_PIN.exec(rt);
    out.push(m[1] + pitchTokens[pi] + (m[2] || "") + m[3] + m[4]); // pitch, then ":N" (if any), then the pin (ADR 0027)
    pi++;
  }
  if (pi < pitchTokens.length) {
    return { error: `The pitch line has more pitches (${pitchTokens.length}) than the rhythm line has position pins (${pi}).` };
  }
  return { text: out.join(" ") };
}

// ---- Repeat signs: "|:" opens, ":|" closes (":|x3" = 3 plays in total), ":|:" both ----
// A notation block can repeat a stretch of bars without writing it out again
// (ADR 0009). The signs are written in the "-" lines; the repeat structure
// belongs to the BLOCK (every voice shares one bar numbering), so each line
// that carries signs must carry the same ones. Notes are listed once per
// WRITTEN bar — the rhythm line owns the bars, so it owns the signs; a flat
// pitch line has no bars and carries none. The colon appears in no pitch,
// pin, chord or percussion token, so a sign can't be mistaken for one.
// extractRepeatMarks swaps every sign for a plain "|" BEFORE the shape tests
// (isRhythmOnlyLine, isPitchOnlyLine, mergeRhythmAndPitchLines) look at the
// line, so none of them needed to learn about repeats. `marks` records, for
// each sign, the number of bars written before it (its boundary index).
const MAX_REPEAT_TIMES = 32;
function extractRepeatMarks(text) {
  if (!text.includes(":")) return { text, marks: [] };
  let out = "", last = 0, barsBefore = 0;
  const marks = [];
  const flush = upTo => {
    const seg = text.slice(last, upTo);
    if (seg.replace(/\|/g, "").trim() !== "") barsBefore++;
    out += seg;
  };
  // A bar is a "|"-separated chunk with something in it — same rule
  // parseMelodyVoiceLine uses (.split("|").filter(Boolean)), so boundary
  // indexes agree with the parsed bars. Walk plain "|" too, to count bars.
  // (":|:" must come before "|:" and ":|" in the alternation.)
  // A sign needs a space where it meets other text (ADR 0031): "|:" must be
  // followed by whitespace or the end of the line, ":|" / ":|xN" / ":|:" must be
  // both preceded and followed by it. So "|:8@1" is a bar line and then a ":8@1"
  // length (ADR 0027), not a repeat-open glued to "8@1". spaceBarLines reports
  // glued signs as errors before this runs; this keeps the reading safe.
  const re = /(?<![^\s])(?::\|:|:\|(?:x(\d+))?)(?![^\s])|\|:(?![^\s])|\|/gi;
  let m;
  while ((m = re.exec(text))) {
    flush(m.index);
    last = m.index + m[0].length;
    if (m[0] === "|") { out += "|"; continue; }
    out += " | ";
    if (m[0] === "|:") marks.push({ kind: "open", at: barsBefore });
    else if (m[0] === ":|:") { marks.push({ kind: "close", at: barsBefore, times: 2 }); marks.push({ kind: "open", at: barsBefore }); }
    else marks.push({ kind: "close", at: barsBefore, times: m[1] === undefined ? 2 : Number(m[1]) });
  }
  flush(text.length);
  return { text: out, marks };
}

// A line's marks -> [{from, to, times}] (bar indexes, `to` exclusive), or
// {error}. A ":|" with no "|:" before it repeats from where the previous
// repeat ended, or from the first bar — the usual lead-sheet convention.
function buildRepeatSpans(marks) {
  const spans = [];
  let open = null, floor = 0;
  for (const mk of marks) {
    if (mk.kind === "open") {
      if (open !== null) return { error: 'Repeats can\'t be nested: a "|:" was opened inside another "|:".' };
      open = mk.at;
      continue;
    }
    const from = open !== null ? open : floor;
    if (mk.at <= from) return { error: 'A repeat has no bars in it (check the "|:" and ":|" positions).' };
    if (!(mk.times >= 2 && mk.times <= MAX_REPEAT_TIMES)) return { error: `A repeat count must be from 2 to ${MAX_REPEAT_TIMES} (":|x${mk.times}"; the count is the total number of plays).` };
    spans.push({ from, to: mk.at, times: mk.times });
    open = null; floor = mk.at;
  }
  if (open !== null) return { error: 'A "|:" is never closed — add a ":|" after the last bar to repeat.' };
  return { spans };
}

// A block's voices as PLAYED: each repeated stretch of bars repeated `times`
// in all, everything after it shifted later by the extra length. The voices
// in a block stay as written (that's what is drawn); only playback calls this.
// Returns { voices, endPos } — endPos in 16th units, over the expanded music.
function expandNotationRepeats(block, meterOrBeats) {
  const barLen = barUnits(meterOrBeats === undefined ? block.meter : meterOrBeats);
  const repeats = block.repeats || [];
  const writtenEnd = Math.max(0, ...block.voices.flat().map(ev => ev.pos + ev.dur));
  if (repeats.length === 0) return { voices: block.voices, endPos: writtenEnd };
  // Spans are ordered and disjoint, so what an event is shifted by is the
  // extra length of every repeat that ends at or before where it starts.
  const extraBefore = pos => repeats.reduce((n, r) => n + (pos >= r.to * barLen ? (r.times - 1) * (r.to - r.from) * barLen : 0), 0);
  const voices = block.voices.map(events => {
    const out = [];
    for (const ev of events) {
      const r = repeats.find(r => ev.pos >= r.from * barLen && ev.pos < r.to * barLen);
      const base = ev.pos + extraBefore(ev.pos);
      const passes = r ? r.times : 1, spanLen = r ? (r.to - r.from) * barLen : 0;
      for (let k = 0; k < passes; k++) out.push({ ...ev, pos: base + k * spanLen });
    }
    return out.sort((x, y) => x.pos - y.pos);
  });
  return { voices, endPos: writtenEnd + extraBefore(writtenEnd) };
}

// ---- Bar numbers and "play from bar N" (notation blocks) ----
// Bars are numbered 1-based as WRITTEN (a repeated stretch counts once).
function notationBarCount(block, meterOrBeats) {
  const writtenEnd = Math.max(0, ...block.voices.flat().map(ev => ev.pos + ev.dur));
  return Math.ceil(writtenEnd / barUnits(meterOrBeats === undefined ? block.meter : meterOrBeats));
}

// The written bar number sounding in each PLAYED bar, in order (so with
// |: A B :|x2 C it is [1, 2, 1, 2, 3]) — same expansion as expandNotationRepeats.
function notationPlayedBars(block, meterOrBeats) {
  const count = notationBarCount(block, meterOrBeats);
  const repeats = block.repeats || [];
  const out = [];
  for (let bar = 0; bar < count;) {
    const r = repeats.find(r => bar === r.from);
    if (!r) { out.push(bar + 1); bar++; continue; }
    for (let k = 0; k < r.times; k++) for (let b = r.from; b < r.to; b++) out.push(b + 1);
    bar = r.to;
  }
  return out;
}

// Where playback begins when starting from written bar `startBar` (1-based):
// `offset` is that bar's FIRST pass in 16th units of the expanded music
// (events before it are dropped; the rest play unchanged, so a start inside
// a repeat still plays the repeat's later passes), and `bars` lists
// { bar, at } — each played bar's written number and start time relative to
// the start — for lighting the number. A missing/out-of-range bar starts at the top.
function notationPlayPlan(block, meterOrBeats, startBar) {
  const barLen = barUnits(meterOrBeats === undefined ? block.meter : meterOrBeats);
  const played = notationPlayedBars(block, meterOrBeats);
  const i0 = Math.max(0, played.indexOf(startBar));
  return { offset: i0 * barLen, bars: played.slice(i0).map((bar, i) => ({ bar, at: i * barLen })) };
}

// ---- Line tags: "-[Notation]" (-[Notes] is deprecated), "-[Chords]", "-[Rhythm]" ----
// A notation voice line may start with an explicit tag saying what kind of
// line it is (always optional for notes — untagged lines behave exactly as
// they always have; REQUIRED only for a chord line written without
// brackets):
//   -[Notation] C4@1.1 B3 A G | F E D G   (the same as an untagged line; "-[Notes]" is the deprecated old name: it still reads, with a warning, because "Notes" is being kept for section notes)
//   -[Chords] C | G                       (bare chord names, no "[...]")
//   -[Chords] auto                        (names the chords for you — below)
//   -[Rhythm] (@1.1 @2.1 @2.3) | ...      (see below)
//   -[Perc]   1.1 2.3 4 | 2 3             (percussion hits)
//   -[Key] Ab                             (block key signature, same as a "Key: Ab" line)
// No chord is named Notes/Chords/Rhythm, so a tag can't be confused with a
// real "[C]"-style chord token.
const LINE_TAG_RE = /^\[(notation|notes|chords|rhythm|perc|key|tag)\]\s*/i; // "notation" and the deprecated "notes" give the same tag
function splitLineTag(text) {
  const m = LINE_TAG_RE.exec(text);
  return m ? { tag: m[1].toLowerCase() === "notation" ? "notes" : m[1].toLowerCase(), deprecated: m[1].toLowerCase() === "notes", text: text.slice(m[0].length).trim() } : { tag: null, text };
}

// What to write instead of an old-style untagged "-" line, for the warning.
function untaggedLineAdvice(text) {
  const tokens = text.split(/\s+/).filter(Boolean);
  const chordTok = t => t === "|" || /^\[[^\],]+\](@\d+(\.\d+)?)?$/.test(t);
  const short = text.length > 40 ? text.slice(0, 40) + "…" : text;
  let tag, body = text;
  if (tokens.some(t => t !== "|") && tokens.every(chordTok)) { tag = "Chords"; body = text.replace(/\[([^\],]+)\]/g, "$1"); }
  else if (isRhythmOnlyLine(tokens)) tag = "Rhythm";
  else if (tokens.every(isPercussionToken)) tag = "Perc";
  else tag = "Notation";
  const fixed = body.length > 40 ? body.slice(0, 40) + "…" : body;
  return `"- ${short}" has no tag — write it as "-[${tag}] ${fixed}".`;
}

// "C | Am7@3 G" -> "[C] | [Am7]@3 [G]" — wraps each bare chord name in the
// brackets parseMelodyChainLink already reads as a chord symbol, so a
// tagged chord line is sugar over the bracketed form, not a second parser.
function bracketChordTokens(text) {
  return text.split(/\s+/).filter(Boolean).map(tok => {
    if (tok === "|" || tok.startsWith("[")) return tok;
    const m = /^(.*?)(@\d+(?:\.\d+)?)?$/.exec(tok);
    return `[${m[1]}]${m[2] || ""}`;
  }).join(" ");
}

// "[Chords] auto": works out the chord names from the notes of the OTHER
// voices in the block. At every moment a note starts, whatever pitches
// are sounding across all voices are matched against the triad/7th shapes
// below (root position or any inversion — the bass note breaks ties, e.g.
// C6 vs Am7); a new label is emitted when the recognised chord differs
// from the last one. Moments that match no shape (fewer than 3 different
// notes, or an unusual stack) emit nothing — no wrong guess. Returns the
// same chord-symbol events a hand-written chord line would.
const AUTO_CHORD_SHAPES = ["", "m", "dim", "aug", "sus2", "sus4", "7", "maj7", "m7", "mmaj7", "ø7", "dim7"];
let autoChordTemplates = null;
function autoChordTemplatesList() {
  if (!autoChordTemplates) {
    autoChordTemplates = AUTO_CHORD_SHAPES.map(suffix => {
      const parsed = parseChordSymbol("C" + suffix);
      const pcs = new Set(buildChord(parsed.chord).tones.map(t => t.interval % 12));
      return { chord: parsed.chord, pcs };
    });
  }
  return autoChordTemplates;
}
function identifyChordFromPitches(pitches) {
  const pcOf = p => pitchClassOf(p.letter, p.acc);
  const sounding = new Set(pitches.map(pcOf));
  if (sounding.size < 3) return null;
  const bass = pitches.reduce((lo, p) => (midiFromPitch(p.letter, p.acc, p.octave) < midiFromPitch(lo.letter, lo.acc, lo.octave) ? p : lo));
  let best = null;
  for (const t of autoChordTemplatesList()) {
    if (t.pcs.size !== sounding.size) continue;
    for (const rootPc of sounding) {
      if (![...t.pcs].every(i => sounding.has((rootPc + i) % 12))) continue;
      const score = rootPc === pcOf(bass) ? 0 : 1; // prefer the bass as root; else first template wins
      if (!best || score < best.score) best = { score, rootPc, chord: t.chord };
    }
  }
  if (!best) return null;
  const spelled = pitches.find(p => pcOf(p) === best.rootPc); // keep the notes' own spelling (Eb stays Eb)
  return { root: spelled.letter + (spelled.acc === 1 ? "#" : spelled.acc === -1 ? "b" : ""), chord: best.chord };
}
function autoChordVoice(voices) {
  const pitched = voices.filter(v => v && v.some(ev => ev.pitches));
  const onsets = [...new Set(pitched.flatMap(v => v.filter(ev => ev.pitches).map(ev => ev.pos)))].sort((a, b) => a - b);
  const end = Math.max(0, ...pitched.flatMap(v => v.map(ev => ev.pos + ev.dur)));
  const events = [];
  let lastName = null;
  for (const t of onsets) {
    const sounding = pitched.flatMap(v => v.filter(ev => ev.pitches && ev.pos <= t && t < ev.pos + ev.dur).flatMap(ev => ev.pitches));
    const id = identifyChordFromPitches(sounding);
    if (!id) continue;
    const name = id.root + JSON.stringify(id.chord);
    if (name === lastName) continue;
    lastName = name;
    events.push({ pos: t, dur: 0, chordSymbol: { root: id.root, chord: id.chord } });
  }
  events.forEach((ev, i) => { ev.dur = (i + 1 < events.length ? events[i + 1].pos : end) - ev.pos; });
  return events;
}

// A section's chart lines -> rows, each `{ measures, lyrics, repeatCount }`
// — lyrics is `{ text, variant }[]`, variant null unless tagged (see
// LYRIC_VARIANT_RE above). Bar lines (containing "|", or a bare "N.C.")
// start a new row; a "||" mid-line also forces a row break. A
// ">"-prefixed line attaches as one more lyric line on the most recently
// started row (several such lines can share one row).
function parseSectionLines(lines, meterOrBeats, opts = {}) {
  const baseMeter = asMeter(meterOrBeats), beatsPerMeasure = baseMeter.beats;
  const rows = [];
  const warnings = [];
  const warningViews = {};
  let cutLine = null; // the rows of the last chord line, when repeat signs cut it into several (ADR 0017)
  let cutUsed = null; // its pass slots already taken, per verse tag (ADR 0021)
  for (const line of lines) {
    if (line.startsWith(">")) {
      if (rows.length === 0) continue; // a lyric line with no chord row above it — ignore
      if (cutLine) { attachBlockLyrics(cutLine, [line], "", warnings, "the chord line", { beatsPerMeasure: baseMeter, legacy: opts.legacy, where: opts.where || "Chart", slots: true, used: cutUsed, warningViews }); continue; }
      const { text, variant, view } = readLyricTags(line.slice(1).trim());
      const from = warnings.length;
      checkLyricLine(text, rows[rows.length - 1].measures.length, baseMeter, opts.where || "Chart", opts.legacy || warnings, warnings);
      noteWarningViews(warningViews, warnings, from, view);
      rows[rows.length - 1].lyrics.push(view ? { text, variant, view } : { text, variant });
      continue;
    }

    let workingLine = line;
    const repeatCount = 1;
    const repeatMatch = REPEAT_SUFFIX_RE.exec(workingLine);
    if (repeatMatch) {
      // The old "[Nx]" row suffix (ADR 0017): report it, read the line without it.
      if (opts.legacy) opts.legacy.push(legacyRepeatMessage(opts.where || "Chart", opts.origLine || line));
      workingLine = workingLine.slice(0, repeatMatch.index).trim();
    }
    if (!opts.origLine) {
      // (-[Chords]-fed lines are spaced where the block's lines are read.)
      const sp = spaceBarLines(workingLine);
      if (sp.glued.length) {
        if (opts.legacy) for (const g of sp.glued) opts.legacy.push(gluedBarMessage(opts.where || "Chart", g));
        workingLine = sp.text;
      }
    }
    if (!opts.skipEmptyBarCheck && countEmptyBars(workingLine) > 0) warnings.push(emptyBarWarning(workingLine));

    // Repeat signs (ADR 0017): read as in a notation block, then the line is
    // parsed as if they were plain "|" and its rows cut at the spans below.
    const { text: signless, marks } = extractRepeatMarks(workingLine);
    let spans = [];
    if (marks.length) {
      const built = buildRepeatSpans(marks);
      if (built.error) return { error: built.error };
      spans = built.spans;
      workingLine = signless.trim();
    }
    const firstRow = rows.length;
    const ncCore = marks.length ? workingLine.replace(/^[\s|]+|[\s|]+$/g, "") : workingLine;
    if (NC_RE.test(ncCore)) {
      const measure = [{ rest: true, beat: 1, sixteenth: 1 }];
      stampMeter(measure, baseMeter);
      rows.push({ measures: [measure], lyrics: [], repeatCount });
    } else for (const segment of workingLine.split("||").map(s => s.trim()).filter(Boolean)) {
      const measures = [];
      let lastEvents = null;
      for (const rawBar of segment.split("|").map(b => b.trim()).filter(Boolean)) {
        // A leading "(<N>)" on a bar — e.g. "(3) Ab" — overrides the song's
        // normal beat count for just this one bar (a stray 3/4 measure
        // dropped into an otherwise 4/4 tune, etc). Falls back to the
        // song-wide count when not given.
        // ADR 0030 adds "(n/d)" and "(a+b+c)" (see parseBarMeterOverride).
        const beatCountMatch = /^\(([\d+/]+)\)\s*/.exec(rawBar);
        let barMeter = baseMeter;
        if (beatCountMatch) {
          const o = parseBarMeterOverride(beatCountMatch[1], baseMeter);
          if (o.error) return { error: o.error };
          barMeter = o.meter;
        }
        const barBeats = barMeter.beats;
        const bar = beatCountMatch ? rawBar.slice(beatCountMatch[0].length).trim() : rawBar;

        let events;
        const repeatTailMatch = /^%(\d+)?$/.exec(bar);
        if (bar === "-") {
          // A bare "-" holds the previous bar's LAST chord through this
          // whole bar too, same as "%1" — but shown as nothing but the
          // ordinary beat-number markers, no chord symbol repeated, since
          // nothing new is actually happening here.
          if (!lastEvents || lastEvents.length === 0) return { error: `"-" has no previous bar to hold in "${segment}".` };
          const last = lastEvents[lastEvents.length - 1];
          events = [{ ...last, beat: 1, sixteenth: 1, hold: true }];
        } else if (repeatTailMatch) {
          if (!lastEvents) return { error: `"${bar}" has no previous bar to repeat in "${segment}".` };
          if (repeatTailMatch[1] === undefined) {
            // Plain "%" — exact copy of the whole previous bar, same
            // beats/16ths it already had.
            events = lastEvents.map(ev => ({ ...ev }));
          } else {
            // "%<N>" — just the LAST N chords of the previous bar (e.g.
            // "%1" holds only its final chord), refit evenly across this
            // new bar the same way a fresh unpinned bar would be.
            const n = Number(repeatTailMatch[1]);
            if (n < 1 || n > lastEvents.length) {
              return { error: `"${bar}" asks for the last ${n} chord(s), but the previous bar only has ${lastEvents.length}.` };
            }
            const tail = lastEvents.slice(-n);
            events = tail.map((ev, i) => ({ ...ev, beat: 1 + Math.round((i * barBeats) / n), sixteenth: 1 }));
          }
        } else {
          const result = parseBar(bar, barMeter);
          if (result.error) return { error: result.error };
          events = result.events;
        }
        stampMeter(events, barMeter);
        measures.push(events);
        lastEvents = events;
      }
      if (measures.length > 0) rows.push({ measures, lyrics: [], repeatCount });
    }
    cutLine = null;
    if (spans.length) {
      const cut = splitRowsAtRepeats(rows.slice(firstRow), spans);
      if (cut.error) return { error: cut.error };
      rows.splice(firstRow, rows.length - firstRow, ...cut.rows);
      if (cut.rows.length > 1 || cut.rows.some(r => r.repeatCount > 1)) { cutLine = cut.rows; cutUsed = new Map(); }
    }
  }
  if (rows.length === 0) return { error: "No chords found." };
  return { rows, warnings, warningViews };
}

// An empty bar ("Dm | | G": two bar lines with nothing between) used to
// vanish silently from the chart. It is still left out, but now warned about
// (ADR 0014). Counts only gaps with chord content before AND after them, and
// only between two plain "|" — a repeat sign ("|:", ":|x2") next to a "|" is
// not an empty bar, and a row break "||" has no gap.
function countEmptyBars(text) {
  const re = /:\|:|\|:|:\|(?:x\d+)?|\|\||\|/gi;
  let last = 0, prev = null, hasContent = false, pending = 0, count = 0, m;
  while ((m = re.exec(text))) {
    const gap = text.slice(last, m.index);
    if (gap.trim() !== "") { hasContent = true; count += pending; pending = 0; }
    else if (hasContent && prev === "|" && m[0] === "|" && gap.length > 0) pending++;
    prev = m[0]; last = m.index + m[0].length;
  }
  if (text.slice(last).trim() !== "") count += pending;
  return count;
}
function emptyBarWarning(text) {
  const short = text.length > 40 ? text.slice(0, 40) + "…" : text;
  return `"${short}" has an empty bar (two "|" with nothing between) — it is skipped. Write "%" to repeat the previous bar or "-" to hold its chord, or remove the extra "|".`;
}

// Abbreviates a section name to its word-initials, e.g. "Guitar Solo" ->
// "GS", "Verse" -> "V" — short enough to sit in a small structure-nav
// chip while still hinting at the section under a glance/hover. Used both
// for rendering chips (progressions.html) and for resolving a Structure:
// entry like "B2" back to a section (resolveStructureEntry below).
//
// Convention: name numbered sections with digits ("Verse 1", "Verse 2" ->
// "V1", "V2"), NOT Roman numerals ("Verse I"/"Verse II" would both be
// "VI"). Names that still collide ("Intro"/"Interlude" -> "I") are fixed
// with a "(XYZ)" marker; sectionAbbreviationWarnings below flags them.
function abbreviateSectionName(name) {
  const initials = name.trim().split(/\s+/).map(w => w[0]).join("").toUpperCase();
  return initials || "?";
}

// A standalone "(XYZ)" line right after a section heading — its own line,
// nothing else on it — sets that section's structure-nav abbreviation
// explicitly (see renderStructureNav in progressions.html), instead of
// the auto-abbreviation (initials of each word). Needed wherever two
// section names would otherwise collide, e.g. "Intro" and "Interlude"
// both auto-abbreviate to "I" — write "(Int)" under Interlude to tell
// them apart. Must start with a letter (not a digit) so it can't be
// confused with a bar's own leading "(<N>)" beat-count override (that
// always has chord content after it on the same line; this never does).
const SECTION_ABBR_RE = /^\(([A-Za-z][A-Za-z0-9]*)\)$/;

// Full chart body (everything after the Title/Artist/Beats header) -> named
// sections, each with its own rows. A line ending in ":" (and containing no
// "|") starts a new section; every other non-blank line is a chart line.
const NOTATION_KEY_RE = /^Key:\s*(.+)$/i;
// ADR 0030 section settings: "-[Time] 7/8 3+2+2" and "-[BPM] 90" (read out of a section before its lines are classified).
const SECTION_TIME_RE = /^-\[(time|bpm)\]\s*(.*)$/i;
const SECTION_SETTING_RE = /^-\[(time|bpm|key|tag)\]/i;

function parseSongSections(text, meterOrBeats) {
  // Old "[Nx]" row suffixes (ADR 0017) are collected as the sections are read,
  // so one error lists every one, plus the first other parse error if any.
  const legacy = [];
  const r = parseSongSectionsInner(text, asMeter(meterOrBeats), legacy);
  if (!legacy.length) return r;
  return { error: [...legacy, r.error].filter(Boolean).join("\n") };
}

function parseSongSectionsInner(text, headerMeter, legacy) {
  const lines = text.split("\n");
  const rawSections = [];
  const continuationWarnings = [];
  let current = { name: "", abbr: null, key: null, time: null, bpm: null, lines: [] };
  let afterBlank = false; // a blank line since the last chart line ends a continuation
  for (const raw of lines) {
    const trimmed = raw.trim();
    if (trimmed === "") { afterBlank = true; continue; }
    // Continuation line (ADR 0010): an indented line extends the "-" line
    // above it, joined with a space, so a long voice can be wrapped.
    if (/^[ \t]/.test(raw) && !trimmed.endsWith(":")) {
      const prev = current.lines.length ? current.lines[current.lines.length - 1] : null;
      if (prev !== null && prev.startsWith("-") && !afterBlank) {
        current.lines[current.lines.length - 1] = prev + " " + trimmed;
        continue;
      }
      if (current.lines.some(l => l.startsWith("-"))) {
        continuationWarnings.push(`Section "${current.name}": the indented line "${trimmed.length > 30 ? trimmed.slice(0, 30) + "…" : trimmed}" continues nothing and is ignored — an indented line must directly follow a "-" line (no blank line between).`);
        afterBlank = false;
        continue;
      }
    }
    afterBlank = false;
    const headingMatch = !trimmed.includes("|") && !trimmed.startsWith(">") && /^(.+):$/.exec(trimmed);
    const keyMatch = current.lines.length === 0 && current.key === null && NOTATION_KEY_RE.exec(trimmed);
    if (headingMatch) {
      if (current.lines.length > 0 || current.name) rawSections.push(current);
      current = { name: headingMatch[1].trim(), abbr: null, key: null, time: null, bpm: null, lines: [] };
    } else if (current.lines.length === 0 && current.abbr === null && SECTION_ABBR_RE.test(trimmed)) {
      current.abbr = SECTION_ABBR_RE.exec(trimmed)[1];
    } else if (keyMatch) {
      current.key = keyMatch[1].trim();
    } else if (SECTION_TIME_RE.test(trimmed)) {
      // ADR 0030: "-[Time] 7/8 [3+2+2]" and "-[BPM] N" are section lines like "-[Key]": no voice, no staff.
      const [, tag, rest] = SECTION_TIME_RE.exec(trimmed);
      const isTime = tag.toLowerCase() === "time";
      const where = `Section "${current.name}"`;
      if (current.lines.some(l => !SECTION_SETTING_RE.test(l))) return { error: `${where}: a -[${isTime ? "Time" : "BPM"}] line must come before the section's first bar line.` };
      if (isTime ? current.time !== null : current.bpm !== null) return { error: `${where} has two -[${isTime ? "Time" : "BPM"}] lines; a section has one.` };
      if (isTime) {
        const t = parseTimeSpec(rest, `${where}: -[Time]`);
        if (t.error) return { error: t.error };
        current.time = t.meter;
      } else {
        if (!/^\d+(\.\d+)?$/.test(rest) || Number(rest) <= 0) return { error: `${where}: -[BPM] needs a number of beats a minute, like "-[BPM] 120".` };
        current.bpm = Number(rest);
      }
    } else {
      current.lines.push(trimmed);
    }
  }
  if (current.lines.length > 0 || current.name) rawSections.push(current);
  if (rawSections.length === 0) return { error: "No chords found." };

  const sections = [], notationBlocks = [], lyricsBlocks = [], warnings = [...continuationWarnings];
  const fromNotationSections = [];
  const warningViews = {}; // warning text -> the view ("rehearsal" / "live") its line or section belongs to
  for (const s of rawSections) {
    // ADR 0025: "-[Tag] rehearsal|live" tags the whole section. It is read here,
    // before the section's shape is decided, so it fits any kind of section.
    s.view = null;
    let tagSeen = false;
    s.lines = s.lines.filter(l => {
      const t = /^-\s*\[tag\]\s*(.*)$/i.exec(l);
      if (!t) return true;
      const where = `Section "${s.name}": -[Tag]`;
      if (tagSeen) { warnings.push(`${where} appears twice; the second one is ignored.`); return false; }
      tagSeen = true;
      const words = t[1].split(/\s+/).filter(Boolean).map(w => w.toLowerCase());
      const known = words.filter(w => w === "rehearsal" || w === "live");
      for (const w of words) if (!known.includes(w)) warnings.push(`${where} doesn't know "${w}" (use rehearsal or live); it is ignored.`);
      if (words.length === 0) warnings.push(`${where} needs a word: rehearsal or live.`);
      else if (known.includes("rehearsal") && known.includes("live")) warnings.push(`${where} says both rehearsal and live; the tag is ignored.`);
      else if (known.length) s.view = known[0];
      return false;
    });
    if (s.lines.length === 0) continue; // a heading with no chart lines under it
    const secMeter = s.time || headerMeter; // this section's meter
    if (s.lines.every(l => l.startsWith(">"))) {
      const lyricParts = s.lines.map(l => splitViewTag(l.slice(1).trim()));
      lyricsBlocks.push({
        name: s.name,
        lines: lyricParts.map(p => p.text.split("|").map(bar => bar.trim()).filter(Boolean)),
        ...(lyricParts.some(p => p.view) ? { views: lyricParts.map(p => p.view) } : {}),
        ...(s.view ? { view: s.view } : {}),
      });
      continue;
    }
    // ADR 0016: "-" lines with ">" lines are still a notation block; the ">"
    // lines are lyrics for the chart rows its -[Chords] line makes.
    if (s.lines.some(l => l.startsWith("-")) && s.lines.every(l => l.startsWith("-") || l.startsWith(">"))) {
      const lyricLines = s.lines.filter(l => l.startsWith(">"));
      s.lines = s.lines.filter(l => l.startsWith("-"));
      // Fold rhythm lines into pitch lines, resolve line tags, and mark
      // "[Chords] auto" lines for later — all before anything else looks at
      // these (see isRhythmOnlyLine above and "Line tags" below it).
      //   - an untagged rhythm-only line + the untagged pitch-only line right
      //     after it zip together (the original two-line form), and
      //   - a "[Rhythm]" line stays in force for EVERY pitch-only line below
      //     it, until the next "[Rhythm]" line (one rhythm, several voices).
      const tagged = s.lines.map(l => {
        const t = splitLineTag(l.slice(1).trim());
        if (t.tag === "key") return t;
        // ADR 0025: an optional "(rehearsal)" / "(live)" right after the marker.
        const v = splitViewTag(t.text);
        t.text = v.text.trim();
        const sp = spaceBarLines(t.text);
        if (sp.glued.length) {
          for (const g of sp.glued) legacy.push(gluedBarMessage(`Notation block "${s.name}"`, g));
          t.text = sp.text;
        }
        // Repeat signs become plain "|" here so the shape tests below see an ordinary line.
        const { text, marks } = extractRepeatMarks(t.text);
        return { ...t, text, marks, orig: t.text, view: v.view };
      });
      if (tagged.some(t => t.deprecated)) warnings.push(`Notation block "${s.name}": "-[Notes]" is the old name of this line; write "-[Notation]" (the editor's "Notes → Notation" button converts a whole song). "Notes" is being kept for section notes.`);
      if (s.key) warnings.push(`Notation block "${s.name}": the "Key: ${s.key}" line is the old form — replace it with a line "-[Key] ${s.key}".`);
      const warnUntagged = text => warnings.push(`Notation block "${s.name}": ${untaggedLineAdvice(text)}`);
      const items = []; // { text, auto? }
      let stickyRhythm = null;
      const lineMarks = []; // one entry per line that carries repeat signs: { marks, what }
      let blockKey = s.key; // from a standalone "Key:" line, or a "-[Key]" line below
      for (let i = 0; i < tagged.length; i++) {
        const { tag, text, marks = [], orig, view } = tagged[i];
        const pushItem = (it, v = view) => items.push(v ? { ...it, view: v } : it);
        const tokens = text.split(/\s+/).filter(Boolean);
        const barless = tokens.filter(t => t !== "|");
        if (marks.length && tag !== "rhythm" && tag !== "chords" && tag !== "perc" && isPitchOnlyLine(barless)
            && !barless.some(t => t.startsWith("[")) && !barless.every(isPercussionToken)) {
          return { error: `Notation block "${s.name}": a pitch line has no bars, so it can't carry repeat signs — put them on the [Rhythm] line (or write the notes with their positions).` };
        }
        if (tag === "key") {
          if (!text) return { error: `Notation block "${s.name}": [Key] needs a key name, like "-[Key] Ab".` };
          if (blockKey) return { error: `Notation block "${s.name}" sets its key twice (a Key: line and a [Key] line, or two [Key] lines).` };
          blockKey = text;
          continue;
        }
        if (tag === "rhythm") {
          if (!isRhythmOnlyLine(tokens)) return { error: rhythmLineError(tokens, s.name) };
          stickyRhythm = tokens;
          if (marks.length) lineMarks.push({ marks, what: "the [Rhythm] line" });
          continue;
        }
        if (marks.length) lineMarks.push({ marks, what: `the line "${text.replace(/^[\s|]+/, "").slice(0, 30)}…"` });
        if (tag === "perc") { pushItem({ text, perc: true }); continue; }
        if (tag === "chords") {
          if (tokens.length === 1 && tokens[0].toLowerCase() === "auto") pushItem({ text: "", auto: true });
          else pushItem({ text: "", chords: true, chartText: text.replace(/\[(?!\d+x\])([^\],]+)\]/gi, "$1"), orig });
          continue;
        }
        if (!tag) warnUntagged(text);
        if (stickyRhythm && !isPitchOnlyLine(tokens) && rhythmHasLengths(stickyRhythm) && tokens.some(t => /:\d/.test(t))) {
          warnings.push(`Notation block "${s.name}": this line has its own :N, so the [Rhythm] line above is not applied to it.`);
        }
        if (stickyRhythm && isPitchOnlyLine(tokens)) {
          const merged = mergeRhythmAndPitchLines(stickyRhythm, tokens);
          if (merged.error) return { error: `Notation block "${s.name}": ${merged.error}` };
          pushItem({ text: merged.text });
          continue;
        }
        const next = i + 1 < tagged.length ? tagged[i + 1] : null;
        const nextTokens = next && (next.tag === null || next.tag === "notes") ? next.text.split(/\s+/).filter(Boolean) : null;
        if (!tag && nextTokens && isRhythmOnlyLine(tokens) && isPitchOnlyLine(nextTokens)) {
          const merged = mergeRhythmAndPitchLines(tokens, nextTokens);
          if (merged.error) return { error: `Notation block "${s.name}": ${merged.error}` };
          pushItem({ text: merged.text }, next.view || view);
          i++; // consumed the pitch line too
        } else {
          pushItem({ text });
        }
      }
      const contents = items.map(it => it.text);
      const isPerc = items.map(it => it.perc || (!it.auto && !it.chords && it.text.split(/\s+/).every(isPercussionToken)));
      if (items.some(it => it.auto || it.chords) && isPerc.some(Boolean)) {
        return { error: `Notation block "${s.name}" mixes percussion hits and chord lines — keep each block one or the other.` };
      }
      if (isPerc.some(Boolean) && !isPerc.every(Boolean)) {
        return { error: `Notation block "${s.name}" mixes percussion hits and melody notes — keep each block one or the other.` };
      }
      const percussion = isPerc[0];
      if (percussion && contents.length > 2) {
        return { error: `Percussion notation block "${s.name}" has ${contents.length} voices — at most 2 (one above, one below the line) are supported.` };
      }
      let keySignature = { accidentals: {}, tonic: "C", scale: "major" };
      if (blockKey) {
        const parsedKey = parseKeySignature(blockKey);
        if (parsedKey.error) return { error: parsedKey.error };
        if (parsedKey.warning) warnings.push(`Notation block "${s.name}": ${parsedKey.warning}`);
        keySignature = { accidentals: parsedKey.accidentals, tonic: parsedKey.tonic, scale: parsedKey.scale };
      }
      const voices = [];
      for (let vi = 0; vi < items.length; vi++) {
        if (items[vi].auto) { voices.push(null); continue; } // filled in below, once the other voices exist
        if (items[vi].chords) {
          // ADR 0014: a hand-written chord line is read ONCE, with the chart
          // grammar; the staff's label voice is built from those same measures.
          const parsed = parseChordsLine(items[vi], secMeter, legacy, `Notation block "${s.name}"`);
          if (parsed.error) return { error: `Notation block "${s.name}": ${parsed.error}` };
          if (parsed.warnings.length) warnings.push(...parsed.warnings.map(w => `Notation block "${s.name}": ${w}`));
          Object.assign(items[vi], { rows: parsed.rows });
          voices.push(parsed.events);
          continue;
        }
        const l = contents[vi];
        const result = percussion ? parsePercussionVoiceLine(l, secMeter) : parseMelodyVoiceLine(l, secMeter);
        if (result.error) return { error: result.error };
        voices.push(result.events);
      }
      if (items.some(it => it.auto)) {
        const auto = autoChordVoice(voices);
        if (auto.length === 0) return { error: `Notation block "${s.name}": [Chords] auto found no chord in the notes (it needs 3+ different notes sounding together, as a triad or 7th).` };
        items.forEach((it, vi) => { if (it.auto) voices[vi] = auto; });
      }
      // Repeat signs: every line that has them must describe the same repeats (see extractRepeatMarks).
      let repeats = [], repeatsFrom = null;
      for (const lm of lineMarks) {
        const built = buildRepeatSpans(lm.marks);
        if (built.error) return { error: `Notation block "${s.name}": ${built.error}` };
        if (repeatsFrom === null) { repeats = built.spans; repeatsFrom = lm; }
        else if (JSON.stringify(built.spans) !== JSON.stringify(repeats)) {
          return { error: `Notation block "${s.name}": repeat signs disagree between ${repeatsFrom.what} and ${lm.what} — every voice in a block shares one set of repeats.` };
        }
      }
      const voiceViews = items.map(it => it.view || null);
      notationBlocks.push({ name: s.name, percussion, keySignature, voices, repeats, meter: secMeter, bpm: s.bpm, ...(voiceViews.some(Boolean) ? { voiceViews } : {}), ...(s.view ? { view: s.view } : {}) });
      // ADR 0012: the block's chords also fill the chart — a hand-written
      // line is read with the chart grammar, "auto" from its named chords.
      const fed = chordsFeedingChart(items, voices, repeats, secMeter);
      if (fed.error) return { error: `Notation block "${s.name}": ${fed.error}` };
      if (lyricLines.length) {
        if (!fed.rows) warnings.push(`Notation block "${s.name}": lyrics need a -[Chords] line to attach to, so its ">" lines are ignored — add "-[Chords] ..." or "-[Chords] auto".`);
        else attachBlockLyrics(fed.rows, lyricLines, s.name, warnings, undefined, { beatsPerMeasure: secMeter, legacy, warningViews });
      }
      if (fed.rows) { const sec = { name: s.name, abbr: s.abbr, rows: fed.rows, fromNotation: true, meter: secMeter, bpm: s.bpm, ...(s.view ? { view: s.view } : {}) }; sections.push(sec); fromNotationSections.push(sec); }
      continue;
    }
    const result = parseSectionLines(s.lines, secMeter, { legacy, where: `Section "${s.name}"` });
    if (result.error) return { error: result.error };
    warnings.push(...result.warnings.map(w => {
      const full = w.startsWith(`Section "${s.name}"`) ? w : `Section "${s.name}": ${w}`;
      if (result.warningViews && result.warningViews[w]) warningViews[full] = result.warningViews[w];
      return full;
    }));
    sections.push({ name: s.name, abbr: s.abbr, rows: result.rows, meter: secMeter, bpm: s.bpm, ...(s.view ? { view: s.view } : {}) });
  }
  if (sections.length === 0 && notationBlocks.length === 0 && lyricsBlocks.length === 0) {
    return { error: "No chords found." };
  }
  for (const fs of fromNotationSections) {
    if (sections.some(o => o !== fs && !o.fromNotation && (o.name || "").trim().toLowerCase() === fs.name.trim().toLowerCase())) {
      warnings.push(`Section "${fs.name}" is written twice: once as a chart section and once as the -[Chords] line of a notation block. Both are kept and play one after the other; delete one.`);
    }
  }
  // Whatever a tagged section warns about is hidden with it.
  for (const s of rawSections) {
    if (!s.view) continue;
    for (const w of warnings) {
      if ((w.startsWith(`Section "${s.name}"`) || w.startsWith(`Notation block "${s.name}"`)) && !warningViews[w]) warningViews[w] = s.view;
    }
  }
  return { sections, notationBlocks, lyricsBlocks, warnings, warningViews };
}

// ADR 0016/0021: the ">" lines of a notation block, or of a chart chord line
// cut into rows by repeat signs, become lyric lines on those rows. A line is
// split on "||" into one segment per row; a "(V1)" tag at its start covers
// every segment. When repeat signs cut the line (`check.slots`, or a block
// with a repeat), the lines fill pass slots, not rows: a row has `repeatCount`
// slots, a line starts on the first row that still has a free slot for its tag
// and each segment takes the next free slot of its row (`check.used` keeps
// the taken slots across calls). Each lyric gets `pass`, its 0-based slot.
function attachBlockLyrics(rows, lyricLines, blockName, warnings, src = "the -[Chords] line", check = {}) {
  const where = check.where || (blockName ? `Notation block "${blockName}"` : "Chart");
  const slotMode = check.slots !== undefined ? check.slots : (rows.some(r => r.repeatCount > 1));
  const used = check.used || new Map(); // verse tag -> taken slots per row
  const slotsOf = (row) => Math.max(1, row.repeatCount || 1);
  const prefix = blockName ? `Notation block "${blockName}": a` : "A";
  let pending = null; // the previous line's { from, view }, flushed when the next starts (the loop has early continues)
  const flush = () => { if (pending && check.warningViews) noteWarningViews(check.warningViews, warnings, pending.from, pending.view); pending = null; };
  for (const line of lyricLines) {
    flush();
    const { text, variant, view } = readLyricTags(line.slice(1).trim());
    pending = { from: warnings.length, view };
    const segments = text.split("||").map(t => t.trim());
    const tagKey = variant || "";
    if (slotMode && !used.has(tagKey)) used.set(tagKey, rows.map(() => 0));
    const taken = slotMode ? used.get(tagKey) : null;
    let start = 0;
    if (slotMode) {
      start = rows.findIndex((r, i) => taken[i] < slotsOf(r));
      if (start < 0) {
        const total = rows.reduce((n, r) => n + slotsOf(r), 0);
        const where1 = rows.map((r, i) => `row ${i + 1} x${slotsOf(r)}`).join(", ");
        warnings.push(`${prefix} ">" lyric line has no free pass to go on (${src} makes ${total} slot${total === 1 ? "" : "s"} for ${variant ? `(${variant})` : "untagged lines"}: ${where1}); the extra line is ignored.`);
        continue;
      }
    }
    const avail = rows.length - start;
    if (segments.length > avail) {
      warnings.push(start === 0
        ? `${prefix} ">" lyric line has ${segments.length} row segments (split by "||") but ${src} makes only ${rows.length} chart row${rows.length === 1 ? "" : "s"}; the extra segments are ignored.`
        : `${prefix} ">" lyric line has ${segments.length} row segments (split by "||") but starts on row ${start + 1} of ${rows.length}; the extra segments are ignored.`);
    }
    segments.slice(0, avail).forEach((seg, j) => {
      const i = start + j;
      let pass;
      if (slotMode) {
        if (taken[i] >= slotsOf(rows[i])) {
          warnings.push(`${prefix} ">" lyric line has no free pass on row ${i + 1} (it has ${slotsOf(rows[i])} slot${slotsOf(rows[i]) === 1 ? "" : "s"} for ${variant ? `(${variant})` : "untagged lines"}); that segment is ignored.`);
          return;
        }
        pass = taken[i]++;
      }
      if (!seg) return;
      if (check.beatsPerMeasure) checkLyricLine(seg, rows[i].measures.length, check.beatsPerMeasure, where, check.legacy || warnings, warnings, slotMode && segments.length === 1 ? { passRow: i + 1 } : {});
      const lyric = slotMode ? { text: seg, variant, pass } : { text: seg, variant };
      if (view) lyric.view = view;
      rows[i].lyrics.push(lyric);
    });
  }
  flush();
}

// One hand-written "-[Chords]" line -> { rows, events, spans, warnings } or
// { error } (ADR 0014). The text is read once by parseSectionLines, so every
// chart bar form works ("%", "%N", "-", "N.C.", "||").
// `events` is the staff's chord-label voice, in 16th units like every other
// voice: a chord sits at bar*barLen + (beat-1)*upb + (sixteenth-1); a "-" bar
// draws no new label; an "N.C." bar draws an "N.C." label (chordSymbol.nc).
function parseChordsLine(item, meterOrBeats, legacy, where) {
  const mt = asMeter(meterOrBeats), beatsPerMeasure = mt.beats;
  if (item.chartText.split("|").some(b => /^\s*\([\d+/]+\)/.test(b))) {
    return { error: `per-bar beat counts such as (3) aren't supported in a -[Chords] line yet.` };
  }
  const r = parseSectionLines([item.chartText], mt, { skipEmptyBarCheck: true, legacy, where, origLine: "-[Chords] " + item.orig });
  if (r.error) return { error: r.error };
  const warnings = countEmptyBars(item.orig.replace(REPEAT_SUFFIX_RE, "")) > 0 ? [emptyBarWarning(item.orig)] : [];
  const barLen = barUnits(mt);
  const events = [];
  let bar = 0;
  for (const row of r.rows) {
    for (const m of row.measures) {
      for (const ev of m) {
        if (ev.hold) continue;
        const pos = bar * barLen + (ev.beat - 1) * mt.upb + (ev.sixteenth - 1);
        events.push({ pos, dur: 0, chordSymbol: ev.rest ? { nc: true } : { root: ev.root, chord: ev.chord } });
      }
      bar++;
    }
  }
  // A label lasts until the next one, or the end of its own bar.
  events.forEach((ev, i) => {
    const barEnd = (Math.floor(ev.pos / barLen) + 1) * barLen;
    ev.dur = Math.min(barEnd, i + 1 < events.length ? events[i + 1].pos : barEnd) - ev.pos;
  });
  return { rows: r.rows, events, warnings };
}

// Chart rows for the chords of one notation block (ADR 0012): the first
// hand-written "-[Chords]" line (read by parseSectionLines, so it means what
// the same text means in a chart section), else the "-[Chords] auto" voice.
// A "|: :|xN" span becomes its own row with repeatCount N, so chart playback
// matches expandNotationRepeats. Returns { rows } (undefined when the block
// has no chords) or { error }.
function chordsFeedingChart(items, voices, repeats, meterOrBeats) {
  const mt = asMeter(meterOrBeats);
  let rows;
  const written = items.findIndex(it => it.chords);
  const auto = items.findIndex(it => it.auto);
  if (written >= 0) {
    rows = items[written].rows;
  } else if (auto >= 0) {
    const barLen = barUnits(mt);
    const evs = voices[auto];
    const bars = Math.ceil(Math.max(...evs.map(e => e.pos + e.dur)) / barLen);
    const measures = [];
    let last = null;
    for (let b = 0; b < bars; b++) {
      const inBar = evs.filter(e => e.pos >= b * barLen && e.pos < (b + 1) * barLen).map(e => {
        const o = e.pos - b * barLen;
        return { root: e.chordSymbol.root, chord: e.chordSymbol.chord, beat: Math.floor(o / mt.upb) + 1, sixteenth: o % mt.upb + 1 };
      });
      const m = inBar.length ? inBar : [{ ...last, beat: 1, sixteenth: 1, hold: true }];
      if (m[0].root === undefined) { m.length = 0; m.push({ rest: true, beat: 1, sixteenth: 1 }); }
      stampMeter(m, mt);
      measures.push(m);
      last = inBar.length ? inBar[inBar.length - 1] : last;
    }
    rows = [{ measures, lyrics: [], repeatCount: 1 }];
  } else return {};
  return splitRowsAtRepeats(rows, repeats);
}

// Rows cut at repeat spans (bar indexes over the rows' bars, in order): each
// repeated span becomes its own row with repeatCount = its times, so chart
// playback matches expandNotationRepeats. A repeat can't cross a row
// boundary. Shared by chart sections and notation blocks (ADR 0017).
function splitRowsAtRepeats(rows, repeats) {
  if (!repeats.length) return { rows };
  const out = [];
  let start = 0;
  for (const row of rows) {
    const end = start + row.measures.length;
    const cuts = new Set([start, end]);
    for (const r of repeats) {
      if ((r.from > start && r.from < end) || (r.to > start && r.to < end) || ((r.from < start && r.to > start) || (r.from < end && r.to > end))) {
        if (r.from < start || r.to > end) return { error: 'a repeat can\'t cross a "||" row break — put each repeat inside one row.' };
        cuts.add(r.from); cuts.add(r.to);
      }
    }
    const pts = [...cuts].filter(c => c >= start && c <= end).sort((a, b) => a - b);
    for (let i = 0; i + 1 < pts.length; i++) {
      const rep = repeats.find(r => r.from === pts[i] && r.to === pts[i + 1]);
      out.push({ measures: row.measures.slice(pts[i] - start, pts[i + 1] - start), lyrics: [], repeatCount: rep ? rep.times : row.repeatCount });
    }
    start = end;
  }
  return { rows: out };
}

// Warnings (strings, not errors — the chart still renders) for distinct
// section names that share one abbreviation, since a Structure: entry or
// chip label can't tell them apart. Repeats of the SAME name are fine
// (they're numbered V1/V2/...). Uses each section's own "(XYZ)" marker
// when it has one, else the auto-abbreviation.
function sectionAbbreviationWarnings(sections) {
  const namesByAbbr = new Map();
  for (const s of sections) {
    if (!s.name) continue;
    const abbr = (s.abbr || abbreviateSectionName(s.name)).toUpperCase();
    const names = namesByAbbr.get(abbr) || [];
    if (!names.includes(s.name)) names.push(s.name);
    namesByAbbr.set(abbr, names);
  }
  const warnings = [];
  for (const [abbr, names] of namesByAbbr) {
    if (names.length < 2) continue;
    const list = names.map(n => `"${n}"`).join(" and ");
    warnings.push(`Sections ${list} both abbreviate to "${abbr}" — number them with digits ("Verse 1", "Verse 2") or add a (XYZ) marker line under one.`);
  }
  return warnings;
}

// Resolves one Structure: entry to { name, label }. Three forms, tried in
// order:
//  1. An exact section name (today's only form, still the common case)
//     -> { name, label: null } — auto-numbered the normal way.
//  2. A section's own resolved abbreviation (custom "(XYZ)" marker, or
//     the auto-computed initials) used whole, e.g. "V1" for a section
//     actually named "Verse 1" -> { name, label: entry } — the entry
//     IS already a complete, valid label, nothing more to resolve.
//  3. That abbreviation plus a trailing number — e.g. "B2" for a
//     "Bridge" section that repeats — strips the digits, matches the
//     remainder against an abbreviation, and again uses the whole entry
//     as an explicit label. This is what actually lets a chart order or
//     pick specific repeats: "Structure: B2, B1" plays the B2-lyrics
//     pass first even though B1 is written first.
// Returns { error } if none of the three match anything.
// ADR 0039: the text after "Structure:" as [{ entry, note }]. Entries are split on
// commas outside square brackets; "Verse [light, fingerpicked]" is the entry "Verse"
// with the note "light, fingerpicked". An unclosed "[" stays part of the entry, so
// resolving it reports it as an unknown section.
function splitStructureEntries(text) {
  const parts = [];
  let depth = 0, cur = "";
  for (const ch of text) {
    if (ch === "[") depth++;
    else if (ch === "]" && depth > 0) depth--;
    if (ch === "," && depth === 0) { parts.push(cur); cur = ""; } else cur += ch;
  }
  parts.push(cur);
  return parts.map(p => p.trim()).filter(Boolean).map(p => {
    const m = /^([^\[]*?)\s*\[([^\]]*)\]$/.exec(p);
    return m && m[1] ? { entry: m[1].trim(), note: m[2].trim() } : { entry: p, note: "" };
  });
}

function resolveStructureEntry(entry, sections) {
  const named = sections.find(s => (s.name || "").trim().toLowerCase() === entry.toLowerCase());
  if (named) return { name: named.name, label: null };

  const abbrOf = (s) => (s.abbr || abbreviateSectionName(s.name || "")).toLowerCase();
  const byAbbr = sections.find(s => s.name && abbrOf(s) === entry.toLowerCase());
  if (byAbbr) return { name: byAbbr.name, label: entry };

  const digitMatch = /^(.*?)(\d+)$/.exec(entry);
  if (digitMatch) {
    const byBaseAbbr = sections.find(s => s.name && abbrOf(s) === digitMatch[1].toLowerCase());
    if (byBaseAbbr) return { name: byBaseAbbr.name, label: entry };
  }

  return { error: `Structure references unknown section or label "${entry}".` };
}

// Which structure occurrence a lyric tag like "(V3)" points at, as an index
// into `sequence` (one { name, abbr } per Structure: entry, played order),
// or -1. The tag's letters pick WHICH sections count — any whose name
// starts with them ("V" -> "Verse I", "Verse II", ...) or whose
// abbreviation equals them — and its number is the position among those
// occurrences in played order. So "(V3)" is the 3rd verse-type pass in the
// song, whichever of Verse I / Verse II it is, and it still works when the
// chips themselves read "VI"/"VII" (which a label comparison never could).
function occurrenceIndexForTag(tag, sequence) {
  const m = /^([A-Za-z]+)(\d+)$/.exec(tag);
  if (!m) return -1;
  const letters = m[1].toLowerCase();
  const hits = [];
  sequence.forEach((o, i) => {
    if (o.name.toLowerCase().startsWith(letters) || (o.abbr || "").toLowerCase() === letters) hits.push(i);
  });
  const i = hits[Number(m[2]) - 1];
  return i === undefined ? -1 : i;
}

// The played order as a flat list of { name, label } — one per Structure:
// entry (or, for a song with no Structure: header, one per named section
// in written order) — with every label filled in. A name only gets a
// number suffix (V1/V2/...) when it repeats, an entry that pinned its own
// label (e.g. "B2") keeps it, and an abbreviation that already ends in a
// digit ("Verse 1" -> "V1") is not numbered a second time. Shared by the
// structure nav chips and the expanded section-by-section view, so a
// chip's label always matches the block it points at (and the "(V1)" tag
// on that block's lyric lines).
function structureOccurrences(song) {
  const sequence = song.structure && song.structure.length > 0
    ? song.structure
    : song.sections.map(s => s.name).filter(Boolean).map(name => ({ name, label: null }));
  const totalByName = new Map();
  sequence.forEach(({ name }) => totalByName.set(name, (totalByName.get(name) || 0) + 1));
  // A section's own "(XYZ)" line wins over the auto-abbreviation.
  const abbrByName = new Map(song.sections.filter(s => s.name).map(s => [s.name, s.abbr]));
  // Counts only UNLABELED occurrences of a name, so an explicit "B2" can't
  // collide with whatever a bare "Bridge" auto-numbers to.
  const seenByName = new Map();
  return sequence.map(({ name, label: explicitLabel, note }) => {
    const abbr = abbrByName.get(name) || abbreviateSectionName(name);
    let label = explicitLabel;
    if (label === null) {
      const seen = (seenByName.get(name) || 0) + 1;
      seenByName.set(name, seen);
      label = (totalByName.get(name) > 1 && !/\d$/.test(abbr)) ? `${abbr}${seen}` : abbr;
    }
    return note ? { name, label, note } : { name, label };
  });
}

// True when a songs file's raw text carries markdown escapes (`\|`, `\#`,
// `\[`, `\]`) — the chart format never uses a backslash, so this means
// the file was re-saved by a markdown editor (e.g. Drive's built-in .md
// editor), which mangles it: bars won't split, chords won't parse. See
// DRIVE_MIME in drive.js.
function looksMarkdownMangled(text) {
  return /\\[|#\[\]]/.test(text);
}

// Just the Title/Artist off a chart's header — unlike parseSongText, this
// never fails even when the rest of the chart doesn't parse. Saving/
// deleting by Title+Artist (driveBlockMatches in drive.js, reused by
// localfile.js) needs to find a block REGARDLESS of whether it parses,
// otherwise a broken saved entry can never be matched — Save silently
// appends a duplicate instead of overwriting it in place, and Delete can't
// find it either. Mirrors devserver.py's own regex-based parse_header,
// which has always worked this way for the local-server backend.
function parseSongHeaderTitleArtist(text) {
  if (typeof isSettingsBlock === "function" && isSettingsBlock(text)) {
    // ADR 0037: a settings block is keyed on its device name; the \0 prefix keeps it from ever matching a song or a set.
    return { title: "\x00settings:" + (settingsBlockDevice(text) || "").toLowerCase(), artist: "", setlist: true };
  }
  if (isSetlistBlock(text)) {
    // ADR 0028: a set has its own key (its name), flagged so it never matches a song.
    const m = /^Setlist:\s*(.*)$/im.exec(text.trim());
    return { title: m ? m[1].trim() : "", artist: "", setlist: true };
  }
  const trimmed = text.trim();
  const blankIdx = trimmed.search(/\n\s*\n/);
  const headerText = blankIdx === -1 ? "" : trimmed.slice(0, blankIdx);
  let title = "Untitled", artist = "";
  for (const line of headerText.split("\n")) {
    if (/^ {2}/.test(line)) continue; // a Notes: continuation line, not a header field
    const mTitle = /^Title:\s*(.+)$/i.exec(line.trim());
    const mArtist = /^Artist:\s*(.+)$/i.exec(line.trim());
    if (mTitle) title = mTitle[1].trim();
    else if (mArtist) artist = mArtist[1].trim();
  }
  return { title, artist };
}

// ---------- Setlists (ADR 0028) ----------
// A setlist is a block in the songs file whose header starts with "Setlist: <name>"
// instead of "Title:". Its body is one song per line: "Title | Key | Note".
function isSetlistBlock(text) {
  const first = text.split("\n").find(l => l.trim() !== "");
  return !!first && /^Setlist:/i.test(first.trim());
}

// A key a setlist entry may ask for: a note name, optionally with a minor mark
// ("Gm", "Eb", "F#m"). The transpose works on the root, so "Gm" plays in G.
const SETLIST_KEY_RE = /^([A-G][#b]?)(m|min|-)?$/;

function parseSetlistText(text) {
  const trimmed = text.trim();
  const blankIdx = trimmed.search(/\n\s*\n/);
  const headerText = blankIdx === -1 ? trimmed : trimmed.slice(0, blankIdx);
  const bodyText = blankIdx === -1 ? "" : trimmed.slice(blankIdx);
  const warnings = [];
  let name = null, defaultView = null;
  for (const raw of headerText.split("\n")) {
    const line = raw.trim();
    const mName = /^Setlist:\s*(.*)$/i.exec(line);
    const mView = /^DefaultView:\s*(.*)$/i.exec(line);
    if (mName) name = mName[1].trim();
    else if (mView) {
      const v = mView[1].trim().toLowerCase();
      if (v === "rehearsal" || v === "live") defaultView = v;
      else if (v !== "") warnings.push(`DefaultView: couldn't read "${mView[1].trim()}" (expected Rehearsal or Live), so the set opens in the page's own mode.`);
    }
    else if (line !== "") warnings.push(`A setlist's header takes only "Setlist:" and "DefaultView:"; "${line}" is ignored.`);
  }
  if (!name) return { error: 'A setlist needs a name: "Setlist: Friday gig".', title: "Untitled setlist", artist: "" };

  const entries = [];
  bodyText.split("\n").forEach((raw, i) => {
    const line = raw.trim();
    if (line === "" || line.startsWith("#")) return;
    const parts = line.split("|");
    const title = parts[0].trim();
    if (title === "") { warnings.push(`Setlist line "${line}" has no song title, so it is skipped.`); return; }
    let key = null;
    const rawKey = (parts[1] || "").trim();
    if (rawKey !== "" && rawKey !== "-") {
      const m = SETLIST_KEY_RE.exec(rawKey);
      if (m) key = { text: rawKey, root: m[1] };
      else warnings.push(`"${title}": couldn't read the key "${rawKey}" (expected a note name like Gm or Eb), so the song's own key is used.`);
    }
    const note = parts.slice(2).join("|").trim();
    entries.push({ text: title, key, note: note || null });
  });
  return { setlist: true, name, defaultView, entries, warnings };
}

// Matches each entry to a loaded song. `songs` is [{ key, title, artist }].
// "Title" matches case-insensitively; "Title - Artist" picks between songs sharing a
// title. An entry that matches nothing keeps its place with songKey null and a warning,
// and Next/Prev skip it. Returns a new entries array; the set itself is not changed.
function resolveSetlist(set, songs) {
  const same = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();
  return set.entries.map(entry => {
    let found = songs.filter(s => same(s.title, entry.text));
    let warning = null;
    if (found.length > 1) {
      warning = `More than one song is titled "${entry.text}"; the first is used. Write "Title - Artist" to pick one.`;
    } else if (found.length === 0) {
      for (let at = entry.text.indexOf(" - "); at !== -1; at = entry.text.indexOf(" - ", at + 1)) {
        const t = entry.text.slice(0, at), a = entry.text.slice(at + 3);
        found = songs.filter(s => same(s.title, t) && same(s.artist || "", a));
        if (found.length) break;
      }
    }
    if (found.length === 0) warning = `No song named "${entry.text}" is loaded, so this entry is skipped.`;
    return { ...entry, songKey: found.length ? found[0].key : null, warning };
  });
}

// Which entry Next/Prev should land on, skipping unmatched ones; null at either end.
function stepSetlist(entries, from, dir) {
  for (let i = from + dir; i >= 0 && i < entries.length; i += dir) if (entries[i].songKey) return i;
  return null;
}


// ADR 0025 / 0034: set (view = "rehearsal" | "live") or clear (view = null) the `-[Tag]` line of
// every section named `name` in a song's text. Returns the new text, or null if no section has
// that name. A tag goes after the section's last line, so it never sits before a bare "(Abbr)",
// "Key:" or "-[Time]" line, which must come first.
function setSectionViewTag(raw, name, view) {
  const lines = raw.split("\n");
  const want = name.trim().toLowerCase();
  const isHeading = (l) => { const t = l.trim(); return !t.includes("|") && !t.startsWith(">") && /^(.+):$/.test(t); };
  const heads = [];
  lines.forEach((l, i) => { if (isHeading(l)) heads.push(i); });
  const bounds = heads.map((h, k) => ({ h, end: k + 1 < heads.length ? heads[k + 1] : lines.length, name: lines[h].trim().slice(0, -1).trim().toLowerCase() }));
  const hit = bounds.filter(b => b.name === want);
  if (!hit.length) return null;
  // bottom-up, so earlier indexes stay valid while lines are inserted or removed
  for (const b of hit.reverse()) {
    let tagAt = -1;
    for (let i = b.h + 1; i < b.end; i++) if (/^\s*-\s*\[tag\]/i.test(lines[i])) { tagAt = i; break; }
    if (tagAt >= 0) {
      if (view) lines[tagAt] = `-[Tag] ${view}`; else lines.splice(tagAt, 1);
    } else if (view) {
      let last = b.end - 1;
      while (last > b.h && lines[last].trim() === "") last--;
      lines.splice(last + 1, 0, `-[Tag] ${view}`);
    }
  }
  return lines.join("\n");
}

// ---------- Shared by the Progressions and Setlist pages (ADR 0032) ----------
function slugFor(title) {
  const s = "custom-" + title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
  return s === "custom-" ? "custom-" + Date.now() : s;
}

function sameSong(a, b) {
  return a.title.trim().toLowerCase() === b.title.trim().toLowerCase()
    && (a.artist || "").trim().toLowerCase() === (b.artist || "").trim().toLowerCase();
}

// Adds a parsed song to `songs` ({ key: parsed }), replacing the entry with the same
// Title+Artist if there is one. Returns its key.
function registerSong(songs, parsed) {
  const existing = Object.keys(songs).find(k => sameSong(songs[k], parsed));
  if (existing) { songs[existing] = parsed; return existing; }
  const key = slugFor(parsed.title);
  songs[key] = parsed;
  return key;
}

// Sorts the blocks of a songs file into songs, setlists and entries that failed to
// parse. `addSong(parsed, text)` registers each song (the page decides how).
// Returns { setlists: { lower-cased name: { set, raw } }, errors: [...] }.
function readSongBlocks(texts, addSong) {
  const setlists = {}, errors = [];
  texts.forEach((text, i) => {
    if (typeof isSettingsBlock === "function" && isSettingsBlock(text)) return; // ADR 0037: never a song, never drawn
    if (isSetlistBlock(text)) {
      const set = parseSetlistText(text);
      if (set.error) errors.push({ id: `load-err-${i}`, title: set.title, artist: "", error: set.error, rawText: text });
      else setlists[set.name.toLowerCase()] = { set, raw: text };
      return;
    }
    const parsed = parseSongText(text);
    if (parsed.error) { errors.push({ id: `load-err-${i}`, title: parsed.title, artist: parsed.artist, error: parsed.error, rawText: text }); return; }
    addSong(parsed, text);
  });
  return { setlists, errors };
}

// ADR 0025: a song's mode on one device is remembered per song. ADR 0036 adds a third saved
// value, "all": neither pill pressed, nothing hidden (tagged lines and sections all show).
const viewKey = (songKey) => `lyre-view-song:${songKey}`;
function storedViewMode(songKey) {
  try { const v = localStorage.getItem(viewKey(songKey)); return v === "live" || v === "rehearsal" || v === "all" ? v : null; } catch (e) { return null; }
}
function setStoredViewMode(songKey, mode) {
  try { localStorage.setItem(viewKey(songKey), mode); } catch (e) {}
}
// Saved mode, else (in a set) the set's DefaultView, else the song's own, else Rehearsal.
function viewModeFor(songKey, song, setDefault) {
  // ADR 0037: below the song's own header come this device's block and the shared block.
  const fromSettings = typeof prefGet === "function" ? prefGet("DefaultView") : undefined;
  return storedViewMode(songKey) || setDefault || (song && song.defaultViewSet && song.defaultView) || fromSettings || "rehearsal";
}

// ADR 0032: the key a setlist row shows, from the same functions the song's transpose
// uses (semitonesBetween + transposeSong). `played` is the key it is played in; `own`
// and `shift` (signed semitones, +1..+6 up, -1..-5 down) are set only when the entry
// asks for a key that is not the song's own. `semitones` (0..11) is what the page
// hands transposeSong. A song with no chords has no key: played is null.
function setlistRowKey(song, entry) {
  const own = song && song.originalKey;
  const hasKey = !!song && song.measures.some(m => m.some(ev => !ev.rest));
  // The key played in: the entry's, else the song's own Transposed Key:, else its own key.
  const target = entry && entry.key ? { text: entry.key.text, root: entry.key.root }
    : hasKey && song.transposedKey ? { text: song.transposedKey, root: song.transposedKey } : null;
  if (!hasKey) return { played: entry && entry.key ? entry.key.text : null, own: null, shift: null, semitones: 0 };
  if (!target) return { played: own, own: null, shift: null, semitones: 0 };
  const semitones = semitonesBetween(own, target.root);
  if (semitones === 0) return { played: target.text, own: null, shift: null, semitones: 0 };
  return { played: target.text, own, shift: semitones <= 6 ? semitones : semitones - 12, semitones };
}
// "E♭" for "Eb", "F♯" for "F#" (a minor mark stays: "G♭m").
function prettyKey(n) { return n.replace("#", "\u266F").replace(/^([A-G])b/, "$1\u266D"); }
// Text form: "C +3\u2192 E\u266D" (own key, shift, played key), as the key tag on Progressions.
function formatRowKey(k) {
  if (!k.played) return "\u2013";
  if (!k.own) return prettyKey(k.played);
  return `${prettyKey(k.own)} ${k.shift > 0 ? "+" : ""}${k.shift}\u2192 ${prettyKey(k.played)}`;
}

// ADR 0033: the song as level 5 draws it for one entry: transposed the way Progressions
// does it (to the entry's key, else to the song's own "Transposed Key:", else not at all;
// sharps when the target is C#/F#) and cut down to one mode. Chart.js draws the result.
function setlistShownSong(song, entry, mode) {
  const target = entry && entry.key ? entry.key.root : song.transposedKey;
  if (!target || !song.originalKey) return songForView(song, mode);
  const info = noteInfoFromName(target), pc = pitchClassOf(info.letter, info.acc);
  return songForView(transposeSong(song, semitonesBetween(song.originalKey, target), pc === 1 || pc === 6), mode);
}

// ADR 0032/0033: the structure the page lists, for one mode: the Structure: header, or the
// section names in file order, without sections the mode hides (songForView does it),
// with the abbreviations of the Progressions structure nav.
function setlistStructureItems(song, mode) {
  return structureOccurrences(songForView(song, mode)); // [{ name, label }], label = the nav's abbreviation
}
function setlistStructure(song, mode) {
  return setlistStructureItems(song, mode).map(o => o.label);
}

// ADR 0033: Prev / Next on the setlist page cycle: the next entry that matched a song,
// wrapping from the last to the first. `from` null (nothing highlighted yet) starts at the
// first (Next) or the last (Prev). Returns null when no entry matched.
function cycleSetlist(entries, from, dir) {
  const n = entries.length;
  for (let k = 1; k <= n; k++) {
    const i = from === null || from === undefined ? (dir > 0 ? k - 1 : n - k) : (((from + dir * k) % n) + n) % n;
    if (entries[i] && entries[i].songKey) return i;
  }
  return null;
}

// A swipe is a go-to-next/previous only when it is deliberate (ADR 0028): a mostly
// horizontal drag of at least a third of the width, that did not start on a
// horizontally scrolling area, with no editor or popover open.
// Returns -1 (previous), 1 (next) or 0 (ignore).
function swipeDecision({ dx, dy, width, startedInScroller, blocked }) {
  if (blocked || startedInScroller || !(width > 0)) return 0;
  if (Math.abs(dx) < width / 3) return 0;
  if (Math.abs(dx) < 2 * Math.abs(dy)) return 0;
  return dx < 0 ? 1 : -1; // dragging left shows the next song
}

// "Notes:" is a free-text header field. The header ends at the first blank
// line, so a blank line inside the notes is stored as a lone "." (and a
// line of only dots gets one extra dot), each continuation line indented
// two spaces — see decodeNotesLine/encodeNotesLine, which are inverses.
function decodeNotesLine(line) {
  return /^\.+$/.test(line) ? line.slice(1) : line;
}

function encodeNotesLine(line) {
  if (line.trim() === "") return ".";
  return /^\.+$/.test(line) ? line + "." : line;
}

// Returns raw chart text with its header's Notes: field replaced by
// `notes` (or dropped when empty). Everything else is left as written.
function setNotesInRawText(raw, notes) {
  const trimmed = raw.trim();
  const blankIdx = trimmed.search(/\n\s*\n/);
  const headerText = blankIdx === -1 ? "" : trimmed.slice(0, blankIdx);
  const chartText = blankIdx === -1 ? trimmed : trimmed.slice(blankIdx).trim();

  const kept = [];
  let skipping = false;
  for (const line of headerText.split("\n")) {
    if (/^Notes:/i.test(line.trim()) && !/^ /.test(line)) { skipping = true; continue; }
    if (skipping && /^ {2}/.test(line)) continue;
    skipping = false;
    if (line.trim() !== "") kept.push(line);
  }

  const noteLines = notes.replace(/\s+$/, "").split("\n").map(l => encodeNotesLine(l.replace(/\s+$/, "")));
  if (notes.trim() !== "") {
    const first = noteLines[0];
    if (!/^\.+$/.test(first) && !/^\s/.test(first)) {
      kept.push(`Notes: ${first}`);
      noteLines.slice(1).forEach(l => kept.push(`  ${l}`));
    } else {
      kept.push("Notes:");
      noteLines.forEach(l => kept.push(`  ${l}`));
    }
  }
  return kept.length ? `${kept.join("\n")}\n\n${chartText}` : chartText;
}

// Full song text, with an optional Title/Artist/Beats header (blank line,
// then the chart). No header at all is fine too — the whole input is then
// just treated as the chart, titled "Untitled".
function parseSongText(text) {
  const trimmed = text.trim();
  const blankIdx = trimmed.search(/\n\s*\n/);
  const headerText = blankIdx === -1 ? "" : trimmed.slice(0, blankIdx);
  const chartText = blankIdx === -1 ? trimmed : trimmed.slice(blankIdx).trim();

  let title = "Untitled", artist = "", beatsPerMeasure = 4, timeMeter = null, bpm = null, beatWidth = null, structure = null;
  let originalKey = null, transposedKey = null, lyricSize = null, wrap = null; // wrap: null = no header, 0 = off, n = bars per line
  let defaultView = "rehearsal", defaultViewSet = false; // defaultViewSet: the song's header says it (ADR 0037)
  let scales = [];
  const scaleWarnings = [];
  let notesLines = null;
  for (const rawLine of headerText.split("\n")) {
    if (notesLines && /^ {2}/.test(rawLine)) {
      notesLines.push(decodeNotesLine(rawLine.slice(2).replace(/\s+$/, "")));
      continue;
    }
    const line = rawLine;
    const mNotes = /^Notes:(?:\s(.*))?$/i.exec(line.trim());
    if (mNotes) {
      notesLines = [];
      if (mNotes[1] !== undefined && mNotes[1].trim() !== "") notesLines.push(decodeNotesLine(mNotes[1].trim()));
      continue;
    }
    const mTitle = /^Title:\s*(.+)$/i.exec(line.trim());
    const mArtist = /^Artist:\s*(.+)$/i.exec(line.trim());
    const mBeats = /^Beats:\s*(\d+)$/i.exec(line.trim());
    const mTime = /^Time:\s*(.+)$/i.exec(line.trim());
    const mBpm = /^BPM:\s*(\d+)$/i.exec(line.trim());
    const mBeatWidth = /^BeatWidth:\s*(\d+)$/i.exec(line.trim());
    const mStructure = /^Structure:\s*(.+)$/i.exec(line.trim());
    // "Original Key" defaults to the root of the song's first chord when
    // omitted (computed below, once `measures` exists) — "Transposed Key"
    // has no such default; when omitted the song just opens untransposed.
    const mOriginalKey = /^Original Key:\s*(.+)$/i.exec(line.trim());
    const mTransposedKey = /^Transposed Key:\s*(.+)$/i.exec(line.trim());
    // Same style as BeatWidth (a compact numeric setting) rather than
    // Original/Transposed Key's two-word music-label style — see
    // progressions.html's lyric-size slider for how this overrides the
    // visitor's own persisted preference while this song is open.
    // "Scales: C dorian, G altered" — the song's scales, each a root plus a
    // SCALES name (see findScaleKey). The FIRST is the song's main scale: the
    // chart's Roman numerals are relative to it. Transposing the song moves
    // every scale root with the chords.
    const mScales = /^Scales:\s*(.+)$/i.exec(line.trim());
    const mLyricSize = /^LyricSize:\s*(\d+)$/i.exec(line.trim());
    const mDefaultView = /^DefaultView:\s*(.*)$/i.exec(line.trim());
    const mWrap = /^Wrap:\s*(.*)$/i.exec(line.trim());
    if (mTitle) title = mTitle[1].trim();
    else if (mArtist) artist = mArtist[1].trim();
    else if (mBeats) beatsPerMeasure = Number(mBeats[1]);
    else if (mTime) {
      const t = parseTimeSpec(mTime[1], "Time:");
      if (t.error) return { error: t.error, title, artist };
      timeMeter = t.meter;
    }
    else if (mBpm) bpm = Number(mBpm[1]);
    else if (mBeatWidth) beatWidth = Number(mBeatWidth[1]);
    else if (mStructure) structure = splitStructureEntries(mStructure[1]);
    else if (mOriginalKey) originalKey = mOriginalKey[1].trim();
    else if (mTransposedKey) transposedKey = mTransposedKey[1].trim();
    else if (mScales) {
      scales = [];
      for (const entry of mScales[1].split(",").map(e => e.trim()).filter(Boolean)) {
        const m = /^([A-G][#b]?)\s+(.+)$/.exec(entry);
        const scale = m && findScaleKey(m[2]);
        if (scale) scales.push({ root: m[1], scale });
        else scaleWarnings.push(`Scales: couldn't read "${entry}" (expected e.g. "C dorian").`);
      }
    }
    else if (mLyricSize) lyricSize = Number(mLyricSize[1]);
    else if (mDefaultView) {
      // ADR 0025: the mode the song opens in. A blank value (the New Song template) means the default.
      const v = mDefaultView[1].trim().toLowerCase();
      if (v === "rehearsal" || v === "live") { defaultView = v; defaultViewSet = true; }
      else if (v !== "") scaleWarnings.push(`DefaultView: couldn't read "${mDefaultView[1].trim()}" (expected Rehearsal or Live), so Rehearsal is used.`);
    }
    else if (mWrap) {
      // ADR 0024: bars per line, "off" (or 0) for none. Anything else is ignored with a warning.
      const v = mWrap[1].trim();
      if (v === "") { /* a blank Wrap: line (the New Song template) means none */ }
      else if (/^off$/i.test(v)) wrap = 0;
      else if (/^\d+$/.test(v)) wrap = Number(v);
      else scaleWarnings.push(`Wrap: couldn't read "${v}" (expected a whole number of bars like "4", or "off"), so it is ignored.`);
    }
  }

  // ADR 0030: "Beats: N" means N/4; if "Time:" is there too, it wins.
  const meter = timeMeter || makeMeter(beatsPerMeasure, 4, null);
  if (timeMeter && beatsPerMeasure !== 4 && (timeMeter.beats !== beatsPerMeasure || timeMeter.unit !== 4)) {
    scaleWarnings.push(`The header has both "Beats: ${beatsPerMeasure}" and "Time: ${timeMeter.beats}/${timeMeter.unit}" and they disagree; Time: is used.`);
  }
  beatsPerMeasure = meter.beats;
  const result = parseSongSections(chartText, meter);
  // Title/artist ride along even on error — callers that surface a batch of
  // saved songs (loadSavedSongs) need SOME label for a chart that fails to
  // parse, since the chart itself never made it to a SONGS entry.
  if (result.error) return { error: locateGluedErrors(result.error, text), title, artist };

  // "Structure:" is a roadmap for PLAYBACK order only — e.g. a chart with
  // one "Verse" section and one "Chorus" section can still be played
  // Verse/Chorus/Verse/Verse/Chorus via "Structure: Verse, Chorus, Verse,
  // Verse, Chorus" without retyping any of them. The leadsheet itself
  // still renders each section once, as written (see renderLeadsheet /
  // playProgression). Comma-separated because section names can contain
  // spaces ("Verse 1", "Guitar Solo"). Each entry resolves (see
  // resolveStructureEntry above) to { name, label } — label is null for
  // a plain section name (today's only form; auto-numbered the normal
  // way — see renderStructureNav), or the literal text for an entry that
  // named a specific occurrence directly (e.g. "B2"), letting you both
  // reorder repeats and pick which one plays where independent of
  // writing order — "Structure: B2, B1" plays the B2-lyrics pass before
  // B1's, even though B1 is written first in the chart.
  if (structure) {
    const resolved = [];
    for (const { entry, note } of structure) {
      const r = resolveStructureEntry(entry, result.sections);
      if (r.error) return { error: r.error };
      resolved.push(note ? { ...r, note } : r);
    }
    structure = resolved;
  }

  // Flatten in render order (section -> row -> bar) so DOM order from
  // renderLeadsheet lines up 1:1 with playback's beat-timed event order.
  const measures = [];
  result.sections.forEach(sec => sec.rows.forEach(row => row.measures.forEach(bar => measures.push(bar))));

  if (!originalKey) {
    // A notation- or lyrics-only chart (no chord sections at all) has no
    // chord to read a key off of — falls back to C rather than leaving
    // originalKey undefined, which the key picker (canonicalKeyName)
    // can't handle.
    const first = measures.flat().find(ev => !ev.rest);
    originalKey = first ? first.root : "C";
  }

  return { title, artist, notes: notesLines ? notesLines.join("\n") : "", beatsPerMeasure, meter, unitsPerBeat: meter.upb, bpm, beatWidth, structure, originalKey, transposedKey, scales, lyricSize, wrap, defaultView, defaultViewSet, warningViews: result.warningViews || {}, sections: result.sections, notationBlocks: result.notationBlocks, lyricsBlocks: result.lyricsBlocks, measures, warnings: [...scaleWarnings, ...sectionAbbreviationWarnings(result.sections), ...result.warnings] };
}

// A canonical single spelling per pitch class — flat-leaning by default
// (the predominant real-book/jazz convention: Bb7, Eb-7, etc. far
// outnumber their sharp equivalents in practice), or sharp-leaning when
// `preferSharp` is set. Transposing "to a key" (see transposeSong) passes
// this based on how the user actually spelled the target key they picked
// (F# vs Gb) — there's no attempt to "preserve" the original's own
// sharp/flat character beyond that, since a whole song should read in one
// consistent spelling once you've named the key you're going to.
const TRANSPOSE_SPELLING = ["C", "Db", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B"];
const TRANSPOSE_SPELLING_SHARP = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
function transposeRootName(rootName, semitones, preferSharp) {
  const info = noteInfoFromName(rootName);
  const origPC = pitchClassOf(info.letter, info.acc);
  const newPC = ((origPC + semitones) % 12 + 12) % 12;
  return (preferSharp ? TRANSPOSE_SPELLING_SHARP : TRANSPOSE_SPELLING)[newPC];
}

// A notation block's shifted COPY (see transposeSong) — chord-symbol roots
// move by `semitones` like the chart's, but literal pitches take the
// SHORTEST way there (-5..+6) so a melody stays near its written range
// instead of always climbing, and the key signature is re-spelled for the
// new tonic. Percussion hits and rests have
// nothing to shift.
function transposeNotationBlock(block, semitones, preferSharp) {
  const up = ((semitones % 12) + 12) % 12;
  const shift = up > 6 ? up - 12 : up; // -5..6
  const spelling = preferSharp ? TRANSPOSE_SPELLING_SHARP : TRANSPOSE_SPELLING;
  const transposePitch = p => {
    const midi = midiFromPitch(p.letter, p.acc, p.octave) + shift;
    const name = spelling[((midi % 12) + 12) % 12];
    return { ...p, letter: name[0], acc: name.length > 1 ? (name[1] === "#" ? 1 : -1) : 0, octave: Math.floor(midi / 12) - 1 };
  };
  const transposeEvent = ev => {
    if (ev.chordSymbol && ev.chordSymbol.nc) return ev;
    if (ev.chordSymbol) return { ...ev, chordSymbol: { ...ev.chordSymbol, root: transposeRootName(ev.chordSymbol.root, semitones, preferSharp) } };
    if (ev.pitches) return { ...ev, pitches: ev.pitches.map(transposePitch) };
    return ev; // rest or percussion hit
  };
  // The signature is re-spelled for the new tonic (not shifted around the circle of
  // fifths), so exotic scales keep their own shape. A tonic that needs a double
  // accidental tries its enharmonic twin (Db minor -> C# minor), else draws none.
  let keySignature = block.keySignature;
  if (!block.percussion && keySignature && keySignature.tonic) {
    const { tonic, scale } = keySignature;
    let newTonic = transposeRootName(tonic, semitones, preferSharp);
    let accidentals = keySignatureAccidentals(newTonic, scale);
    if (!accidentals) {
      const twin = transposeRootName(tonic, semitones, !preferSharp);
      accidentals = keySignatureAccidentals(twin, scale);
      if (accidentals) newTonic = twin;
    }
    keySignature = { accidentals: accidentals || {}, tonic: newTonic, scale };
  }
  return { ...block, keySignature, voices: block.voices.map(events => events.map(transposeEvent)) };
}

// ADR 0025: the song as one view mode ("rehearsal" or "live") shows it.
// Sections tagged for the other mode, lyric lines and notation voices tagged
// for it, and Structure entries naming a hidden section are dropped from a
// COPY; the parsed song is untouched, so a tagged line is still parsed and
// warns in both modes. (V1)-style slots were fixed at parse time, so hiding a
// line does not move another into its place. A song with no tags is returned
// as is. `viewWarnings` lists what the filter itself has to say.
function songForView(song, mode) {
  if (mode === "all") return song; // ADR 0036: no pill selected, nothing hidden
  const hide = v => !!v && v !== mode;
  const tagged = (song.sections || []).some(sec => sec.view || sec.rows.some(r => r.lyrics.some(l => l.view)))
    || (song.notationBlocks || []).some(b => b.view || b.voiceViews)
    || (song.lyricsBlocks || []).some(b => b.view || b.views);
  if (!tagged) return song;
  const sections = song.sections.filter(sec => !hide(sec.view)).map(sec => ({
    ...sec,
    rows: sec.rows.map(row => row.lyrics.some(l => hide(l.view)) ? { ...row, lyrics: row.lyrics.filter(l => !hide(l.view)) } : row),
  }));
  const notationBlocks = (song.notationBlocks || []).filter(b => !hide(b.view)).map(b => {
    if (!b.voiceViews) return b;
    const keep = b.voices.map((_, i) => !hide(b.voiceViews[i]));
    return { ...b, voices: b.voices.filter((_, i) => keep[i]), voiceViews: b.voiceViews.filter((_, i) => keep[i]) };
  }).filter(b => b.voices.length > 0);
  const lyricsBlocks = (song.lyricsBlocks || []).filter(b => !hide(b.view)).map(b => {
    if (!b.views) return b;
    const keep = b.lines.map((_, i) => !hide(b.views[i]));
    return { ...b, lines: b.lines.filter((_, i) => keep[i]), views: b.views.filter((_, i) => keep[i]) };
  }).filter(b => b.lines.length > 0);
  const viewWarnings = [];
  let structure = song.structure;
  if (structure && structure.length > 0) {
    const visible = new Set([...sections, ...notationBlocks, ...lyricsBlocks].map(x => x.name));
    const hiddenOnly = new Set([...song.sections, ...(song.notationBlocks || []), ...(song.lyricsBlocks || [])]
      .filter(x => hide(x.view) && !visible.has(x.name)).map(x => x.name));
    structure = structure.filter(e => {
      if (!hiddenOnly.has(e.name)) return true;
      const w = `Structure lists "${e.name}", which is hidden in ${mode === "live" ? "Live" : "Rehearsal"}.`;
      if (!viewWarnings.includes(w)) viewWarnings.push(w);
      return false;
    });
  }
  const measures = [];
  sections.forEach(sec => sec.rows.forEach(row => row.measures.forEach(bar => measures.push(bar))));
  return { ...song, sections, notationBlocks, lyricsBlocks, structure, measures, viewMode: mode, viewWarnings };
}

// The song's parse warnings for display in one mode: a warning about a line
// or section the mode hides is kept, and says so.
function warningsForView(song, mode) {
  if (mode === "all") return [...(song.warnings || [])];
  const label = mode === "live" ? "Live" : "Rehearsal";
  const views = song.warningViews || {};
  return [...(song.warnings || []).map(w => views[w] && views[w] !== mode ? `${w} (hidden in ${label})` : w), ...(song.viewWarnings || [])];
}

// A shifted COPY of a parsed song — every chord event's root moved
// `semitones` up/down and re-spelled; quality/size/alterations are left
// completely alone, since they're already computed dynamically from
// whatever root gets passed to buildChord() at render/playback time, not
// stored as their own absolute pitches. A pure view-time transform — the
// original song object (and anything saved to songs-data.txt) is never
// touched by this.
function transposeSong(song, semitones, preferSharp) {
  if (!semitones) return song;
  const transposeEvent = ev => ev.rest ? ev : { ...ev, root: transposeRootName(ev.root, semitones, preferSharp) };
  const transposeMeasure = measure => {
    const newMeasure = measure.map(transposeEvent);
    newMeasure.beatsPerMeasure = measure.beatsPerMeasure;
    newMeasure.unitsPerBeat = measure.unitsPerBeat;
    newMeasure.groups = measure.groups;
    return newMeasure;
  };
  return {
    ...song,
    notationBlocks: (song.notationBlocks || []).map(b => transposeNotationBlock(b, semitones, preferSharp)),
    sections: song.sections.map(sec => ({
      ...sec,
      rows: sec.rows.map(row => ({ ...row, measures: row.measures.map(transposeMeasure) })),
    })),
    measures: song.measures.map(transposeMeasure),
    scales: (song.scales || []).map(sc => ({ ...sc, root: transposeRootName(sc.root, semitones, preferSharp) })),
  };
}

// The semitone distance from one named key to another, always in [0, 11]
// (transposing chord SYMBOLS is octave-agnostic — "up 3" and "down 9"
// produce identical output — so there's no separate "direction").
function semitonesBetween(fromKey, toKey) {
  const from = noteInfoFromName(fromKey), to = noteInfoFromName(toKey);
  const fromPC = pitchClassOf(from.letter, from.acc), toPC = pitchClassOf(to.letter, to.acc);
  return ((toPC - fromPC) % 12 + 12) % 12;
}

// Generic named chord progressions — practice patterns/forms, not songs.
// Deliberately NOT actual compositions (no melody, no lyrics, no specific
// arrangement) — a "12-bar blues" or "ii-V-I" is a musical FORM, the same
// way a sonnet's rhyme scheme isn't itself a copyrightable work, so these
// are safe to ship in a public repo unlike anything with real lyrics (see
// [[project_lyre_app]]/the copyright constraint). Also the default seed
// content for a freshly-connected EMPTY Drive file — see
// ensureDriveFileSeeded in drive.js — which is the only thing this object
// still feeds directly; the same text additionally lives (verbatim) as the
// first entries in songs-data.txt, which is what actually populates the
// song dropdown on load (see loadSavedSongs in progressions.html) — kept
// here too since a brand-new Drive file has no access to that file.
// One idiomatic key each, matching how each is usually taught.
const SEED_PROGRESSIONS = {
  funkVamp: `Title: Funk Vamp
Artist: i7 - IV7 (Dorian)
Beats: 4
BPM: 100

Groove:
E-7 | E-7 | A7 | A7 [4x]`,

  minorBlues: `Title: 12-Bar Minor Blues
Artist: Minor Blues Form
Beats: 4
BPM: 90

Chorus:
C-7 | C-7 | C-7 | C-7 | F-7 | F-7 | C-7 | C-7 | Ab7 | G7 | C-7 | G7 [2x]`,

  majorBlues: `Title: 12-Bar Major Blues
Artist: Major Blues Form
Beats: 4
BPM: 100

Chorus:
Bb7 | Eb7 | Bb7 | Bb7 | Eb7 | Eb7 | Bb7 | Bb7 | F7 | Eb7 | Bb7 | F7 [2x]`,

  iiVI: `Title: Jazz ii-V-I
Artist: Turnaround
Beats: 4
BPM: 120

Progression:
D-7 | G7 | Cmaj7 | Cmaj7 [4x]`,

  iviIIV: `Title: Jazz I-vi-ii-V
Artist: Turnaround
Beats: 4
BPM: 120

Progression:
Cmaj7 | A-7 | D-7 | G7 [4x]`,

  gospel: `Title: Gospel Progression
Artist: bVII - IV - I
Beats: 4
BPM: 80

Progression:
Bb | Bb | F | F | C | C [4x]`,

  rhythmChanges: `Title: Rhythm Changes (A Section)
Artist: I-VI-ii-V Variant
Beats: 4
BPM: 140

A Section:
Bb6 | G7 | C-7 | F7 | Bb6 | G7 | C-7 | F7 [2x]`,

  popRock: `Title: Pop/Rock Progression
Artist: I - V - vi - IV
Beats: 4
BPM: 100

Progression:
C | G | A- | F [4x]`,
};

// No more hardcoded built-in songs here — the tutorial demo songs ("Start here" and Tutorials 1-4) and
// the 8 seed progressions above now live in songs-data.txt (a tracked file
// in this repo, not gitignored — see .gitignore), loaded the exact same
// way any saved song is: via devserver.py's /api/songs locally, or a
// plain static fetch of songs-data.txt itself when there's no server (the
// live GitHub Pages deploy) — see loadSavedSongs in progressions.html.
// That's what lets "Save & overwrite" on the tutorial actually reach this
// repo instead of writing somewhere disconnected from it. SONG_TEXTS stays
// as an (empty) hook — SONG_RAW_TEXT still seeds from it — for any future
// content someone deliberately wants hardcoded rather than file-backed.
const SONG_TEXTS = {};
const SONGS = {};

// Leadsheet bar/gutter sizing (progressions.html renderLeadsheet). A high
// BeatWidth makes one bar (beats * px/beat, floor 160) wider than a narrow
// phone, and a bar that wide can't wrap onto a new line — it just overflows
// the page sideways. These cap both to the room the leadsheet really has.
// The pickup gutter takes at most a quarter of the container; a bar takes at
// most what's left after it (chords/lyrics are positioned by %, so a
// shrunken bar keeps them aligned).
function fitLeadsheetGutter(desired, containerWidth) {
  if (!(containerWidth > 0)) return desired;
  return Math.min(desired, Math.floor(containerWidth / 4));
}
function fitMeasureWidth(desired, availableWidth) {
  if (!(availableWidth > 0)) return desired;
  return Math.min(desired, availableWidth);
}

// ============================================================================
// Song editor helpers (ADR 0024). Pure text functions — the page wires them to
// the textarea (progressions.html); they live here so tests can reach them.
// ============================================================================

// Every header the parser reads (the one list to extend when a header is added,
// e.g. DefaultView in ADR 0025). Used to tell "BPM:" from a section heading.
const SONG_HEADER_KEYS = ["Setlist", "Title", "Artist", "Beats", "Time", "BPM", "BeatWidth", "LyricSize", "Wrap", "DefaultView", "Original Key", "Transposed Key", "Scales", "Structure", "Notes"];
const SONG_HEADER_RE = new RegExp("^(" + SONG_HEADER_KEYS.map(k => k.replace(/ /g, "\\s+")).join("|") + "):", "i");

// The leading header block, like parseSongText reads it: the lines before the
// first blank line — but only when it really holds a header line. Returns
// [start, end) line indexes; start === end means "no header block".
function songHeaderRange(lines) {
  let start = 0;
  while (start < lines.length && lines[start].trim() === "") start++;
  let end = start;
  while (end < lines.length && lines[end].trim() !== "") end++;
  if (end >= lines.length) return { start, end: start }; // no blank line: parseSongText reads no header
  for (let i = start; i < end; i++) if (SONG_HEADER_RE.test(lines[i])) return { start, end };
  return { start, end: start };
}

// A header's current value in the text ("BPM: 100" -> "100"), or null.
function readSongHeader(text, key) {
  const lines = text.split("\n");
  const { start, end } = songHeaderRange(lines);
  const re = new RegExp("^" + key.replace(/ /g, "\\s+") + ":\\s*(.*)$", "i");
  for (let i = start; i < end; i++) {
    const m = re.exec(lines[i]);
    if (m) return m[1].trim();
  }
  return null;
}

// The meter in force at line `lineIdx` of the song text (ADR 0030): the nearest
// "-[Time]" line in the same section, else the header's "Time:" / "Beats:".
// Used by the editor's Copy rhythm, which reads one line out of context.
function meterAtLine(text, lineIdx) {
  const lines = text.split("\n");
  let i = Math.min(lineIdx, lines.length - 1);
  const { start, end } = songHeaderRange(lines);
  for (; i >= end; i--) {
    const t = lines[i].trim();
    const m = SECTION_TIME_RE.exec(t);
    if (m && m[1].toLowerCase() === "time") { const r = parseTimeSpec(m[2]); if (r.meter) return r.meter; }
    if (!/^\s/.test(lines[i]) && !t.includes("|") && !t.startsWith(">") && !t.startsWith("-") && /^.+:$/.test(t)) break; // the heading: the section starts here
  }
  // a -[Time] below the cursor line in the same section still applies to it
  for (let j = lineIdx + 1; j < lines.length; j++) {
    const t = lines[j].trim();
    if (!/^\s/.test(lines[j]) && !t.includes("|") && !t.startsWith(">") && !t.startsWith("-") && /^.+:$/.test(t)) break;
    const m = SECTION_TIME_RE.exec(t);
    if (m && m[1].toLowerCase() === "time") { const r = parseTimeSpec(m[2]); if (r.meter) return r.meter; }
  }
  const time = readSongHeader(text, "Time");
  if (time) { const r = parseTimeSpec(time); if (r.meter) return r.meter; }
  return makeMeter(Number(readSongHeader(text, "Beats")) || 4, 4, null);
}

// Writes `Key: value` into the text: replaces an existing header line, else
// inserts it right after the last line of the header block (a multi-line
// Notes: and its indented lines count as part of it). With no header block it
// goes at the top, after Title: when that is the first line.
function setSongHeader(text, key, value) {
  const lines = text.split("\n");
  const { start, end } = songHeaderRange(lines);
  const newLine = `${key}: ${value}`;
  const re = new RegExp("^" + key.replace(/ /g, "\\s+") + ":", "i");
  for (let i = start; i < end; i++) {
    if (re.test(lines[i])) { lines[i] = newLine; return lines.join("\n"); }
  }
  if (end > start) { lines.splice(end, 0, newLine); return lines.join("\n"); }
  const at = start < lines.length && /^Title:/i.test(lines[start]) ? start + 1 : start;
  lines.splice(at, 0, newLine);
  // The header block ends at a blank line, so make one if the chart follows directly.
  if (at + 1 < lines.length && lines[at + 1].trim() !== "") lines.splice(at + 1, 0, "");
  return lines.join("\n");
}

// ADR 0039: the entries of the text's Structure: header as [{ entry, note }] ([] when absent),
// and the same header rewritten with new notes (one per entry, "" for none).
function readStructureNotes(text) {
  const v = readSongHeader(text, "Structure");
  return v ? splitStructureEntries(v) : [];
}
function setStructureNotes(text, notes) {
  const entries = readStructureNotes(text);
  const value = entries.map((e, i) => {
    const n = String(notes[i] || "").replace(/[\[\]\r\n]/g, " ").trim();
    return n ? `${e.entry} [${n}]` : e.entry;
  }).join(", ");
  return entries.length ? setSongHeader(text, "Structure", value) : text;
}

// The main page's "Save settings" (ADR 0024, amended): writes each setting whose
// value differs from the header already in the text. `settings` maps a header key
// to the value now in force; null/undefined skips it. Returns { text, changed: [keys] }.
function applySettingsToText(text, settings) {
  const changed = [];
  for (const key of Object.keys(settings)) {
    const v = settings[key];
    if (v === null || v === undefined || v === "") continue;
    const cur = readSongHeader(text, key);
    const same = cur !== null && (key === "Wrap" ? parseWrapSetting(cur) === parseWrapSetting(v) : cur.toLowerCase() === String(v).toLowerCase());
    if (same) continue;
    text = setSongHeader(text, key, v);
    changed.push(key);
  }
  return { text, changed };
}

// The editor's "Header block" insert: adds whichever of the core headers the text
// lacks (ones already there are left alone). Returns { text, added: [keys] }.
const HEADER_BLOCK_TEMPLATE = [["Title", ""], ["Artist", ""], ["Original Key", "C"], ["Beats", "4"], ["BPM", "100"]];
function addMissingHeaders(text) {
  const added = [];
  if (text.trim() === "") return { text: HEADER_BLOCK_TEMPLATE.map(([k, v]) => `${k}: ${v}`.trimEnd()).join("\n") + "\n\n", added: HEADER_BLOCK_TEMPLATE.map(([k]) => k) };
  let cur = text;
  let after = "Title"; // keep the template's order: each new line goes after the previous template line
  for (const [key, value] of HEADER_BLOCK_TEMPLATE) {
    if (readSongHeader(cur, key) !== null) { after = key; continue; }
    cur = insertHeaderAfter(cur, key, value, after);
    added.push(key); after = key;
  }
  return { text: cur, added };
}
// setSongHeader puts a new header at the end of the block; this puts it right after
// `afterKey` when that line exists, so the template reads in order.
function insertHeaderAfter(text, key, value, afterKey) {
  const lines = setSongHeader(text, key, value).split("\n").map(l => /^[A-Za-z ]+:\s+$/.test(l) ? l.trimEnd() : l); // an empty value leaves no trailing space
  const { start, end } = songHeaderRange(lines);
  const newRe = new RegExp("^" + key.replace(/ /g, "\\s+") + ":", "i");
  const afterRe = new RegExp("^" + afterKey.replace(/ /g, "\\s+") + ":", "i");
  const from = lines.findIndex((l, i) => i >= start && i < end && newRe.test(l));
  const prev = lines.findIndex((l, i) => i >= start && i < end && afterRe.test(l));
  if (from > -1 && prev > -1 && prev + 1 < from) {
    const [line] = lines.splice(from, 1);
    lines.splice(prev + 1, 0, line);
  }
  return lines.join("\n");
}

// Rewrites the deprecated "-[Notes]" line tag as "-[Notation]" in a whole song (header "Notes:" and
// section lines are untouched). Returns { text, count }.
function migrateNotesTag(text) {
  let count = 0;
  const out = text.replace(/^(\s*-\s*)\[notes\](?=\s|$)/gim, (m, pre) => { count++; return pre + "[Notation]"; });
  return { text: out, count };
}

// Unsaved-changes check: the editor text against what was last loaded or saved.
function editorIsDirty(current, baseline) {
  return String(current).replace(/\r\n/g, "\n") !== String(baseline).replace(/\r\n/g, "\n");
}

// Which wrap value a song opens with — first match wins (ADR 0024): this
// device's saved value for the song, the song's Wrap: header, the old global
// saved value (read only), else off. Each is null when absent; 0 means off.
function resolveWrap(deviceSaved, headerWrap, legacyGlobal) {
  for (const v of [deviceSaved, headerWrap, legacyGlobal]) if (v !== null && v !== undefined) return v;
  return 0;
}

// "off"/"0" -> 0, "4" -> 4, anything else -> null (used for the saved keys).
function parseWrapSetting(value) {
  if (value === null || value === undefined) return null;
  const v = String(value).trim();
  if (/^off$/i.test(v)) return 0;
  return /^\d+$/.test(v) ? Number(v) : null;
}

// ---- Outline: every "Name:" section line ----
// Returns [{ name, line, start }] (line index, character offset of the line).
function songOutline(text) {
  const lines = text.split("\n");
  const { start: hs, end: he } = songHeaderRange(lines);
  const out = [];
  let offset = 0;
  lines.forEach((raw, i) => {
    const t = raw.trim();
    const inHeader = i >= hs && i < he;
    const m = !inHeader && !/^\s/.test(raw) && !t.includes("|") && !t.startsWith(">") && !t.startsWith("-") && /^(.+):$/.exec(t);
    if (m && !SONG_HEADER_RE.test(t)) out.push({ name: m[1].trim(), line: i, start: offset });
    offset += raw.length + 1;
  });
  return out;
}

// ---- Highlighting (the mirror behind the textarea) ----
function escapeHtml(s) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

// One line -> HTML whose text is exactly the line (spans add no characters, so
// the mirror lines up with the textarea). Bars alternate faint shading; a
// lyric line (">") shades by its own bar split.
function highlightSongLine(line, inHeader) {
  if (inHeader) {
    const m = /^([A-Za-z ]+:)(.*)$/.exec(line);
    if (m && SONG_HEADER_RE.test(line)) return `<span class="hl-hkey">${escapeHtml(m[1])}</span>${escapeHtml(m[2])}`;
    return escapeHtml(line);
  }
  const t = line.trim();
  if (t !== "" && !/^\s/.test(line) && !t.includes("|") && !t.startsWith(">") && !t.startsWith("-") && /^.+:$/.test(t)) {
    return `<span class="hl-sect">${escapeHtml(line)}</span>`;
  }
  const dash = /^\s*-/.test(line) || /^\s+\|/.test(line); // notation line or its continuation
  let rest = line, prefix = "";
  const tag = /^(\s*-\s*\[[^\]]*\])/.exec(line);
  if (tag) { prefix = `<span class="hl-tag">${escapeHtml(tag[1])}</span>`; rest = line.slice(tag[1].length); }
  else if (/^\s*>/.test(line)) { const g = /^\s*>/.exec(line)[0]; prefix = escapeHtml(g); rest = line.slice(g.length); }
  else if (/^\s*-/.test(line)) { const g = /^\s*-/.exec(line)[0]; prefix = escapeHtml(g); rest = line.slice(g.length); }
  const isLyric = /^\s*>/.test(line);
  if (!rest.includes("|")) return prefix + (dash ? highlightDurations(rest) : (isLyric ? escapeHtml(rest) : highlightBarLength(escapeHtml(rest))));
  const parts = rest.split(/(:\|:|\|:|:\|(?:x\d+)?|\|\||\|)/);
  let html = prefix, barNo = 0;
  parts.forEach((p, i) => {
    if (i % 2 === 1) { html += `<span class="hl-bar">${escapeHtml(p)}</span>`; return; }
    if (p === "") return;
    const body = dash ? highlightDurations(p) : (isLyric ? escapeHtml(p) : highlightBarLength(escapeHtml(p)));
    if (p.trim() === "") { html += body; return; } // whitespace between bars isn't a bar
    // data-n: the bar's number on this line (restarts every line; the CSS draws it above the bar). Lyric lines get none.
    const num = /^\s*>/.test(line) ? "" : ` data-n="${barNo + 1}"`;
    html += `<span class="hl-b${barNo % 2}"${num}>${body}</span>`;
    barNo++;
  });
  return html;
}
// ADR 0030: a bar's leading "(N)", "(n/d)" or "(a+b+c)" length override (already HTML-escaped input).
function highlightBarLength(escaped) {
  return escaped.replace(/^(\s*)(\([\d+/]+\))/, '$1<span class="hl-barlen">$2</span>');
}
function highlightDurations(s) {
  return escapeHtml(s).replace(/:(?:1|2|4|8|16)\.?(?![0-9A-Za-z])/g, m => `<span class="hl-dur">${m}</span>`);
}

// Wrap columns [a, b) of one highlighted line (its text, not its tags) in <span class="hl-err">.
// The span is closed and reopened around the highlight's own tags so the HTML stays well nested;
// no characters are added, so the mirror still lines up with the textarea.
function markHtmlRange(html, a, b) {
  let out = "", pos = 0, open = false, i = 0;
  while (i < html.length) {
    if (html[i] === "<") {
      const j = html.indexOf(">", i) + 1;
      if (open) out += "</span>" + html.slice(i, j) + '<span class="hl-err">';
      else out += html.slice(i, j);
      i = j;
      continue;
    }
    const len = html[i] === "&" ? html.indexOf(";", i) + 1 - i : 1; // an entity is one character
    if (pos === a) { out += '<span class="hl-err">'; open = true; }
    if (pos === b && open) { out += "</span>"; open = false; }
    out += html.slice(i, i + len);
    i += len; pos++;
  }
  if (open) out += "</span>";
  return out.replace(/<span class="hl-err"><\/span>/g, "");
}

// The whole text -> mirror HTML. `cache` (a Map, optional) remembers per-line
// results so a long song only re-highlights the lines that changed. `marks`
// (optional, [{start, end}] character ranges in `text`, e.g. findGluedBars) are painted red.
function highlightSongText(text, cache, marks) {
  const lines = text.split("\n");
  const { start, end } = songHeaderRange(lines);
  const useCache = cache && lines.length > 300;
  let offset = 0;
  const html = lines.map((line, i) => {
    const lineStart = offset;
    offset += line.length + 1;
    const inHeader = i >= start && i < end;
    let h;
    if (!useCache) h = highlightSongLine(line, inHeader);
    else {
      const key = (inHeader ? "h" : "b") + line;
      h = cache.get(key);
      if (h === undefined) { h = highlightSongLine(line, inHeader); cache.set(key, h); if (cache.size > 5000) cache.clear(); }
    }
    if (marks) for (const m of marks) {
      if (m.end > lineStart && m.start < lineStart + line.length + 1) h = markHtmlRange(h, Math.max(m.start - lineStart, 0), Math.min(m.end - lineStart, line.length));
    }
    return h;
  }).join("\n");
  // A final empty line needs a character to take up height in a <pre>.
  return text.endsWith("\n") ? html + " " : html;
}

// ---- Copy rhythm ----
const NOTE_LENGTH_TOKEN = { 1: "16", 2: "8", 3: "8.", 4: "4", 6: "4.", 8: "2", 12: "2.", 16: "1", 24: "1." };

// A "-[Notation]" line (plus its indented continuation lines) -> the matching
// "-[Rhythm]" line(s): one @pin per written token, ":N" where the length
// differs from the one in force, "( )" kept around legato groups. Returns
// { lines } or { error }. The ":N" lengths are ADR 0027's [Rhythm] syntax;
// opts.lengths === false writes pins only.
function copyRhythmLines(lines, meterOrBeats, opts) {
  const mt = asMeter(meterOrBeats);
  const withLengths = !(opts && opts.lengths === false);
  const head = /^-\s*(?:\[([A-Za-z]+)\])?\s*(.*)$/.exec(lines[0].trim());
  if (!head) return { error: "Put the cursor on a -[Notation] line." };
  if (head[1] && !/^(notation|notes)$/i.test(head[1])) return { error: `Copy rhythm works on a -[Notation] line, not -[${head[1]}].` };
  const segments = [head[2], ...lines.slice(1).map(l => l.trim())];
  const joined = segments.join(" ");
  if (/\|:|:\||\|\|/.test(joined)) return { error: "Copy rhythm doesn't handle repeat signs yet; copy it from a line without them." };
  const parsed = parseMelodyVoiceLine(joined, mt, { markWritten: true });
  if (parsed.error) return { error: parsed.error };
  const barLen = barUnits(mt);
  const bars = [];
  let cur = null; // the length in force, in 16ths
  for (const ev of parsed.events) {
    if (!ev.written) continue; // a rest added only to fill a gap
    const b = Math.floor(ev.pos / barLen);
    while (bars.length <= b) bars.push([]);
    const inBar = ev.pos % barLen;
    const pin = "@" + (Math.floor(inBar / mt.upb) + 1) + (inBar % mt.upb === 0 ? "" : "." + (inBar % mt.upb + 1));
    let len = "";
    if (withLengths && ev.dur !== cur && NOTE_LENGTH_TOKEN[ev.dur]) { len = ":" + NOTE_LENGTH_TOKEN[ev.dur]; cur = ev.dur; }
    bars[b].push((ev.written.groupStart ? "(" : "") + len + pin + (ev.written.groupEnd ? ")" : ""));
  }
  const barText = bars.filter(b => b.length).map(b => b.join(" "));
  // Mirror the source's line breaks when each continuation starts a new bar.
  const counts = segments.map(s => s.split("|").map(x => x.trim()).filter(Boolean).length);
  const mirrors = lines.length > 1 && lines.slice(1).every(l => /^\s*\|/.test(l)) && counts.reduce((a, b) => a + b, 0) === barText.length;
  if (!mirrors) return { lines: ["-[Rhythm] " + barText.join(" | ")] };
  const out = [];
  let k = 0;
  counts.forEach((n, i) => {
    const chunk = barText.slice(k, k + n).join(" | ");
    k += n;
    out.push(i === 0 ? "-[Rhythm] " + chunk : "  | " + chunk);
  });
  return { lines: out };
}

// ---- Wrap a long "-" line at N bars, in the indented-continuation form (ADR 0010) ----
function wrapNotationLines(lines, barsPerLine) {
  const n = Math.floor(barsPerLine);
  if (!(n >= 1)) return { error: "Bars per line must be 1 or more." };
  const first = lines[0].trim();
  const prefix = /^-\s*(?:\[[^\]]*\])?\s*/.exec(first);
  if (!prefix) return { error: "Put the cursor on a notation (-) line." };
  const joined = [first.slice(prefix[0].length), ...lines.slice(1).map(l => l.trim())].join(" ");
  // Split at single "|" only (not "||", "|:" or ":|").
  const bars = [];
  let from = 0;
  for (let i = 0; i < joined.length; i++) {
    if (joined[i] !== "|") continue;
    const before = joined[i - 1], after = joined[i + 1];
    if (before === "|" || before === ":" || after === "|" || after === ":") continue;
    bars.push(joined.slice(from, i)); from = i + 1;
  }
  bars.push(joined.slice(from));
  const clean = bars.map(b => b.trim()).filter(Boolean);
  if (clean.length === 0) return { error: "That line has no bars to wrap." };
  const out = [];
  for (let i = 0; i < clean.length; i += n) {
    const chunk = clean.slice(i, i + n).join(" | ");
    out.push(i === 0 ? prefix[0].replace(/\s*$/, " ") + chunk : "  | " + chunk);
  }
  return { lines: out };
}

// ---- Section templates for the editor's "Insert section" button ----
const SECTION_TEMPLATES = {
  chords: { label: "Chord section", text: "Verse:\nC | F | G | C" },
  notation: { label: "Notation block", text: "Melody:\n-[Chords] C | F | G | C\n-[Notation] C4 E4 G4 C5 | A4 C5 F5 A4 | G4 B4 D5 G4 | E4 G4 C5 E4" },
  lyrics: { label: "Chords with lyrics", text: "Chorus:\nC | F | G | C\n> | la | la | la | la" },
};

// ---- The editor's "Add..." dialog (ADR 0024 amendment): what can go in a song, in plain words ----
// kind "header": the header block; "section": a whole named section, placed after the section the
// cursor is in; "line": one "-[Tag]" line, placed in the cursor's section (below the notation
// block the cursor is in, else after the section's last line). `example` is what gets inserted;
// a test checks every one parses, so the wording here cannot drift from the grammar.
const ADD_ENTRIES = [
  { id: "header", kind: "header", label: "Header block", what: "The lines at the top of the file: title, artist, key, beats per bar, tempo. Only the ones that are missing are added.", example: "Title:\nArtist:\nOriginal Key: C\nBeats: 4\nBPM: 100" },
  { id: "chords", kind: "section", label: "Chord section", what: "A named section with a row of chords. Bars are split by |.", example: "Verse:\nC | F | G | C" },
  { id: "lyrics", kind: "section", label: "Chords with lyrics", what: "A chord row with a > line under it: one lyric per bar, or per beat slot.", example: "Chorus:\nC | F | G | C\n> | la | la | la | la" },
  { id: "notation", kind: "section", label: "Notation block", what: "Written music: a -[Chords] line for the harmony and a -[Notation] line for the melody, bar by bar.", example: "Melody:\n-[Chords] C | F | G | C\n-[Notation] C4 E4 G4 C5 | A4 C5 F5 A4 | G4 B4 D5 G4 | E4 G4 C5 E4" },
  { id: "notationLine", kind: "line", label: "-[Notation] line", what: "Melody notes with octave numbers (C4 is middle C). R is a rest, [C4,E4] a chord, :8 an eighth note.", example: "-[Notation] C4 D4 E4 F4 | G4 F4 E4 D4" },
  { id: "chordsLine", kind: "line", label: "-[Chords] line", what: "The chords under a notation block, written like a chart.", example: "-[Chords] C | F | G | C" },
  { id: "rhythm", kind: "line", label: "-[Rhythm] line", what: "Pins note positions (@bar-beat.sixteenth) for the pitch-only lines below it, so one rhythm can be reused.", example: "-[Rhythm] @1.1 @2.1 @3.1 @4.1 | @1.1 @2.1 @3.1 @4.1" },
  { id: "perc", kind: "line", label: "-[Perc] line", what: "Percussion hits with no pitch: beat or beat.sixteenth, bars split by |. Keep it in a block of its own, apart from -[Notation] and -[Chords].", example: "-[Perc] 1.1 2.3 4 | 2 3" },
  { id: "key", kind: "line", label: "-[Key] line", what: "A key signature for this section: a key, or a tonic and a scale.", example: "-[Key] C" },
  { id: "time", kind: "line", label: "-[Time] line", what: "This section's meter, like 3/4 or 7/8.", example: "-[Time] 4/4" },
  { id: "bpm", kind: "line", label: "-[BPM] line", what: "This section's own tempo.", example: "-[BPM] 100" },
  { id: "tag", kind: "line", label: "-[Tag] line", what: "Show this section only in Rehearsal or only in Live view.", example: "-[Tag] rehearsal" },
];

// ---- Section transforms: transpose, change octave, clean (ADR 0024 buttons) ----
// The section containing line `lineIdx`: from its "Name:" heading to the line
// before the next heading. Returns { from, to } line indexes (to exclusive).
function songSectionRange(text, lineIdx) {
  const lines = text.split("\n");
  let from = -1, to = lines.length; // from = -1: text before the first heading
  for (const h of songOutline(text).map(o => o.line)) { if (h <= lineIdx) from = h; else { to = h; break; } }
  return { from, to };
}

const NOTE_BASE_PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

// Rewrites every pitch of one notation line (kept as text, so pins, lengths,
// groups and ties are untouched). `lines` is the head line plus its indented
// continuations. Options:
//   shift(p) -> {letter, acc, octave}   change each resolved pitch (optional)
//   chord(rootName) -> rootName         change each single-chord-symbol [Dm7] (optional)
//   clean: true                          drop octave digits and ":N" lengths that the
//                                        parser would infer anyway
// An octave digit is written only where the previous note doesn't already give it.
function rewriteNotationBody(body, state, opts) {
  let error = null;
  const out = body.replace(/[^\s|]+/g, (chunk) => {
    const pieces = chunk.split(/(-(?![^\[\]]*\]))/);
    return pieces.map((piece, pi) => {
      if (pi % 2 === 1 || error) return piece;
      const m = /^(\(?)(\[[^\]]*\]|[^:@\[\]()]+)(:[^@)]*)?(@[\d.]+)?(\)?)$/.exec(piece);
      if (!m) return piece;
      let [, open, core, len, pin, close] = m;
      // note length
      if (len !== undefined && opts.clean) {
        if (state.len === len) len = "";
        else state.len = len;
      } else if (len !== undefined) state.len = len;
      let item = core;
      const br = /^\[(.*)\]$/.exec(core);
      const inner = br ? br[1].split(",").map(x => x.trim()) : [core];
      if (/^r$/i.test(core)) return open + core + (len || "") + (pin || "") + close;
      if (br && inner.length === 1) { // a chord symbol
        state.octave = null; state.bracket = null; state.outOctave = null; state.outBracket = null;
        if (opts.chord) {
          const cm = /^([A-G][#b]?)(.*)$/.exec(inner[0]);
          if (cm) item = "[" + opts.chord(cm[1]) + cm[2].replace(/\/([A-G][#b]?)/, (_, b) => "/" + opts.chord(b)) + "]";
        }
        return open + item + (len || "") + (pin || "") + close;
      }
      const pitches = [];
      for (const it of inner) {
        const pm = /^([A-G])([#b]?)(\d)?$/.exec(it);
        if (!pm) return piece; // not something we understand: leave it alone
        pitches.push({ letter: pm[1], acc: pm[2], octave: pm[3] === undefined ? null : Number(pm[3]) });
      }
      const multi = br !== null;
      const sameShape = multi && state.bracket && state.bracket.length === pitches.length;
      const resolved = pitches.map((p, i) => {
        if (p.octave !== null) return p;
        const inh = multi ? (sameShape ? state.bracket[i] : null) : state.octave;
        return { ...p, octave: inh };
      });
      if (resolved.some(p => p.octave === null)) return piece; // no octave to build on
      // state.octave/bracket follow the ORIGINAL text (to resolve bare notes);
      // state.outOctave/outBracket follow what we write (to know when a digit is needed).
      const outSame = multi && state.outBracket && state.outBracket.length === pitches.length;
      const written = [];
      const newOcts = [];
      resolved.forEach((p, i) => {
        const np = opts.shift ? opts.shift(p) : p;
        if (!np) { error = "That would move a note out of range (octaves 0 to 9)."; return; }
        const outInh = multi ? (outSame ? state.outBracket[i] : null) : state.outOctave;
        const need = np.octave !== outInh || (!opts.clean && pitches[i].octave !== null && !opts.shift);
        newOcts.push(np.octave);
        written.push(np.letter + np.acc + (need ? np.octave : ""));
      });
      if (multi) { state.bracket = resolved.map(p => p.octave); state.outBracket = newOcts; }
      else { state.octave = resolved[0].octave; state.outOctave = newOcts[0]; }
      return open + (multi ? "[" + written.join(",") + "]" : written[0]) + (len || "") + (pin || "") + close;
    }).join("");
  });
  return error ? { error } : { text: out };
}

// Applies a transform to every line of a section's text. kind: "transpose"
// (semitones, preferSharp), "octave" (octaves), "clean". Returns { text } or { error }.
function transformSection(text, lineIdx, kind, amount, preferSharp) {
  const lines = text.split("\n");
  const { from, to } = songSectionRange(text, lineIdx);
  const semis = kind === "transpose" ? amount : 0;
  const spell = preferSharp ? TRANSPOSE_SPELLING_SHARP : TRANSPOSE_SPELLING;
  const chordFn = semis ? (r) => transposeRootName(r, semis, preferSharp) : null;
  const shiftPitch = kind === "transpose"
    ? (p) => {
        const abs = p.octave * 12 + NOTE_BASE_PC[p.letter] + (p.acc === "#" ? 1 : p.acc === "b" ? -1 : 0) + semis;
        const oct = Math.floor(abs / 12);
        if (oct < 0 || oct > 9) return null;
        const name = spell[((abs % 12) + 12) % 12];
        return { letter: name[0], acc: name.slice(1), octave: oct };
      }
    : kind === "octave"
      ? (p) => (p.octave + amount < 0 || p.octave + amount > 9) ? null : { ...p, octave: p.octave + amount }
      : null;
  let state = null, mode = null; // mode of the current "-" line: "notes" | "chords" | "rhythm" | null
  for (let i = from + 1; i < to; i++) {
    const raw = lines[i];
    const t = raw.trim();
    if (t === "" || t.startsWith(">")) { state = null; mode = null; continue; }
    const head = /^(-\s*(?:\[([A-Za-z]+)\])?\s*)(.*)$/.exec(raw);
    if (head) {
      const tag = (head[2] || "notes").toLowerCase().replace("notation", "notes");
      state = { len: null, octave: null, bracket: null, outOctave: null, outBracket: null };
      mode = tag === "notes" ? "notes" : tag === "rhythm" ? "rhythm" : tag === "chords" ? "chords" : tag === "key" ? "key" : null;
      if (mode === "key") {
        if (kind === "transpose") lines[i] = head[1] + head[3].replace(/^([A-G][#b]?)/, r => transposeRootName(r, semis, preferSharp));
        mode = null;
        continue;
      }
      var prefix = head[1], body = head[3];
    } else if (/^\s/.test(raw) && mode) {
      prefix = raw.slice(0, raw.length - raw.trimStart().length); body = raw.slice(prefix.length);
    } else if (!/^\s/.test(raw) && !t.includes(":") || /^[^:|]*\|/.test(t) || (/\|/.test(t))) {
      // a chart row: chords only
      state = null; mode = "chart";
      if (kind === "transpose") lines[i] = raw.replace(/[^\s|]+/g, tok => { const cm = /^([A-G][#b]?)(.*)$/.exec(tok); return cm ? chordFn(cm[1]) + cm[2].replace(/\/([A-G][#b]?)/, (_, b) => "/" + chordFn(b)) : tok; });
      continue;
    } else { state = null; mode = null; continue; }
    if (mode === "notes") {
      const r = rewriteNotationBody(body, state, { shift: shiftPitch, chord: chordFn, clean: kind === "clean" });
      if (r.error) return { error: r.error };
      lines[i] = prefix + r.text;
    } else if (mode === "chords" && kind === "transpose") {
      lines[i] = prefix + body.replace(/[^\s|]+/g, tok => { const cm = /^([A-G][#b]?)(.*)$/.exec(tok); return cm ? chordFn(cm[1]) + cm[2].replace(/\/([A-G][#b]?)/, (_, b) => "/" + chordFn(b)) : tok; });
    } else if (mode === "rhythm" && kind === "clean") {
      const r = rewriteNotationBody(body, state, { clean: true });
      lines[i] = prefix + r.text;
    }
  }
  return { text: lines.join("\n") };
}
