// Shared music-theory core for the circle / fretboard / notation views.

// All 12 pitch classes, with both spellings offered for the 5 that are
// ambiguous, so picking "Ab" spells the whole chord in flats rather than
// forcing everything through G#. Order is display order, not pitch class —
// use pitchClassOf(noteInfoFromName(name)) to get the pitch class.
const ROOT_OPTIONS = ["C","C#","Db","D","D#","Eb","E","F","F#","Gb","G","G#","Ab","A","A#","Bb","B"];
const LETTERS = ["C","D","E","F","G","A","B"];
const LETTER_SEMITONE = { C:0, D:2, E:4, F:5, G:7, A:9, B:11 };

// ---- Compositional chord builder ----
// A tone (chord or scale) is {interval, letterStep}: `interval` is semitones
// above the root, `letterStep` is how many letters above the root it's
// spelled (see spellDegree()) — this is the shared shape every view
// (circle/fretboard/piano/notation) renders from, whether the tones came
// from buildChord() or buildScale(). For a chord, stacked in thirds, that's
// 2 letters per stack position (root=0, 3rd=2, 5th=4, 7th=6, 9th=8, 11th=10,
// 13th=12) regardless of whether earlier tones were omitted.

const TRIAD_INTERVALS = {
  major: [0, 4, 7], minor: [0, 3, 7], diminished: [0, 3, 6], augmented: [0, 4, 8],
  sus2: [0, 2, 7], sus4: [0, 5, 7],
};
const TRIAD_LABELS = {
  major: "Major", minor: "Minor", diminished: "Diminished", augmented: "Augmented",
  sus2: "Suspended 2nd", sus4: "Suspended 4th",
};
// The middle tone's letter-step above root — normally a 3rd (2 letters up),
// but a suspended chord replaces the 3rd with a 2nd or 4th instead, which
// sit at a different letter-step (used for spelling on the circle/
// fretboard/notation views, same idea as EXTENSION_DEFS below).
const MID_LETTERSTEP = { sus2: 1, sus4: 3 };

// Which 7th qualities make sense over each triad, and what the combined
// chord is conventionally called.
const SEVENTH_OPTIONS = {
  major:      [{ key: "dominant7", interval: 10, qualityWord: "Dominant" }, { key: "major7", interval: 11, qualityWord: "Major" }],
  minor:      [{ key: "minor7", interval: 10, qualityWord: "Minor" }, { key: "minMaj7", interval: 11, qualityWord: "Minor-Major" }],
  diminished: [{ key: "halfdim7", interval: 10, qualityWord: "Half-Diminished" }, { key: "dim7", interval: 9, qualityWord: "Diminished" }],
  augmented:  [{ key: "aug7", interval: 10, qualityWord: "Augmented" }, { key: "augMaj7", interval: 11, qualityWord: "Augmented Major" }],
};

// Compact jazz lead-sheet symbols (the iReal Pro / Real Book convention) —
// used for the chord-name display, as opposed to the spelled-out `label`
// (still used for the 7th-type picker's own option text, where a readable
// word is more useful than a glyph). E.g. "C-7", "AΔ9", "Gø7", "F°7".
const QUALITY_SYMBOL = { major: "", minor: "-", diminished: "°", augmented: "+", sus2: "sus2", sus4: "sus4" };
const SEVENTH_SYMBOL = {
  dominant7: "", major7: "Δ", minor7: "-", minMaj7: "-Δ",
  halfdim7: "ø", dim7: "°", aug7: "+", augMaj7: "+Δ",
};
// The two substitution-target symbols tritoneFamilies' candidates always
// resolve to (a plain dominant 7th or a fully-diminished 7th), used by the
// Chords page's Tritone Sub pills.
const DOMINANT7_SYMBOL = SEVENTH_SYMBOL.dominant7 + "7";
const DIM7_SYMBOL = SEVENTH_SYMBOL.dim7 + "7";

const SIZE_ORDER = ["triad", "7th", "9th", "11th", "13th"];

// Upper extensions: letter-step above root, and semitone value for flat/natural/sharp.
const EXTENSION_DEFS = {
  9:  { letterStep: 8, b: 13, nat: 14, s: 15 },
  11: { letterStep: 10, b: 16, nat: 17, s: 18 },
  13: { letterStep: 12, b: 20, nat: 21, s: 22 },
};
const ALT_SYMBOL = { b: "♭", nat: "", s: "♯" };

// The 5th, independent of quality: jazz voicings routinely flat or sharp
// the 5th of an otherwise-ordinary chord (C7b5, Cmaj7#5, ...). "default"
// leaves the quality's own 5th (perfect/diminished/augmented) alone;
// b/s override it outright rather than shifting it relatively, since
// that's how the alteration reads in a chord symbol regardless of the
// base quality.
const ALT5_INTERVAL = { b: 6, s: 8 };

// A tone added directly onto a plain triad, bypassing the 7th entirely —
// "add" chords (Cadd2, Cadd9) and the classic "6" chord (which is really
// just "add6", but conventionally written and symbolized without the
// "add"). Letter-step matches how each is actually spelled/voiced: add2
// sits right above the root (not an octave up like a 9th would), add6
// sits as a plain 6th (not a displaced 13th), etc.
const ADD_TONE_DEFS = {
  2: { interval: 2, letterStep: 1 }, 4: { interval: 5, letterStep: 3 }, 6: { interval: 9, letterStep: 5 },
  9: { interval: 14, letterStep: 8 }, 11: { interval: 17, letterStep: 10 }, 13: { interval: 21, letterStep: 12 },
};

// Build a chord from independent choices: triad quality, an optional 5th
// override, how far up the stack it goes (size), which 7th flavor (only
// matters once size !== triad), and a flat/natural/sharp/omit choice for
// each extension actually reached. e.g. quality=major, size=13th,
// seventhKey=dominant7, alt9=s, alt11=omit, alt13=s produces a
// "Dominant 13 (#9, #13)" chord — i.e. a 7#9#13 voicing. `addTone` (2, 4,
// 6, 9, 11 or 13) instead builds a plain triad plus that one extra tone,
// with no 7th at all — mutually exclusive with size/seventhKey/alt9-13.
function buildChord({ quality, size, seventhKey, alt5, alt9, alt11, alt13, addTone }) {
  const tri = TRIAD_INTERVALS[quality];
  const fifthInterval = ALT5_INTERVAL[alt5] ?? tri[2];
  const midLetterStep = MID_LETTERSTEP[quality] ?? 2;
  const altParts = [];
  // Minor triad + sharp 5 is conventionally written/read as "minor
  // augmented" (Cm+), not "C-#5" — same tones, different jazz-symbol
  // convention. The spelled-out label still says "(#5)".
  const isMinorAug = quality === "minor" && alt5 === "s";
  if (alt5 === "b" || alt5 === "s") altParts.push(`${ALT_SYMBOL[alt5]}5`);
  const symbolAltParts = isMinorAug ? ["+"] : [...altParts];

  const tones = [
    { interval: 0, letterStep: 0 },
    { interval: tri[1], letterStep: midLetterStep },
    { interval: fifthInterval, letterStep: 4 },
  ];

  if (addTone) {
    tones.push(ADD_TONE_DEFS[addTone]);
    const addLabel = addTone === 6 ? "6" : `add${addTone}`;
    const label = TRIAD_LABELS[quality] + ` (${addLabel})` + (altParts.length ? ` (${altParts.join(", ")})` : "");
    const symbol = QUALITY_SYMBOL[quality] + symbolAltParts.join("") + addLabel;
    return { label, symbol, tones };
  }

  const seventhOptions = SEVENTH_OPTIONS[quality];
  if (size === "triad" || !seventhOptions) {
    const label = TRIAD_LABELS[quality] + (altParts.length ? ` (${altParts.join(", ")})` : "");
    const symbol = QUALITY_SYMBOL[quality] + symbolAltParts.join("");
    return { label, symbol, tones };
  }

  const seventh = seventhOptions.find(s => s.key === seventhKey) || seventhOptions[0];
  tones.push({ interval: seventh.interval, letterStep: 6 });

  // The number in the chord symbol (7/9/11/13) names the highest EXTENSION
  // THAT'S NATURAL OR OMITTED, not just the highest one reached — an altered
  // extension never lends its number to the chord name (e.g. a flatted 9 on
  // an otherwise plain dominant 7th reads "C7♭9", not "C9♭9"; a chord that
  // reaches 13 with only the 9 altered still reads "C13♭9", since 13 itself
  // is natural). Alterations are always appended as suffixes regardless of
  // whether they belong to the topmost rung or one underneath it.
  const sizeIdx = SIZE_ORDER.indexOf(size);
  let topNumber = "7";
  for (const [num, alt] of [[9, alt9], [11, alt11], [13, alt13]]) {
    if (sizeIdx < SIZE_ORDER.indexOf(`${num}th`)) break;
    if (alt === "omit") { topNumber = String(num); continue; }
    const def = EXTENSION_DEFS[num];
    tones.push({ interval: def[alt], letterStep: def.letterStep });
    if (alt === "nat") {
      topNumber = String(num);
    } else {
      altParts.push(`${ALT_SYMBOL[alt]}${num}`);
      symbolAltParts.push(`${ALT_SYMBOL[alt]}${num}`);
    }
  }

  const label = `${seventh.qualityWord} ${topNumber}` + (altParts.length ? ` (${altParts.join(", ")})` : "");
  const symbol = SEVENTH_SYMBOL[seventh.key] + topNumber + symbolAltParts.join("");
  return { label, symbol, tones };
}

// ---- Chord picker buttons (the ♯ / middle / ♭ grid) ----
// The picker shows five columns (5th, 7th, 9th, 11th, 13th), each with a
// ♯ button above, a plain button in the middle and a ♭ button below. The
// grid is only a front for the builder's own fields (size, alt5, alt9-13,
// seventhKey), so these two pure functions turn a press into the next
// field values, and the field values into which buttons are lit.
// Columns: "5" | "7" | "9" | "11" | "13"; rows: "s" (♯), "mid", "b" (♭).
// The 7th column's ♭ is the ♭7 (interval 10: dominant / minor / half-dim
// / aug), its middle is the natural 7 (interval 11: major / minor-major /
// aug-major); there is no ♯7, so that button is disabled. Other 7th types
// (the fully-diminished 6th-degree 7th) stay reachable from the 7th-type row.
const PICKER_COLUMNS = ["5", "7", "9", "11", "13"];
const PICKER_ALT = { s: "s", mid: "nat", b: "b" };
function pickerColumnSizeIdx(col) { return col === "5" ? 0 : SIZE_ORDER.indexOf(`${col}th`); }
function pickerSeventhFor(quality, row) {
  const want = row === "mid" ? 11 : 10;
  const opt = (SEVENTH_OPTIONS[quality] || []).find(o => o.interval === want);
  return opt ? opt.key : null;
}
function chordPickerEnabled(s, col, row) {
  if (col === "7") return row !== "s" && pickerSeventhFor(s.quality, row) !== null;
  return true;
}
function chordPickerActive(s) {
  const active = new Set();
  const sizeIdx = SIZE_ORDER.indexOf(s.size);
  if (s.alt5 === "b") active.add("5b"); else if (s.alt5 === "s") active.add("5s"); else active.add("5mid");
  if (sizeIdx >= 1) {
    const iv = (SEVENTH_OPTIONS[s.quality] || []).find(o => o.key === s.seventhKey)?.interval;
    if (iv === 10) active.add("7b"); else if (iv === 11) active.add("7mid");
  }
  for (const col of ["9", "11", "13"]) {
    if (sizeIdx < pickerColumnSizeIdx(col)) continue;
    const alt = s[`alt${col}`];
    if (alt === "b") active.add(`${col}b`); else if (alt === "s") active.add(`${col}s`); else if (alt === "nat") active.add(`${col}mid`);
  }
  return active;
}
// Pressing a lit button deselects it: a lit 5th/9th/11th/13th ♯ or ♭ goes
// back to natural; a lit middle button on the chord's top size drops that
// size (the chord shrinks by one rung); a lit middle button on an extension
// below the top omits that note (C13 without its 11th) and a second press
// brings it back; a lit 5th middle trims the chord to a triad; a lit 7th
// button trims to a triad at the top size (a plain 7th has no omit).
function chordPickerPress(s, col, row) {
  if (!chordPickerEnabled(s, col, row)) return { ...s };
  const n = { ...s };
  const idx = pickerColumnSizeIdx(col), sizeIdx = SIZE_ORDER.indexOf(s.size);
  const lit = chordPickerActive(s).has(col + row);
  if (lit) {
    if (col === "5") {
      if (row === "mid") { if (sizeIdx > 0) n.size = "triad"; } else n.alt5 = "default";
    } else if (col === "7") {
      n.size = sizeIdx === 1 ? "triad" : "7th";
    } else if (row === "mid") {
      if (sizeIdx === idx) n.size = SIZE_ORDER[idx - 1]; else n[`alt${col}`] = "omit";
    } else {
      n[`alt${col}`] = "nat";
    }
    return n;
  }
  if (col === "5") {
    n.alt5 = row === "mid" ? "default" : row;
    return n;
  }
  if (sizeIdx < idx) n.size = SIZE_ORDER[idx];
  if (col === "7") { n.seventhKey = pickerSeventhFor(s.quality, row); return n; }
  n[`alt${col}`] = lit ? "nat" : PICKER_ALT[row];
  return n;
}

// The Theory page's three modes: the scale alone, the chord overlaid on the
// scale, or the chord by itself (no scale context).
const VIEW_MODES = ["scale", "both", "chord"];
function viewModeFlags(mode) {
  return { scale: mode !== "chord", chord: mode !== "scale", overlay: mode === "both" };
}
// Before the mode switch the page only remembered "chord overlay on/off".
function legacyViewMode(overlayOn) { return overlayOn ? "both" : "scale"; }

// A bounded "back" stack for jumps (substitutions, enharmonic picks): adds a
// snapshot, dropping the oldest past `max`. Returns the stack.
function pushHistory(stack, snapshot, max = 30) {
  stack.push(snapshot);
  while (stack.length > max) stack.shift();
  return stack;
}

// What lights up while a chord or scale plays: a list of steps
// {at, len, pcs} (seconds from the start, how long it rings, which pitch
// classes), mirroring the audio in views.js (playTones / playScale): a chord
// is an arpeggio, one note at a time, then all its notes together; a scale
// runs up and back down. The numbers must match those two functions.
function chordLightSteps(rootPC, tones, rate) {
  const pcs = tones.map(t => (rootPC + t.interval) % 12);
  const arpGap = 0.5 / rate, arpLen = 0.85 / rate;
  const steps = pcs.map((pc, i) => ({ at: i * arpGap, len: arpLen, pcs: [pc] }));
  steps.push({ at: tones.length * arpGap + 0.2, len: 2.2 / rate, pcs });
  return steps;
}
function scaleLightSteps(rootPC, tones, rate) {
  const up = tones.map(t => (rootPC + t.interval) % 12);
  const seq = up.concat(up.slice(0, -1).reverse());
  const gap = 0.28 / rate, len = 0.5 / rate;
  // offsets: the semitones above the root of the exact tone sounding, so the
  // closing octave (offset 12) lights its own mark, not the root's (offset 0).
  const offs = tones.map(t => t.interval);
  const seqOff = offs.concat(offs.slice(0, -1).reverse());
  return seq.map((pc, i) => ({ at: i * gap, len, pcs: [pc], offsets: [seqOff[i]] }));
}

// Which of a display's note marks light for one playback step. `marks` are
// {pc, offset} (a mark per displayed note: offset = semitones above the
// display's root, so C and the octave C are two marks with the same pc).
// A step that names its exact offsets (scales) lights just those. Otherwise
// (chords) each pitch class lights once, on its lowest mark, so an octave
// never glows twice at the same moment. Returns indexes into `marks`.
function marksToLight(marks, step) {
  const out = [];
  if (step.offsets) {
    marks.forEach((m, i) => { if (step.offsets.includes(m.offset)) out.push(i); });
    if (out.length) return out;
  }
  for (const pc of step.pcs) {
    let best = -1;
    marks.forEach((m, i) => { if (m.pc === pc && (best < 0 || m.offset < marks[best].offset)) best = i; });
    if (best >= 0) out.push(best);
  }
  return out;
}

// Which of the overlay's three marked states a pitch class is in: in both
// the scale and the chord, the chord only, or the scale only (null = neither).
function overlayState(inScale, inChord) {
  if (inScale && inChord) return "both";
  if (inChord) return "chord";
  if (inScale) return "scale";
  return null;
}

// Semitones from one pitch class to another by the shortest way round,
// -5..+6 (a tritone is +6): C to G is -5, C to E is +4.
function shortestSemitoneShift(fromPc, toPc) {
  const d = (((toPc - fromPc) % 12) + 12) % 12;
  return d > 6 ? d - 12 : d;
}

// ---- Ad hoc interval sets (Chords page's "Intervals" size option) ----
// Unlike buildChord's stacked-3rds model, this isn't a chord at all — it's
// a direct "show me the note that's exactly this interval above the root"
// picker, one note at a time, any combination at once. Every one of the 11
// non-root semitones gets its own entry — a 6th and a minor 3rd are two
// different notes here, even though they share a color (see INTERVAL_COLOR).
// INTERVAL_ORDER is the canonical display/iteration order (ascending
// semitones) so a chosen Set of keys always renders low-to-high regardless
// of click order.
const INTERVAL_DEFS = {
  half:    { interval: 1,  letterStep: 1, label: "Half Step" },
  whole:   { interval: 2,  letterStep: 1, label: "Whole Step" },
  minor3:  { interval: 3,  letterStep: 2, label: "Minor 3rd" },
  major3:  { interval: 4,  letterStep: 2, label: "Major 3rd" },
  fourth:  { interval: 5,  letterStep: 3, label: "4th" },
  tritone: { interval: 6,  letterStep: 4, label: "Tritone" },
  fifth:   { interval: 7,  letterStep: 4, label: "5th" },
  flat6:   { interval: 8,  letterStep: 5, label: "♭6th" },
  sixth:   { interval: 9,  letterStep: 5, label: "6th" },
  flat7:   { interval: 10, letterStep: 6, label: "♭7th" },
  seventh: { interval: 11, letterStep: 6, label: "7th" },
};
const INTERVAL_ORDER = ["half", "whole", "minor3", "major3", "fourth", "tritone", "fifth", "flat6", "sixth", "flat7", "seventh"];
// Which of the 6 interval-line colors each key reuses — the same color
// intervalStyle() gives its complement (e.g. a 6th reuses Minor 3rd's
// color, since 3 and 9 semitones are complements) — deliberately no new
// colors, matching the existing 6-color legend.
const INTERVAL_COLOR = {
  half: "var(--half)", seventh: "var(--half)",
  whole: "var(--whole)", flat7: "var(--whole)",
  minor3: "var(--minor)", sixth: "var(--minor)",
  major3: "var(--major)", flat6: "var(--major)",
  fourth: "var(--fifth)", fifth: "var(--fifth)",
  tritone: "var(--tritone)",
};

// `selectedKeys` is any iterable of INTERVAL_DEFS keys (a Set, typically).
// Root is always included, same as every other tones[] shape in this file.
function buildIntervalSet(selectedKeys) {
  const selected = new Set(selectedKeys);
  const tones = [{ interval: 0, letterStep: 0 }];
  const toneColors = ["var(--dot)"];
  const labels = [];
  for (const key of INTERVAL_ORDER) {
    if (!selected.has(key)) continue;
    const def = INTERVAL_DEFS[key];
    tones.push({ interval: def.interval, letterStep: def.letterStep });
    toneColors.push(INTERVAL_COLOR[key]);
    labels.push(def.label);
  }
  const label = labels.length ? labels.join(", ") : "Root only";
  return { label, symbol: "", tones, toneColors };
}

// ---- Scale builder ----
// The 7 modes of the major scale (Major/Ionian through Locrian) plus the two
// pentatonics. All are diatonic (one letter per degree) except the
// pentatonics, which skip degrees — hence the explicit letterSteps per scale
// rather than assuming 0,1,2,3....
// `group` is purely for organizing the picker (see SCALE_GROUPS below) — it
// has no effect on the math. Scales in the same group are modes of each
// other (the same underlying note collection, rooted on a different
// degree) — e.g. D Dorian is the same 7 notes as C Major.
const SCALES = {
  major:           { label: "Major (Ionian)",      group: "Major Scale Modes",     intervals: [0, 2, 4, 5, 7, 9, 11], letterSteps: [0, 1, 2, 3, 4, 5, 6] },
  dorian:          { label: "Dorian",              group: "Major Scale Modes",     intervals: [0, 2, 3, 5, 7, 9, 10], letterSteps: [0, 1, 2, 3, 4, 5, 6] },
  phrygian:        { label: "Phrygian",            group: "Major Scale Modes",     intervals: [0, 1, 3, 5, 7, 8, 10], letterSteps: [0, 1, 2, 3, 4, 5, 6] },
  lydian:          { label: "Lydian",              group: "Major Scale Modes",     intervals: [0, 2, 4, 6, 7, 9, 11], letterSteps: [0, 1, 2, 3, 4, 5, 6] },
  mixolydian:      { label: "Mixolydian",          group: "Major Scale Modes",     intervals: [0, 2, 4, 5, 7, 9, 10], letterSteps: [0, 1, 2, 3, 4, 5, 6] },
  minor:           { label: "Minor (Aeolian)",     group: "Major Scale Modes",     intervals: [0, 2, 3, 5, 7, 8, 10], letterSteps: [0, 1, 2, 3, 4, 5, 6] },
  locrian:         { label: "Locrian",             group: "Major Scale Modes",     intervals: [0, 1, 3, 5, 6, 8, 10], letterSteps: [0, 1, 2, 3, 4, 5, 6] },

  melodicMinor:    { label: "Melodic Minor",       group: "Melodic Minor Modes",   intervals: [0, 2, 3, 5, 7, 9, 11], letterSteps: [0, 1, 2, 3, 4, 5, 6] },
  // 7th mode of melodic minor — every degree of a dominant chord altered.
  altered:         { label: "Altered (Super Locrian)", group: "Melodic Minor Modes", intervals: [0, 1, 3, 4, 6, 8, 10], letterSteps: [0, 1, 2, 3, 4, 5, 6] },
  // 5th mode of melodic minor — mixolydian with the 6th flatted (aka the
  // "Hindu scale"). Common over dominant chords voiced with a b13.
  mixolydianB6:    { label: "Mixolydian ♭6",       group: "Melodic Minor Modes",   intervals: [0, 2, 4, 5, 7, 8, 10], letterSteps: [0, 1, 2, 3, 4, 5, 6] },

  harmonicMinor:   { label: "Harmonic Minor",      group: "Harmonic Minor Modes",  intervals: [0, 2, 3, 5, 7, 8, 11], letterSteps: [0, 1, 2, 3, 4, 5, 6] },
  // 5th mode of harmonic minor.
  phrygianDominant:{ label: "Phrygian Dominant",   group: "Harmonic Minor Modes",  intervals: [0, 1, 4, 5, 7, 8, 10], letterSteps: [0, 1, 2, 3, 4, 5, 6] },

  // These three are NOT modes of each other or of anything above — each has
  // its own separate set of 7 modes (verified: rotating harmonic minor
  // never lands on any of them). Same "no cluster, one augmented 2nd"
  // family as harmonic minor, just a different arrangement of the 3 gaps
  // between the 3 semitones.
  harmonicMajor:   { label: "Harmonic Major",      group: "Other 7-Note Scales",   intervals: [0, 2, 4, 5, 7, 8, 11], letterSteps: [0, 1, 2, 3, 4, 5, 6] },
  // R #2 3 #4 5 6 b7 — the conventional spelling/rotation (not the raw
  // derivation order, which is a rotation of the same 7 notes).
  hungarianMajor:  { label: "Hungarian Major",     group: "Other 7-Note Scales",   intervals: [0, 3, 4, 6, 7, 9, 10], letterSteps: [0, 1, 2, 3, 4, 5, 6] },
  // No standard name — the 8-note (whole-half) diminished scale with one
  // note dropped.
  dimGapped:       { label: "Diminished (Gapped)", group: "Other 7-Note Scales",   intervals: [0, 2, 3, 5, 6, 9, 11], letterSteps: [0, 1, 2, 3, 4, 5, 6] },

  // this one is like Phrygian dominant but it has a regular 7 instead of a flat 7
  byzantine:{ label: "Byzantine Scale",   group: "Other 7-Note Scales",  intervals: [0, 1, 4, 5, 7, 8, 11], letterSteps: [0, 1, 2, 3, 4, 5, 6] },

  majorPentatonic: { label: "Major Pentatonic",    group: "Pentatonic & Blues",    intervals: [0, 2, 4, 7, 9],  letterSteps: [0, 1, 2, 4, 5] },
  // 5th mode of major pentatonic, listed separately since it's used so
  // differently in practice (blues/rock soloing vs. major-key color).
  minorPentatonic: { label: "Minor Pentatonic",    group: "Pentatonic & Blues",    intervals: [0, 3, 5, 7, 10], letterSteps: [0, 2, 3, 4, 6] },
  // The blue note (b5) reuses the 5th's letter, flatted — F, Gb, G is the
  // standard spelling, not F, F#, G.
  blues:           { label: "Blues",               group: "Pentatonic & Blues",   intervals: [0, 3, 5, 6, 7, 10], letterSteps: [0, 2, 3, 4, 4, 6] },

  // Not diatonic — spelled with straight ascending sharps, the usual convention.
  wholeTone:       { label: "Whole Tone",          group: "Symmetric Scales",     intervals: [0, 2, 4, 6, 8, 10], letterSteps: [0, 1, 2, 3, 4, 5] },
  chromatic:       { label: "Chromatic",           group: "Symmetric Scales",
                     intervals: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], letterSteps: [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6] },
  // Octatonic — 8 notes, repeating W-H (or H-W) forever. These two ARE modes
  // of each other (rotate whole-half by one semitone and you get
  // half-whole exactly) — kept separate since they're used over completely
  // different chords (diminished-7th vs. dominant-7th). Two consecutive
  // degrees share a letter (flatted then natural), same trick as the blues
  // scale's blue note.
  dimWholeHalf:    { label: "Diminished (Whole-Half)", group: "Symmetric Scales",
                     intervals: [0, 2, 3, 5, 6, 8, 9, 11], letterSteps: [0, 1, 2, 3, 4, 5, 5, 6] },
  dimHalfWhole:    { label: "Diminished (Half-Whole)", group: "Symmetric Scales",
                     intervals: [0, 1, 3, 4, 6, 7, 9, 10], letterSteps: [0, 1, 2, 2, 3, 4, 5, 6] },

  // All 12 pitch classes, ordered by ascending 5th (equivalently, descending
  // 4th) instead of by semitone — the classic wheel, walked out as a
  // sequence: C G D A E B F# C# G# D# A# E#. Each step is +7 semitones
  // (wrapped to stay in one octave, so this renders sanely on piano/staff)
  // and +4 letters (a 5th is always 4 letters, wrapped mod 7 too — which
  // still spells correctly, since spelling only depends on letterStep's
  // position mod 7, not its raw magnitude). Verified this lands on the
  // conventional accumulating-sharps spelling all the way to E# before
  // closing back on the root.
  circleOfFifths:  { label: "Circle of Fourths/Fifths", group: "Circle of Fifths",
                     intervals: [0, 7, 2, 9, 4, 11, 6, 1, 8, 3, 10, 5],
                     letterSteps: [0, 4, 1, 5, 2, 6, 3, 0, 4, 1, 5, 2] },
};

// Display order for optgroups in the scale picker.
const SCALE_GROUPS = [
  "Major Scale Modes", "Melodic Minor Modes", "Harmonic Minor Modes",
  "Other 7-Note Scales", "Pentatonic & Blues", "Symmetric Scales", "Circle of Fifths",
];

// For each scale, which OTHER scales (at some root offset from it) contain
// the exact same set of notes — e.g. C Minor and Eb Major share every note,
// just rooted on a different degree. This is computed, not hand-curated: for
// every pair of (different) scales, try every possible root offset and keep
// the ones whose pitch-class sets are identical. That makes it automatically
// correct for relationships that are easy to miss by hand — e.g. the two
// octatonic diminished scales turn out to be exact matches of each other,
// offset by a whole step.
//
// ENHARMONIC_MATCHES[key] = [{key: otherKey, offset}, ...], where "otherKey
// rooted at (thisRoot + offset) mod 12" has identical notes to "key rooted
// at thisRoot", for any thisRoot.
const ENHARMONIC_MATCHES = (() => {
  const bitmaskOf = (key) => {
    let mask = 0;
    for (const iv of SCALES[key].intervals) mask |= 1 << (iv % 12);
    return mask;
  };
  const rotate = (mask, offset) => {
    let out = 0;
    for (let pc = 0; pc < 12; pc++) if (mask & (1 << pc)) out |= 1 << ((pc + offset) % 12);
    return out;
  };
  const masks = {};
  for (const key in SCALES) masks[key] = bitmaskOf(key);

  const result = {};
  for (const keyA in SCALES) {
    result[keyA] = [];
    for (const keyB in SCALES) {
      if (keyB === keyA) continue; // same scale type at a different root isn't what we're after here
      for (let offset = 0; offset < 12; offset++) {
        if (rotate(masks[keyB], offset) === masks[keyA]) result[keyA].push({ key: keyB, offset });
      }
    }
  }
  return result;
})();

// A dominant 7th's 3rd and 7th form a tritone, and that exact pair of pitch
// classes reappears — spelled the other way round — as the 7th and 3rd of
// exactly one other dominant 7th, rooted a tritone away (G7's B-F is Db7's
// F-Cb). That shared tritone is what makes swapping one for the other work
// (the classic "tritone substitution"): both chords also resolve to the
// very same tonic, down a perfect 5th from the original root, which is the
// same target reached going down just a half step from the substitute's
// root.
//
// `pitchClasses` is any chord's actual sounding tones (e.g. chordIdx in
// chords.html), not assumed to already be a dominant 7th — so this finds
// every dominant root implicated by ANY tritone present, which generalizes
// past the plain-V7 case to diminished/half-diminished chords (which
// contain tritones of their own) and altered dominants whose alterations
// introduce an extra one. A fully-diminished 7th chord has 2 tritones, so
// it implicates up to 4 different dominant 7ths.
function tritoneDominantRoots(pitchClasses) {
  const present = new Set(pitchClasses.map(pc => ((pc % 12) + 12) % 12));
  const roots = new Set();
  for (const a of present) {
    const b = (a + 6) % 12;
    if (present.has(b)) roots.add((a + 8) % 12);
  }
  return roots;
}
function dominantResolutionRoot(rootIdx) {
  return (rootIdx + 5) % 12;
}
// The same tritone shared by a dominant 7th and its tritone-sub partner is
// also exactly what's left of that dominant's 7♭9 voicing with the root
// dropped (C7♭9 = C E G Bb Db; drop the C and E-G-Bb-Db is left) — a
// fully-diminished 7th chord. That chord is symmetric (stacked minor
// 3rds, repeating every 3 semitones), so it could technically be spelled
// rooted on any of its 4 notes, but by convention only one is used as the
// substitute: the one rooted a half step ABOVE the dominant (Db°7 for C7).
function diminishedSubRoot(dominantRootIdx) {
  return (dominantRootIdx + 1) % 12;
}

// ---- Enharmonic chord identities ----
// Chords that are the exact same set of pitch classes, just spelled/rooted
// differently — a literal identity, not a substitution (which trades a
// tritone for a DIFFERENT set of notes serving the same function). Curated
// to the well-known cases below, rather than derived generically, so every
// pill this produces is a chord shape that's actually commonly named that
// way:
//  - A fully-diminished 7th repeats every minor 3rd, so its 4 notes can
//    each be called the root (C°7 = D#°7 = F#°7 = A°7).
//  - An augmented triad repeats every major 3rd, so its 3 notes can each
//    be called the root (Caug = Eaug = G#aug).
//  - A minor 7th chord and a major triad with an added 6th, rooted a
//    minor 3rd above it, are the exact same notes (Cm7 = C Eb G Bb;
//    Eb6 = Eb G Bb C).
const SHAPE_DIM7 = "dim7", SHAPE_AUG = "aug", SHAPE_MIN7 = "min7", SHAPE_MAJ6 = "maj6";
function chordShapeKey(quality, size, seventhKey) {
  if (quality === "diminished" && size === "7th" && seventhKey === "dim7") return SHAPE_DIM7;
  if (quality === "augmented" && size === "triad") return SHAPE_AUG;
  if (quality === "minor" && size === "7th" && seventhKey === "minor7") return SHAPE_MIN7;
  if (quality === "major" && size === "6th") return SHAPE_MAJ6;
  return null;
}
// Root offset (relative to the chord currently being viewed) of each
// enharmonic partner, and what to build there.
const ENHARMONIC_PARTNERS = {
  [SHAPE_DIM7]: [3, 6, 9].map(offset => ({ offset, quality: "diminished", size: "7th", seventhKey: "dim7", symbol: DIM7_SYMBOL })),
  [SHAPE_AUG]:  [4, 8].map(offset => ({ offset, quality: "augmented", size: "triad", symbol: QUALITY_SYMBOL.augmented })),
  [SHAPE_MIN7]: [{ offset: 3, quality: "major", size: "6th", symbol: "6" }],
  [SHAPE_MAJ6]: [{ offset: 9, quality: "minor", size: "7th", seventhKey: "minor7", symbol: SEVENTH_SYMBOL.minor7 + "7" }],
};
function enharmonicChordsOf(rootIdx, quality, size, seventhKey) {
  const shape = chordShapeKey(quality, size, seventhKey);
  if (!shape) return [];
  return ENHARMONIC_PARTNERS[shape].map(p => ({ ...p, pc: (rootIdx + p.offset) % 12 }));
}

// Everything the three substitution wheels show for the chord being viewed.
// tritone: dominant 7th and diminished 7th stand-ins (not the chord itself);
// resolution: pitch classes a dominant implicated here resolves to (a fifth
// down; the wheel's major/minor toggle picks the chord quality there);
// enharmonic: same-notes chords the builder can actually make (a "6th" size
// has no builder setting, so Cm7 = Eb6 is left out).
function chordSubstitutions({ rootIdx, toneIdx, quality, size, seventhKey }) {
  const tritone = [], resolution = [];
  const seen = new Set();
  const isSelf = (pc, q, sk) => pc === rootIdx && q === quality && size === "7th" && sk === seventhKey;
  for (const domPc of tritoneDominantRoots(toneIdx)) {
    if (!resolution.includes(dominantResolutionRoot(domPc))) resolution.push(dominantResolutionRoot(domPc));
    const dimPc = diminishedSubRoot(domPc);
    for (const c of [
      { pc: domPc, quality: "major", seventhKey: "dominant7", symbol: DOMINANT7_SYMBOL },
      { pc: dimPc, quality: "diminished", seventhKey: "dim7", symbol: DIM7_SYMBOL },
    ]) {
      const key = `${c.quality}|${c.pc}`;
      if (seen.has(key) || isSelf(c.pc, c.quality, c.seventhKey)) continue;
      seen.add(key);
      tritone.push({ ...c, size: "7th" });
    }
  }
  const enharmonic = enharmonicChordsOf(rootIdx, quality, size, seventhKey).filter(c => SIZE_ORDER.includes(c.size));
  return { tritone, resolution, enharmonic };
}

// One octave (like buildChord's tones, {interval, letterStep} pairs), plus
// the root repeated an octave up so the run actually closes (e.g. C D E F G
// A B C, not stopping dangling on B) — that closing tone also matters for
// the circle view, where it's what draws the last leading-tone-to-tonic arc.
function buildScale(key) {
  const s = SCALES[key];
  const tones = s.intervals.map((interval, i) => ({ interval, letterStep: s.letterSteps[i] }));
  tones.push({ interval: 12, letterStep: 7 });
  return { label: s.label, tones };
}

// ---------- Circle edge groups ----------
// Which lines the chord circle draws, grouped by the RELATIONSHIP between
// the chord/scale degrees (their positions in the tone list) rather than by
// interval size:
//   stepwise  - each degree to the next (1-2, 2-3, 3-4...); with `wrap`, the
//               last degree also back to the root an octave up (7-1)
//   fromRoot  - the root to every other degree (1-2, 1-3, 1-4...)
//   internal  - every remaining pair (2-4, 2-5, 3-5...)
// `pcs` is the pitch class of each distinct degree, root first (callers drop
// a scale's closing octave tone). `enabled` is an array/Set of group names.
// A pair in several groups (1-2 is both stepwise and fromRoot) comes back
// ONCE with all its groups listed, so the view draws it once. Pairs that
// land on the same two pitch classes are likewise merged. Returns
// [{ from, to, fromIdx, toIdx, groups }] (pitch classes + degree indices,
// fromIdx < toIdx; the wrap edge is fromIdx 0 / toIdx n-1, groups incl. stepwise).
// The pitch classes the circle joins with arcs. A scale's closing octave
// tone (exactly 12 semitones, the root again) is not a separate degree, so
// it is dropped. A chord's 9th/11th/13th (13+ semitones) are real tones and
// must stay: they once got dropped with it, leaving no arcs to the top note.
function arcPitchClasses(idx, tones) {
  const last = tones[tones.length - 1];
  return tones.length > 1 && last.interval === 12 ? idx.slice(0, -1) : idx;
}

// An augmented triad is three notes a major 3rd apart (C E G#), so no single
// interval marks it: a major-3rd pair counts as tension only when the third
// note of its triad (C-E needs G#) is present too.
function completesAugmentedTriad(pcs, pc) {
  const base = ((pc % 4) + 4) % 4;
  return [base, base + 4, base + 8].every(n => pcs.includes(n));
}
// Interval classes (semitones, folded) the optional "tension" group joins.
const TENSION_INTERVALS = [1, 6];
const CIRCLE_EDGE_GROUPS = ["stepwise", "fromRoot", "internal"];

function circleEdges(pcs, enabled, { wrap = false } = {}) {
  const on = new Set(enabled);
  const n = pcs.length;
  const seen = new Map();
  const edges = [];
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      if (pcs[i] === pcs[j]) continue;
      const groups = [];
      if (j === i + 1 || (wrap && i === 0 && j === n - 1)) groups.push("stepwise");
      if (i === 0) groups.push("fromRoot");
      if (!groups.length) groups.push("internal");
      // "tension" cuts across the positional groups: any pair a half step
      // (or its inversion, a 7th) or a tritone apart, wherever it sits.
      const gap = ((pcs[j] - pcs[i]) % 12 + 12) % 12;
      const cls = Math.min(gap, 12 - gap);
      if (TENSION_INTERVALS.includes(cls) || (cls === 4 && completesAugmentedTriad(pcs, pcs[i]))) groups.push("tension");
      const shown = groups.filter(g => on.has(g));
      if (!shown.length) continue;
      const key = Math.min(pcs[i], pcs[j]) + "-" + Math.max(pcs[i], pcs[j]);
      if (seen.has(key)) {
        for (const g of groups) if (!seen.get(key).groups.includes(g)) seen.get(key).groups.push(g);
        continue;
      }
      const edge = { from: pcs[i], to: pcs[j], fromIdx: i, toIdx: j, groups };
      seen.set(key, edge);
      edges.push(edge);
    }
  }
  return edges;
}

// Style for the interval between two pitch classes, going up from the lower
// to the higher (0-11 semitones, unreduced — so a 3rd and its inversion, a
// 6th, land in different categories even though they share a color: the
// color is keyed to the pair's shorter-direction distance, same as before,
// but `category` now keys off the actual size, so the circle-view toggles
// read as 2nds/3rds/4ths-5ths/tritone/6ths/7ths). Used to color arcs/lines
// (circle view) and noteheads (notation view).
function intervalStyle(semitones) {
  switch (semitones) {
    case 1: return { color: "var(--half)", curved: true, name: "Half Step", category: "seconds" };
    case 2: return { color: "var(--whole)", curved: true, name: "Whole Step", category: "seconds" };
    case 3: return { color: "var(--minor)", curved: true, name: "Minor 3rd", category: "thirds" };
    case 4: return { color: "var(--major)", curved: true, name: "Major 3rd", category: "thirds" };
    case 5: return { color: "var(--fifth)", curved: true, name: "4th", category: "fifths" };
    case 6: return { color: "var(--tritone)", curved: false, name: "Tritone", category: "tritone" };
    case 7: return { color: "var(--fifth)", curved: true, name: "5th", category: "fifths" };
    case 8: return { color: "var(--major)", curved: true, name: "Minor 6th", category: "sixths" };
    case 9: return { color: "var(--minor)", curved: true, name: "Major 6th", category: "sixths" };
    case 10: return { color: "var(--whole)", curved: true, name: "Minor 7th", category: "sevenths" };
    case 11: return { color: "var(--half)", curved: true, name: "Major 7th", category: "sevenths" };
    default: return { color: "var(--ink-muted)", curved: false, name: "", category: null };
  }
}

function noteInfoFromName(name) {
  const letter = name[0];
  const acc = name[1] === "#" ? 1 : name[1] === "b" ? -1 : 0; // "Am" is A: a minor mark is not a flat
  return { letter, acc };
}

function pitchClassOf(letter, acc) {
  return ((LETTER_SEMITONE[letter] + acc) % 12 + 12) % 12;
}

// Like noteInfoFromName, but for a MELODY pitch token, which (unlike a
// chord root) always carries a specific octave digit — "E4", "Bb2", "F#3".
// Scientific pitch notation: C4 is middle C. Returns null for anything that
// doesn't match (letter, optional #/b, one or more digits), so callers can
// tell "not a pitch at all" apart from a genuine parse.
function parseMelodyPitch(token) {
  const m = /^([A-Ga-g])([#b]?)(\d+)$/.exec(token);
  if (!m) return null;
  return { letter: m[1].toUpperCase(), acc: m[2] === "#" ? 1 : m[2] === "b" ? -1 : 0, octave: Number(m[3]) };
}

// MIDI note number for a melody pitch — used for playback frequency and
// (via octave*7 + letter-index) for staff placement.
function midiFromPitch(letter, acc, octave) {
  return (octave + 1) * 12 + pitchClassOf(letter, acc);
}

// Spell a chord tone `letterStepsUp` letters above the root (2 = third, 4 = fifth),
// `semitoneInterval` semitones above the root pitch class. Returns the correct
// letter + accidental (not just the nearest enharmonic pitch class), e.g. a
// diminished fifth on C is spelled Gb, not F#.
//
// A double sharp/flat (acc === ±2) is respelled one letter over — e.g. A## is
// shown as B, E## as F# — since nothing is lost (same pitch) and it's just
// easier to read. This is a purely local, mechanical simplification; it does
// NOT solve enharmonic choice in general (see the note where this is called).
function spellDegree(rootName, semitoneInterval, letterStepsUp) {
  const root = noteInfoFromName(rootName);
  const rootPC = pitchClassOf(root.letter, root.acc);
  const rootLetterIdx = LETTERS.indexOf(root.letter);
  const targetPC = ((rootPC + semitoneInterval) % 12 + 12) % 12;

  let letterIdx = (rootLetterIdx + letterStepsUp) % 7;
  let octaveBump = Math.floor((rootLetterIdx + letterStepsUp) / 7);
  let acc = targetPC - LETTER_SEMITONE[LETTERS[letterIdx]];
  while (acc > 6) acc -= 12;
  while (acc < -6) acc += 12;

  if (acc >= 2 || acc <= -2) {
    const shift = acc >= 2 ? 1 : -1;
    const absIdx = letterIdx + shift;
    letterIdx = (absIdx + 7) % 7;
    octaveBump += Math.floor(absIdx / 7);
    acc = targetPC - LETTER_SEMITONE[LETTERS[letterIdx]];
    while (acc > 6) acc -= 12;
    while (acc < -6) acc += 12;
  }

  return { letter: LETTERS[letterIdx], acc, octaveBump, pitchClass: targetPC };
}

const ACCIDENTAL_SYMBOL = { "-2": "♭♭", "-1": "♭", "0": "", "1": "♯", "2": "♯♯" };

// A spellDegree() result's `acc` can in principle run past ±2 before the
// double-accidental respelling kicks in; clamp defensively so a lookup
// never misses (used identically by the fretboard, piano, and notation
// views for note labels).
function accidentalSymbolFor(acc) {
  return ACCIDENTAL_SYMBOL[String(Math.max(-2, Math.min(2, acc)))] || "";
}

// ---- Scale lookup by name + Roman numerals ----
// Matches a typed scale name ("dorian", "Altered", "harmonic minor",
// "byzantine") to its SCALES key — case/space/punctuation-insensitive, and
// accepts either the key ("harmonicMinor") or the label ("Harmonic Minor").
// Used by the song header's "Scales:" line. Returns null when unknown.
function findScaleKey(text) {
  const norm = s => String(s).toLowerCase().replace(/[^a-z0-9]/g, "");
  let want = norm(text);
  if (!want) return null;
  // The two modes whose labels only carry the alias in parentheses.
  if (want === "ionian") want = "major";
  else if (want === "aeolian") want = "minor";
  for (const key in SCALES) {
    if (norm(key) === want || norm(SCALES[key].label) === want) return key;
  }
  return null;
}

// Roman numeral for a chord, relative to a scale's root: the numeral comes
// from the chord root's semitone distance above the scale root (so it works
// for any scale, diatonic or not), with flats/sharps for the non-major-scale
// distances (bIII, #IV, bVII). Case shows the chord's own quality — upper =
// major (and sus), lower = minor, lower + "°" = diminished, upper + "+" =
// augmented — not whether the chord is in the scale.
const ROMAN_BY_SEMITONE = ["I", "bII", "II", "bIII", "III", "IV", "#IV", "V", "bVI", "VI", "bVII", "VII"];
function romanNumeral(scaleRootName, chordRootName, quality) {
  const s = noteInfoFromName(scaleRootName), c = noteInfoFromName(chordRootName);
  const d = ((pitchClassOf(c.letter, c.acc) - pitchClassOf(s.letter, s.acc)) % 12 + 12) % 12;
  let numeral = ROMAN_BY_SEMITONE[d];
  if (quality === "minor" || quality === "diminished") numeral = numeral.toLowerCase();
  // lowercasing "bII" gives "bii" — fine: the accidental stays a lowercase b.
  if (quality === "diminished") numeral += "°";
  if (quality === "augmented") numeral += "+";
  return numeral;
}

// ---- Theory page: key from the circle of fifths, Roman-numeral chord bar ----
// Root names of the circle's wedges, in wheel order (C at the top, fifths
// clockwise); the outer ring is the major keys, the inner ring their relative
// minors. All are ROOT_OPTIONS spellings, so they can be set on the root select.
const FIFTHS_ROOTS = {
  major: ["C", "G", "D", "A", "E", "B", "F#", "Db", "Ab", "Eb", "Bb", "F"],
  minor: ["A", "E", "B", "F#", "C#", "G#", "Eb", "Bb", "F", "C", "G", "D"],
};

// The triad quality built on each degree of a 7-note scale, as
// [{ degree, rootName, quality, numeral }] (quality and numeral are null where
// the stacked thirds are not a major / minor / diminished / augmented triad,
// e.g. a sus-like degree). Scales that do not have 7 notes give null: the bar
// has no obvious one-chord-per-degree reading there.
function scaleChords(rootName, scaleKey) {
  const s = SCALES[scaleKey];
  if (!s || s.intervals.length !== 7) return null;
  const iv = s.intervals;
  const gap = (a, b) => ((iv[b % 7] - iv[a % 7]) % 12 + 12) % 12;
  return iv.map((interval, i) => {
    const sp = spellDegree(rootName, interval, s.letterSteps[i]);
    const spelled = sp.letter + (sp.acc === 1 ? "#" : sp.acc === -1 ? "b" : "");
    // Double accidentals / E# style names are not root-select options: use the
    // first option with the same pitch class.
    const name = ROOT_OPTIONS.includes(spelled) ? spelled : ROOT_OPTIONS.find(n => { const x = noteInfoFromName(n); return pitchClassOf(x.letter, x.acc) === sp.pitchClass; });
    const third = gap(i, i + 2), fifth = gap(i, i + 4);
    const quality = third === 4 && fifth === 7 ? "major" : third === 3 && fifth === 7 ? "minor"
      : third === 3 && fifth === 6 ? "diminished" : third === 4 && fifth === 8 ? "augmented" : null;
    return { degree: i + 1, rootName: name, quality, numeral: quality ? romanNumeral(rootName, name, quality) : null };
  });
}

// What clicking a circle-of-fifths wedge does: the page's key becomes that
// key (the outer ring is the major key, the inner ring the minor key on the
// same wedge) and the chord becomes the first one in it (I or i, as a triad).
// Returns { root, scale, chordRoot, chordQuality }.
function fifthsPick(index, ring) {
  const root = FIFTHS_ROOTS[ring][index];
  const scale = ring === "minor" ? "minor" : "major";
  const first = scaleChords(root, scale)[0];
  return { root, scale, chordRoot: first.rootName, chordQuality: first.quality };
}

// ---------- Playback note sequences (Instrument panel's Play button) ----------
// Pure: which MIDI notes sound, and when. Times are seconds at normal speed;
// the player divides by a speed factor. Kept apart from the Web Audio code
// (views.js) so it can be tested without a browser.
function midiToFreq(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

// Root MIDI of the Progressions page's stacked piano: the root sits between
// A3 (57) and A4 (69), whichever key matches its pitch class. renderPianoStacked
// and chordPlaybackSteps share this so what's heard is what's drawn.
function stackedRootMidi(rootName) {
  const info = noteInfoFromName(rootName);
  return 57 + ((pitchClassOf(info.letter, info.acc) - 9 + 12) % 12);
}

// The one place a chord's tones get absolute pitches (ADR 0020, 0029).
// Returns [{ toneIndex, midi, interval, letterStep }] in strictly ascending
// pitch, so the Progressions piano, the sound and the playback highlight all
// read the same notes. `options.voicing` names the voicing (see VOICINGS).
// With none (the Theory page), or an unknown name, the chord is in root
// position with its root at `rootMidi`; the named voicings, "root" included,
// are all placed by one rule (see `place` in voicingNotes): the right hand
// centred near VOICING_CENTER, so a progression stays in one register.
// In root position each tone sits at rootMidi + its interval (9th/11th/13th
// an octave up, never folded down) and a tone the builder lists late but that
// sits low (add2, add4) is heard in its place, not after the 5th. Every
// voicing is built from the tones it is given, so a transposed chord keeps
// its shape, and a chord that would top `maxMidi` is shifted down whole
// octaves, never clipped.
// A voicing may sound a note the chord doesn't list (rootless voicings add
// the 9th, and the 13th of a dominant): that entry's toneIndex is past the
// end of `tones` (numbered in the order they are made), and its interval and
// letterStep say what it is, so a caller can spell and colour it
// (voicedToneList). A separate bass root is flagged `bass: true`.
function voiceChord(tones, rootMidi, options = {}) {
  const maxMidi = options.maxMidi ?? CHORD_VOICE_MAX_MIDI;
  const voiced = voicingNotes(tones, rootMidi, options.voicing)
    .sort((a, b) => a.midi - b.midi || a.toneIndex - b.toneIndex);
  const top = voiced.length ? voiced[voiced.length - 1].midi : 0;
  const shift = top > maxMidi ? 12 * Math.ceil((top - maxMidi) / 12) : 0;
  return voiced.map(v => ({ ...v, midi: v.midi - shift }));
}
const CHORD_VOICE_MAX_MIDI = 92; // the Progressions piano's top key (G#6)

// The voicings the Progressions piano offers, in dropdown order. `family`
// groups the ones Smooth may choose between (null: no choice to make).
const VOICINGS = [
  { key: "root", label: "Root position", family: "inversions" },
  { key: "inv1", label: "1st inversion", family: "inversions" },
  { key: "inv2", label: "2nd inversion", family: "inversions" },
  { key: "inv3", label: "3rd inversion (needs 4+ notes)", family: "inversions" },
  { key: "shell", label: "Shell: root, 7th, 3rd", family: null },
  { key: "rootlessA", label: "Rootless A: 3-5-7-9", family: "rootless" },
  { key: "rootlessB", label: "Rootless B: 7-9-3-5", family: "rootless" },
  { key: "bassFull", label: "Bass root + full chord", family: null },
];
// Voicings that are only a shape (shell, rootless A/B) have no root to hang
// their register on, so they all use one rule: the right hand is placed, in
// whole octaves, where its average pitch is closest to this key (F4). The
// separate bass root then sits at least BASS_GAP semitones under the right hand.
const VOICING_CENTER = 65, BASS_GAP = 7, BASS_MIN_MIDI = 40; // E2, the Progressions piano's lowest key
const NATURAL_9 = { interval: 14, letterStep: 8 }, NATURAL_13 = { interval: 21, letterStep: 12 };

// The notes ([{ toneIndex, midi, interval, letterStep, bass? }], unsorted) of
// one voicing, before the shift under the top key.
function voicingNotes(tones, rootMidi, voicing) {
  const rootPosition = () => tones.map((t, toneIndex) => ({ toneIndex, midi: rootMidi + t.interval, interval: t.interval, letterStep: t.letterStep }));
  const bassRoot = () => ({ toneIndex: 0, midi: rootMidi - 12, interval: 0, letterStep: 0, bass: true });
  // The lowest key at or above `floor` that is `interval` above the root.
  const atOrAbove = (interval, floor) => floor + ((((rootMidi + interval - floor) % 12) + 12) % 12);
  const step = s => { const i = tones.findIndex(t => t.letterStep === s); return i < 0 ? null : i; };
  const third = tones.length > 1 ? 1 : null, fifth = tones.length > 2 ? 2 : null;
  const seventh = step(6) ?? step(5); // a 6th chord's 6th stands in for the 7th

  // Placement (every named voicing): the right hand goes, in whole octaves,
  // where its average pitch is closest to VOICING_CENTER; a separate bass root
  // goes under it, BASS_GAP or more semitones below the right hand's lowest note.
  const place = (hand, bass) => {
    const mean = hand.reduce((sum, n) => sum + n.midi, 0) / hand.length;
    const shift = 12 * Math.round((VOICING_CENTER - mean) / 12);
    const out = hand.map(n => ({ ...n, midi: n.midi + shift }));
    if (!bass) return out;
    const lowest = Math.min(...out.map(n => n.midi)) - BASS_GAP;
    let bassMidi = rootMidi + 12 * Math.floor((lowest - rootMidi) / 12);
    if (bassMidi < BASS_MIN_MIDI) bassMidi += 12;
    return [{ ...bassRoot(), midi: bassMidi }, ...out];
  };
  if (voicing === "root") return place(rootPosition(), false);
  if (/^inv[1-3]$/.test(voicing)) {
    // Inversion n: the n lowest notes move up an octave. A chord with n or
    // fewer notes has no such inversion, so it stays in root position.
    const n = Number(voicing[3]);
    const notes = rootPosition().sort((a, b) => a.midi - b.midi || a.toneIndex - b.toneIndex);
    return place(n >= notes.length ? notes : notes.map((v, i) => i < n ? { ...v, midi: v.midi + 12 } : v), false);
  }
  if (voicing === "bassFull") return place(rootPosition(), true);

  // Notes made up for a voicing (a natural 9th or 13th) get the next toneIndex.
  let extra = tones.length;
  const own = i => ({ toneIndex: i, interval: tones[i].interval, letterStep: tones[i].letterStep });
  const made = def => ({ toneIndex: extra++, ...def });
  const part = i => i === null ? null : own(i);

  // Shape voicings: stack the right-hand tones upward in order, then place them.
  const withBass = (parts) => {
    const out = [];
    let at = 0;
    for (const t of parts) { at = atOrAbove(t.interval, out.length ? at + 1 : 0); out.push({ ...t, midi: at }); }
    return place(out, true);
  };

  if (voicing === "shell") {
    // Bass root, then the 7th (the 5th if the chord has no 7th) and above it the 3rd.
    return withBass([part(seventh ?? fifth), part(third)].filter(Boolean));
  }
  if (voicing === "rootlessA" || voicing === "rootlessB") {
    const dominant = seventh !== null && tones[seventh].letterStep === 6 && tones[seventh].interval === 10 && third !== null && tones[third].interval === 4;
    let roles;
    if (seventh === null) {
      // No 7th to hang a rootless voicing on: just the chord's own notes above the root.
      roles = tones.map((t, i) => i).filter(i => i > 0).sort((a, b) => tones[a].interval - tones[b].interval).map(part);
    } else {
      const ninth = () => { const i = step(8); return i === null ? made(NATURAL_9) : own(i); };
      const thirteenth = () => { const i = step(12); return i === null ? made(NATURAL_13) : own(i); };
      roles = voicing === "rootlessB"
        ? [part(seventh), ninth(), part(third), part(fifth)]
        : dominant ? [part(third), thirteenth(), part(seventh), ninth()] : [part(third), part(fifth), part(seventh), ninth()];
    }
    return withBass(roles.filter(Boolean));
  }
  return rootPosition(); // no voicing named (ADR 0020's default: root at rootMidi) or an unknown one
}

// A chord tone as a degree of the chord: { label: "3", "♭7", "♯9", "13", ...,
// group: the degree it is coloured as }. letterStep says which degree it is
// (0 root, 1 2nd, 2 3rd ... 6 7th, 8 9th, 10 11th, 12 13th); the interval,
// compared with the major-scale one, gives the ♭ or ♯. The 2nd, 4th and 6th
// share the colour group of the 9th, 11th and 13th (the same notes an octave up).
const DEGREE_BY_LETTERSTEP = [
  { number: 1, natural: 0, group: 1 }, { number: 2, natural: 2, group: 9 }, { number: 3, natural: 4, group: 3 },
  { number: 4, natural: 5, group: 11 }, { number: 5, natural: 7, group: 5 }, { number: 6, natural: 9, group: 13 },
  { number: 7, natural: 11, group: 7 }, null, { number: 9, natural: 14, group: 9 }, null,
  { number: 11, natural: 17, group: 11 }, null, { number: 13, natural: 21, group: 13 },
];
function chordDegree(tone) {
  const d = DEGREE_BY_LETTERSTEP[tone.letterStep];
  if (!d) return { label: "", group: 0 };
  const off = tone.interval - d.natural;
  const acc = off === 0 ? "" : off < 0 ? "♭".repeat(-off) : "♯".repeat(off);
  return { label: acc + d.number, group: d.group };
}

// A chord's tones plus the ones its voicing made up (see voiceChord), so
// index i of the result is the tone behind `voiced[...].toneIndex === i`.
function voicedToneList(tones, voiced) {
  const list = tones.slice();
  for (const v of voiced) if (v.toneIndex >= tones.length) list[v.toneIndex] = { interval: v.interval, letterStep: v.letterStep };
  return list;
}

// Smooth voicing: walks a song's chords in order, and for each picks, among
// the voicings in the chosen one's family, the voicing whose right-hand notes
// (everything but a separate bass root) move least from the previous chord's.
// Each is also tried an octave up or down so a line can stay put.
// `chords` is [{ rootName, tones } | null] (null = a rest, skipped, the
// previous chord carries over); the result is parallel to it, each entry the
// voiceChord result or null. The first chord uses the chosen voicing as is.
// A voicing with no family (shell, bass + chord) has nothing to choose
// between. voiceChord itself stays stateless: this just calls it per chord.
const SMOOTH_MIN_MIDI = 52, SMOOTH_MAX_MIDI = CHORD_VOICE_MAX_MIDI; // right hand shifted by an octave stays on the piano
function smoothVoicings(chords, voicing, options = {}) {
  const family = (VOICINGS.find(v => v.key === voicing) || {}).family;
  const keys = family ? VOICINGS.filter(v => v.family === family).map(v => v.key) : [voicing];
  const shifts = family ? [0, -12, 12] : [0];
  let prev = null;
  return chords.map(chord => {
    if (!chord) return null;
    const rootMidi = stackedRootMidi(chord.rootName);
    let best = null;
    const candidates = prev ? keys : [voicing];
    for (const key of candidates) {
      for (const shift of prev ? shifts : [0]) {
        const voiced = voiceChord(chord.tones, rootMidi, { ...options, voicing: key })
          .map(v => ({ ...v, midi: v.midi + shift }));
        const hand = voiced.filter(v => !v.bass);
        if (shift && (hand[0].midi < SMOOTH_MIN_MIDI || voiced[voiced.length - 1].midi > SMOOTH_MAX_MIDI)) continue;
        const cost = prev ? voicingMovement(prev, voiced) : 0;
        // strict < keeps the first of equals: the chosen voicing, unshifted, wins ties
        if (!best || cost < best.cost) best = { voiced, cost };
      }
    }
    prev = best.voiced;
    return best.voiced;
  });
}
// How far `next`'s right-hand notes are from `prev`'s: each note's distance
// to the nearest previous right-hand note, summed (shared notes cost 0).
function voicingMovement(prev, next) {
  const before = prev.filter(v => !v.bass).map(v => v.midi);
  return next.filter(v => !v.bass).reduce((sum, v) => sum + Math.min(...before.map(m => Math.abs(m - v.midi))), 0);
}

// Chord: each tone on its own, low to high, then all together as a block.
// `options.voicing` picks the voicing; `options.voiced` is a ready-made
// voiceChord result (Smooth) and wins over it.
function chordPlaybackSteps(rootName, tones, options = {}) {
  const rootMidi = stackedRootMidi(rootName);
  const midis = (options.voiced || voiceChord(tones, rootMidi, options)).map(v => v.midi);
  const arpGap = 0.5, arpLen = 0.85, blockLen = 2.2;
  const steps = midis.map((m, i) => ({ start: i * arpGap, dur: arpLen, midis: [m] }));
  const blockStart = midis.length * arpGap + 0.2;
  steps.push({ start: blockStart, dur: blockLen, midis: midis.slice() });
  return { rootMidi, steps, total: blockStart + blockLen + 0.2 };
}

// Scale: the shown tones ascending, one at a time, closing on the octave.
// Root sits at C4..B4 (60 + pitch class), matching the Theory page's audio.
function scalePlaybackSteps(rootName, tones) {
  const info = noteInfoFromName(rootName);
  const rootMidi = 60 + pitchClassOf(info.letter, info.acc);
  const offsets = tones.map(t => t.interval).sort((a, b) => a - b);
  if (offsets.length && offsets[offsets.length - 1] < 12) offsets.push(12);
  const gap = 0.4, len = 0.6;
  const steps = offsets.map((o, i) => ({ start: i * gap, dur: len, midis: [rootMidi + o] }));
  return { rootMidi, steps, total: offsets.length * gap + 0.4 };
}

// ---- Timbres (pure parameter tables; views.js turns them into Web Audio) ----
// Each timbre is a stack of sine partials (ratio to the fundamental, relative
// amplitude, decay time constant in seconds at middle C), so a piano's bright
// attack is just upper partials that die fast, and an organ is partials that
// never decay. Everything here is plain data/arithmetic so it can be tested
// without an AudioContext; playTone() in views.js is the only consumer.
//   inharm: stiff-string stretch, ratio_n = n*sqrt(1 + inharm*n^2)
//   pitchDecay: how strongly decay time shrinks as pitch rises (0 = none)
//   decay: multiplier on decay times for free-decaying (chord/scale) notes
//   holdScale: decay-time multiplier when the note holds its written length
//     (notation); Infinity = sustain at full level until the release
//   release: seconds of fade-out at the end of a note (capped by its length)
//   noise: optional pick/hammer click {amp, dur, cutoff} (relative to gain)
const TIMBRES = {
  classic: {
    label: "Classic (triangle)", wave: "triangle", attack: 0.02, release: 0.08,
    holdScale: Infinity, pitchDecay: 0,
    partials: [{ ratio: 1, amp: 1, tau: 0 }], // tau 0 = old behaviour: decay to silence across the note
  },
  piano: {
    label: "Piano", attack: 0.004, release: 0.15, holdScale: 2.5, pitchDecay: 0.6, decay: 0.6, inharm: 0.0004,
    partials: [
      { ratio: 1, amp: 1, tau: 1.6 }, { ratio: 1.0015, amp: 0.35, tau: 1.7 },
      { ratio: 2, amp: 0.7, tau: 1.0 }, { ratio: 3, amp: 0.45, tau: 0.7 },
      { ratio: 4, amp: 0.3, tau: 0.5 }, { ratio: 5, amp: 0.2, tau: 0.35 },
      { ratio: 6, amp: 0.14, tau: 0.25 }, { ratio: 7, amp: 0.1, tau: 0.18 },
      { ratio: 8, amp: 0.07, tau: 0.12 }, { ratio: 10, amp: 0.04, tau: 0.08 },
    ],
  },
  epiano: {
    label: "Electric piano", attack: 0.006, release: 0.2, holdScale: 2.5, pitchDecay: 0.4, decay: 0.6,
    partials: [
      { ratio: 1, amp: 1, tau: 2.0 }, { ratio: 1.004, amp: 0.5, tau: 2.0 }, // detuned pair = chorus shimmer
      { ratio: 2, amp: 0.35, tau: 1.2 }, { ratio: 3, amp: 0.12, tau: 0.8 },
      { ratio: 7, amp: 0.22, tau: 0.12 }, // the tine "ping"
    ],
  },
  pluck: {
    label: "Plucked string", attack: 0.002, release: 0.12, holdScale: 2, pitchDecay: 0.5, decay: 0.6, inharm: 0.0001,
    noise: { amp: 0.25, dur: 0.02, cutoff: 3000 },
    partials: [1, 2, 3, 4, 5, 6, 7, 8].map(n => ({ ratio: n, amp: 1 / Math.pow(n, 1.1), tau: 0.9 / (1 + 0.7 * (n - 1)) })),
  },
  pluckBass: {
    label: "Bass pluck", attack: 0.004, release: 0.15, holdScale: 2, pitchDecay: 0.3, decay: 0.6,
    noise: { amp: 0.12, dur: 0.03, cutoff: 1200 },
    partials: [
      { ratio: 1, amp: 1, tau: 1.3 }, { ratio: 2, amp: 0.8, tau: 0.8 }, { ratio: 3, amp: 0.45, tau: 0.5 },
      { ratio: 4, amp: 0.25, tau: 0.35 }, { ratio: 5, amp: 0.12, tau: 0.25 }, { ratio: 6, amp: 0.06, tau: 0.18 },
    ],
  },
  organ: {
    label: "Organ", attack: 0.02, release: 0.12, holdScale: Infinity, pitchDecay: 0,
    partials: [
      { ratio: 1, amp: 1, tau: 0.6 }, { ratio: 2, amp: 0.7, tau: 0.6 },
      { ratio: 3, amp: 0.35, tau: 0.6 }, { ratio: 4, amp: 0.5, tau: 0.6 },
      { ratio: 6, amp: 0.2, tau: 0.6 }, { ratio: 8, amp: 0.12, tau: 0.6 },
    ],
  },
};
const TIMBRE_ORDER = ["piano", "epiano", "pluck", "pluckBass", "organ", "classic"];
const TIMBRE_FALLBACK = "classic";
const TIMBRE_MAX_FREQ = 9000; // partials above this add only aliasing/harshness

function resolveTimbre(name) { return TIMBRES[name] ? name : TIMBRE_FALLBACK; }

// What "Auto" sound means: each instrument's own tone.
function defaultTimbreFor(instrument) {
  return { piano: "piano", guitar: "pluck", bass: "pluckBass" }[instrument] || TIMBRE_FALLBACK;
}

// Partials actually sounded for one note: absolute frequency, amplitude
// normalized so they sum to 1 (so `gain` is the note's peak level whatever
// the timbre), and decay time (Infinity = steady, shorter for higher notes
// and longer when `hold`ing a notation note's written length).
function timbrePartials(name, freq, duration, hold) {
  const t = TIMBRES[resolveTimbre(name)];
  const pitchScale = t.pitchDecay ? Math.min(2.5, Math.max(0.35, Math.pow(261.63 / freq, t.pitchDecay))) : 1;
  const list = [];
  for (const p of t.partials) {
    const ratio = t.inharm ? p.ratio * Math.sqrt(1 + t.inharm * p.ratio * p.ratio) : p.ratio;
    if (freq * ratio > TIMBRE_MAX_FREQ) continue;
    let tau = p.tau === 0 ? (hold ? Infinity : duration / 9.2) : p.tau * pitchScale * (hold ? 1 : (t.decay || 1));
    if (hold && p.tau !== 0) tau *= t.holdScale;
    list.push({ freq: freq * ratio, amp: p.amp, tau });
  }
  const sum = list.reduce((s, p) => s + p.amp, 0) || 1;
  list.forEach(p => { p.amp /= sum; });
  return list;
}

// attack/release in seconds, clamped so a very short note still fits both.
function timbreEnvelope(name, duration) {
  const t = TIMBRES[resolveTimbre(name)];
  return { attack: Math.min(t.attack, duration * 0.3), release: Math.min(t.release, duration * 0.3) };
}

// ---- Wrap bars (viewer-only setting; never stored in the song) ----

// Normalizes the Wrap control's value: a whole number >= 1 means "N bars per
// line", anything else (empty, 0, "off", negative, junk) means off (0).
function parseWrapBars(value) {
  const n = Math.floor(Number(value));
  return Number.isFinite(n) && n >= 1 ? n : 0;
}

// Splits a list into consecutive groups of `n` (n < 1 -> one group).
function chunkBars(list, n) {
  if (!(n >= 1)) return list.length ? [list.slice()] : [];
  const out = [];
  for (let i = 0; i < list.length; i += n) out.push(list.slice(i, i + n));
  return out;
}

// Re-flows a notation block's voices (arrays of events with `pos`/`dur` in
// 16th-note units) into systems of `bars` bars each. Every system's events
// are shifted so the system starts at pos 0, and an event that runs past
// its system's end is clipped there. Systems with no events are dropped.
// bars < 1 returns a single system with the voices untouched.
function splitVoicesIntoSystems(voices, beatsPerMeasure, bars) {
  if (!(bars >= 1)) return [voices];
  // ADR 0030: a meter object ({beats, upb}) or a plain beat count (quarters).
  const span = bars * (typeof beatsPerMeasure === "object" ? beatsPerMeasure.beats * beatsPerMeasure.upb : beatsPerMeasure * 4);
  const last = Math.max(0, ...voices.flat().map(ev => ev.pos));
  const systems = [];
  for (let s = 0; s * span <= last; s++) {
    const lo = s * span, hi = lo + span;
    const sys = voices.map(events => events
      .filter(ev => ev.pos >= lo && ev.pos < hi)
      .map(ev => ({ ...ev, pos: ev.pos - lo, dur: Math.min(ev.dur, hi - ev.pos) })));
    if (sys.some(events => events.length)) systems.push(sys);
  }
  return systems;
}

// A notation block's repeats ({from, to, times}, bar-boundary indexes) as seen
// by one wrapped system that starts at bar `base` and holds `bars` bars: opens
// kept only if they fall on one of its bars (0..bars-1), closes only on
// boundaries 1..bars, both re-based to the system; the other end becomes -1
// (never matches a boundary). Unwrapped (bars = Infinity, base = 0) is a no-op.
function repeatsForSystem(repeats, base, bars) {
  const out = [];
  for (const r of repeats || []) {
    const from = r.from - base, to = r.to - base;
    const opens = from >= 0 && from < bars, closes = to >= 1 && to <= bars;
    if (opens || closes) out.push({ ...r, from: opens ? from : -1, to: closes ? to : -1 });
  }
  return out;
}

// The repeats for system number `si` given the wrap setting (`wrapBars` 0 =
// off: one system holding every bar). Off must not compute si * Infinity
// (0 * Infinity is NaN, which silently dropped every repeat sign).
function repeatsForSystemIndex(repeats, si, wrapBars) {
  return wrapBars >= 1 ? repeatsForSystem(repeats, si * wrapBars, wrapBars) : repeatsForSystem(repeats, 0, Infinity);
}

// ---- Key signature placement ----
// Traditional octaves (flats B4 E5 A4 D5 G4 C5 F4, sharps F5 C5 G5 D5 A4 E5 B4)
// and the conventional left-to-right order.
const FLAT_ORDER = ["B", "E", "A", "D", "G", "C", "F"];
const SHARP_ORDER = ["F", "C", "G", "D", "A", "E", "B"];
const FLAT_OCTAVE = { B: 4, E: 5, A: 4, D: 5, G: 4, C: 5, F: 4 };
const SHARP_OCTAVE = { F: 5, C: 5, G: 5, D: 5, A: 4, E: 5, B: 4 };
// Octave that puts each letter INSIDE the treble staff (E4..F5), lowest fit.
const IN_STAFF_OCTAVE = { E: 4, F: 4, G: 4, A: 4, B: 4, C: 5, D: 5 };

// The marks of a key signature, left to right: [{letter, symbol, octave}].
// `acc` maps a letter to +1 (sharp) / -1 (flat). A circle-of-fifths set (only
// sharps or only flats, the first n of the conventional order) keeps the
// engraved placement. Any other set (E byzantine's G# D#, a mixed set) puts
// every accidental in its in-staff octave, still in the conventional letter
// order (flats first), so two marks never share a position.
function keySignatureMarks(acc) {
  acc = acc || {};
  const flats = FLAT_ORDER.filter(l => acc[l] < 0), sharps = SHARP_ORDER.filter(l => acc[l] > 0);
  const standard = (!flats.length || !sharps.length) &&
    (flats.length ? flats.every((l, i) => l === FLAT_ORDER[i]) : sharps.every((l, i) => l === SHARP_ORDER[i]));
  const octave = (l, trad) => (standard ? trad[l] : IN_STAFF_OCTAVE[l]);
  return [
    ...flats.map(l => ({ letter: l, symbol: "♭", octave: octave(l, FLAT_OCTAVE) })),
    ...sharps.map(l => ({ letter: l, symbol: "♯", octave: octave(l, SHARP_OCTAVE) })),
  ];
}

// ---- Camelot Wheel (DJ harmonic-mixing key codes) ----
// 1-12 with B = major, A = minor; C major is 8B, A minor 8A. Adjacent
// numbers are a fifth apart, and the same number is a relative major/minor.
// Indexed by the major key's pitch class (C = 0), so enharmonic spellings
// (Db/C#, Gb/F#) share a code by construction.
const CAMELOT_NUMBER_BY_MAJOR_PC = [8, 3, 10, 5, 12, 7, 2, 9, 4, 11, 6, 1];
// Semitones from a mode's tonic DOWN to its relative major (same notes).
const CAMELOT_MODE_OFFSET = { major: 0, dorian: 2, phrygian: 4, lydian: 5, mixolydian: 7, minor: 9, locrian: 11 };

// camelotCode("A", "minor") -> "8A". `tonic` is a note name or a pitch
// class 0-11; `scaleKey` is a SCALES key. Major and the pentatonic major
// give B; minor and the pentatonic minor give A; Dorian, Phrygian, Lydian,
// Mixolydian and Locrian take the code of the major key they share their
// notes with (D Dorian -> C major -> 8B). Everything else gives null.
function camelotCode(tonic, scaleKey) {
  let pc = tonic;
  if (typeof tonic === "string") { const i = noteInfoFromName(tonic); pc = pitchClassOf(i.letter, i.acc); }
  if (!Number.isInteger(pc)) return null;
  const key = scaleKey === "majorPentatonic" ? "major" : scaleKey === "minorPentatonic" ? "minor" : scaleKey;
  if (!Object.hasOwn(CAMELOT_MODE_OFFSET, key)) return null;
  const relMajor = (((pc - CAMELOT_MODE_OFFSET[key]) % 12) + 12) % 12;
  return CAMELOT_NUMBER_BY_MAJOR_PC[relMajor] + (key === "minor" ? "A" : "B");
}

// ---- Theory page: folded panels (this device only) ----
// Whether a panel (chord options, Progression) is folded away is a per-device
// view preference, like lyre-theme: one localStorage key per panel, "1" =
// hidden. Missing, unreadable or any other value means shown (the default).
// `storage` is passed in so the tests can hand over a plain object.
function readFoldState(storage, key) {
  try { return storage.getItem(key) === "1"; } catch (e) { return false; }
}
function writeFoldState(storage, key, hidden) {
  try { storage.setItem(key, hidden ? "1" : "0"); } catch (e) {}
}
