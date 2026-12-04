// Saved chord sets for the Theory page (ADR 0019): a named, ordered list of
// chord symbols, kept in the browser. Pure logic (no DOM) so the tests can
// load it next to theory.js + songs.js, which it needs for parseChordSymbol
// and buildChord. Chips are written in the chart grammar, so the same
// The canonical symbol for these fields only if the chart grammar reads it back
// as the same notes; otherwise null. Not every picker chord can be written:
// a plain triad with a flat/sharp 5th ("Bb5" reads as B-flat 5) and a minor
// chord with a sharp 5th ("-7+") or an augmented major 7th ("+Δ7") are
// ambiguous or unreadable in the grammar.
function savableChordSymbol(f) {
  const symbol = fieldsToChordSymbol(f);
  const back = chordSymbolToFields(symbol);
  if (!back) return null;
  const intervals = x => buildChord({
    quality: x.chordQuality, size: x.chordSize, seventhKey: x.chordSeventh,
    alt5: x.chordAlt5, alt9: x.chordAlt9, alt11: x.chordAlt11, alt13: x.chordAlt13,
  }).tones.map(t => t.interval).join(",");
  return intervals(back) === intervals(f) ? symbol : null;
}

// "Name: Dm7 G7 Cmaj7" text is what copy/paste, share links and a future
// song-header line all use.

const CHORD_SET_STORAGE_KEY = "lyre-chord-sets";
const CHORD_SET_MAX_CHORDS = 64;

// The Scales chord picker only has four qualities and no "add" tones, so a
// symbol it can't show (sus2/sus4, add9, bare 6) is not a usable chip.
function chordSymbolToFields(symbol) {
  const parsed = parseChordSymbol(symbol);
  if (!parsed || parsed.chord.addTone) return null;
  const c = parsed.chord;
  if (!SEVENTH_OPTIONS[c.quality]) return null;
  const seventh = SEVENTH_OPTIONS[c.quality].some(s => s.key === c.seventhKey) ? c.seventhKey : SEVENTH_OPTIONS[c.quality][0].key;
  return {
    chordRoot: parsed.root, chordQuality: c.quality, chordSize: c.size, chordSeventh: seventh,
    chordAlt5: c.alt5, chordAlt9: c.alt9, chordAlt11: c.alt11, chordAlt13: c.alt13,
  };
}

// The canonical symbol for the picker's field values, e.g. "D-7", "GΔ9".
function fieldsToChordSymbol(f) {
  const built = buildChord({
    quality: f.chordQuality, size: f.chordSize, seventhKey: f.chordSeventh,
    alt5: f.chordAlt5, alt9: f.chordAlt9, alt11: f.chordAlt11, alt13: f.chordAlt13,
  });
  // The display symbol uses ♭/♯ glyphs; the chart grammar reads plain b/#.
  return f.chordRoot + built.symbol.replace(/♭/g, "b").replace(/♯/g, "#");
}

// "Dm7 G7 Cmaj7" -> { chords, skipped } (the entry box). parseChordSetLine
// below does the same for "Name: Dm7 G7 Cmaj7".
// "Name: Dm7 G7 Cmaj7" -> { name, chords, skipped } (chords normalised to the
// canonical symbol; skipped = tokens that are not readable chords), or null
// when there is no name or no chord at all.
function parseChordList(text) {
  const chords = [], skipped = [];
  for (const token of String(text).split(/\s+/).filter(Boolean)) {
    const fields = chordSymbolToFields(token);
    const symbol = fields && savableChordSymbol(fields);
    if (symbol && chords.length < CHORD_SET_MAX_CHORDS) chords.push(symbol);
    else skipped.push(token);
  }
  return { chords, skipped };
}

function parseChordSetLine(line) {
  const m = /^\s*(.+?)\s*:\s+(.*)$/.exec(String(line));
  if (!m) return null;
  const { chords, skipped } = parseChordList(m[2]);
  if (!chords.length) return null;
  return { name: m[1], chords, skipped };
}

function serializeChordSet(set) {
  return `${set.name}: ${set.chords.join(" ")}`;
}

// What localStorage hands back (a JSON string, maybe missing or corrupt) ->
// a clean array of { name, chords }. Anything unreadable is dropped.
function loadChordSets(json) {
  let raw;
  try { raw = JSON.parse(json); } catch (e) { return []; }
  if (!Array.isArray(raw)) return [];
  const out = [];
  for (const s of raw) {
    if (!s || typeof s.name !== "string" || !s.name.trim() || !Array.isArray(s.chords)) continue;
    const chords = s.chords.filter(c => typeof c === "string" && chordSymbolToFields(c)).slice(0, CHORD_SET_MAX_CHORDS);
    if (!out.some(o => o.name === s.name.trim())) out.push({ name: s.name.trim(), chords });
  }
  return out;
}

function storeChordSets(sets) {
  return JSON.stringify(sets.map(s => ({ name: s.name, chords: s.chords })));
}

// A name not already used by another set ("Set", "Set 2", "Set 3"...).
function uniqueChordSetName(sets, wanted) {
  const base = (wanted || "Progression").trim() || "Progression";
  let name = base, n = 2;
  while (sets.some(s => s.name === name)) name = `${base} ${n++}`;
  return name;
}
