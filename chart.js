// The chart view, shared by the Progressions page and the Setlist page's level 5 (ADR 0033):
// draws a song's leadsheet (bars, chords, lyrics under the bars), its structure nav and the
// Wrap setting. It is a classic script sharing globals with the page, so the page supplies:
//   elements:  #leadsheet, #structureNav, #beatWidth, #showLyrics, #song (selected song key),
//              #wrapSel and #wrapCustom (Wrap), #bpm, #notationBlocksRow
//   functions: render() (redraw after a structure pick), applyTranspose(song) (the song as
//              shown), selectSeekPoint(el), showChordOnInstrument(root, chord, el),
//              buildPlaybackRowSequence(song), elForAbsUnit(song, unit)
//   state:     currentChord, loop, seekStartUnit, viewMode
// The Setlist page gives the last three groups no-op versions: it only reads the chart.

// Wrap (bars per line, 0 = off) — a viewer setting like the lyric size, kept
// in localStorage only; never written to the song text or any saved state.
function getWrapBars() {
  return parseWrapBars(document.getElementById("wrapSel").value === "custom"
    ? document.getElementById("wrapCustom").value
    : document.getElementById("wrapSel").value);
}
// The old single global value (read only now — ADR 0024; it is no longer written).
let LEGACY_WRAP = null;
try { LEGACY_WRAP = parseWrapSetting(localStorage.getItem("lyre-wrap-bars")); } catch (e) {}
// ADR 0037: the Wrap setting in this device's / the shared block sits where the old global value did.
{ const w = prefGet("Wrap"); if (w !== undefined) LEGACY_WRAP = w === "off" ? 0 : w; }
const wrapKey = (songKey) => `lyre-wrap-song:${songKey}`;
function readSavedWrap(songKey) {
  try { return parseWrapSetting(localStorage.getItem(wrapKey(songKey))); } catch (e) { return null; }
}
// Shows `n` bars per line (0 = off) in the Wrap control, without re-rendering.
function setWrapUI(n) {
  const sel = document.getElementById("wrapSel"), custom = document.getElementById("wrapCustom");
  if (n === 4 || n === 8 || n === 0) { sel.value = String(n); custom.classList.add("hidden"); }
  else { sel.value = "custom"; custom.value = n; custom.classList.remove("hidden"); }
}
// On a song load: this device's saved Wrap for the song, else the song's Wrap:
// header, else the old global value, else off (resolveWrap in songs.js).
function applyWrapForSong(song, songKey) {
  setWrapUI(resolveWrap(readSavedWrap(songKey), song.wrap, LEGACY_WRAP));
}

// Wider measures for songs with more beats per bar, and smaller chord text
// specifically in bars crowded with multiple chords — a 1-chord bar stays
// big and bold, a 3-4-chord bar shrinks just enough that the symbols don't
// run into each other.
function fontSizeFor(chordsInBar) {
  if (chordsInBar >= 4) return "1rem";
  if (chordsInBar === 3) return "1.2rem";
  return "1.5rem";
}

// A single chord-event span, styled by fontSize; positioning (`left`) is
// the caller's job. Clicking either kind marks it as the next Play's
// start point (and seeks there immediately if already playing, see
// selectSeekPoint) — a chord also previews on the instrument, same as
// always; a rest (N.C.) has nothing to preview but is still a valid place
// to start from.
function buildChordEventEl(ev, fontSize) {
  const el = document.createElement("span");
  if (fontSize) el.style.fontSize = fontSize;
  el.style.cursor = "pointer";
  if (ev.rest) {
    el.className = "chord-event chord-event-rest";
    el.textContent = "N.C.";
    el.title = "Click to start playback here";
    el.addEventListener("click", () => selectSeekPoint(el));
  } else {
    const built = buildChord(ev.chord);
    el.className = "chord-event";
    el.title = "Click to show on the instrument, or to start playback here";
    el.textContent = `${ev.root}${built.symbol}`;
    // Roman numeral relative to the song's main (first) scale, if it has one.
    if (mainScaleRoot) {
      const num = document.createElement("span");
      num.className = "chord-numeral";
      num.textContent = romanNumeral(mainScaleRoot, ev.root, ev.chord.quality);
      el.appendChild(num);
    }
    el.lyreChord = { root: ev.root, chord: ev.chord }; // Smooth voicing walks the chord elements in song order
    el.addEventListener("click", () => {
      currentChord = { root: ev.root, chord: ev.chord, el };
      showChordOnInstrument(ev.root, ev.chord, el);
      selectSeekPoint(el);
    });
  }
  return el;
}

// One bar's box. A chord can land off the integer-beat grid now (see
// songs.js's "@<beat>.<16th>"), positioned by the same beat-fraction %
// formula the lyric pins use — so beats/markers and chords are built in
// two separate passes instead of one slot-per-integer-beat loop: first,
// every INTEGER beat with no chord landing exactly on it (sixteenth 1,
// "on the beat") gets a small muted number marker (paired with which box
// it's in, that's exactly a lyric pin's "@<measure>.<beat>", so the box
// doubles as a literal answer key for where to pin a word); then every
// chord event gets its own element, wherever its beat/16th actually is.
function buildMeasureEl(measure, meterOrBeats, measureWidth) {
  // ADR 0030: the bar's own meter: beats, units (16ths) per beat, group starts.
  const mt = asMeter(meterOrBeats), beatsPerMeasure = mt.beats, upb = mt.upb;
  const groupBeats = new Set(mt.groups ? groupStarts(mt) : []);
  const measureEl = document.createElement("div");
  measureEl.className = "measure";
  measureEl.style.width = `${measureWidth}px`;
  const fontSize = fontSizeFor(measure.filter(ev => !ev.hold).length);

  // A "hold" event (from a bare "-" bar — see songs.js) plays real audio
  // but renders as nothing but the ordinary beat-number markers, so it's
  // excluded here too — its beat doesn't count as "occupied".
  const onBeat = new Set(measure.filter(ev => !ev.hold && (ev.sixteenth || 1) === 1).map(ev => ev.beat));
  for (let b = 1; b <= beatsPerMeasure; b++) {
    if (onBeat.has(b)) continue;
    const pct = ((b - 1) / beatsPerMeasure) * 100;
    const marker = document.createElement("span");
    marker.className = "beat-marker" + (groupBeats.has(b) ? " group-start" : "");
    marker.dataset.beat = b; // so playback can find "beat 3 of this box" to pulse it, and selectSeekPoint can too
    marker.textContent = String(b);
    marker.style.left = `calc(${pct}% + 10px)`;
    marker.style.cursor = "pointer";
    marker.title = "Click to start playback here";
    marker.addEventListener("click", () => selectSeekPoint(marker));
    measureEl.appendChild(marker);
  }

  // A tiny tick at every other 16th subdivision ("e"/"&"/"a") with
  // nothing already landing on it — just enough of a ruler to eyeball
  // where a "@<beat>.<16th>" pin would go, without the numeric clutter
  // full labels at that density would be.
  const occupied = new Set(measure.map(ev => `${ev.beat}.${ev.sixteenth || 1}`));
  for (let b = 1; b <= beatsPerMeasure; b++) {
    for (let s = 2; s <= upb; s++) {
      if (occupied.has(`${b}.${s}`)) continue;
      const pct = ((b - 1) + (s - 1) / upb) / beatsPerMeasure * 100;
      const tick = document.createElement("span");
      tick.className = "sixteenth-tick";
      tick.style.left = `calc(${pct}% + 10px)`;
      measureEl.appendChild(tick);
    }
  }

  measure.forEach((ev) => {
    if (ev.hold) return; // renders as nothing but the beat-number markers above
    const beatFrac = ((ev.beat - 1) + ((ev.sixteenth || 1) - 1) / upb) / beatsPerMeasure;
    const el = buildChordEventEl(ev, fontSize);
    el.style.left = `calc(${beatFrac * 100}% + 10px)`;
    measureEl.appendChild(el);
  });

  return measureEl;
}

// One bar's own segment of a "|"-split lyric line (see splitLyricByBar
// below) -> its fragments, each carrying the beat position from its own
// "@<beat>[.<16th>]" pin — bar-relative, no measure number needed since
// the segment is already scoped to one bar by which "|"-delimited chunk
// it came from. Same fallback as the unsplit case: no pin at all just
// flows from beat 1 of this bar.
const LYRIC_BAR_PIN_RE = /(\S+)@(\d+)(?:\.(\d+))?/g;
function splitPinnedBarSegment(text) {
  LYRIC_BAR_PIN_RE.lastIndex = 0;
  if (!LYRIC_BAR_PIN_RE.test(text)) {
    const words = text.trim().split(/\s+/).filter(Boolean);
    return words.length ? [{ text: words.join(" "), beatNum: 1, sixteenth: 1, isPickup: false }] : [];
  }

  const pins = [];
  LYRIC_BAR_PIN_RE.lastIndex = 0;
  let m;
  while ((m = LYRIC_BAR_PIN_RE.exec(text))) {
    pins.push({
      start: m.index, word: m[1],
      beatNum: Number(m[2]), sixteenth: m[3] !== undefined ? Number(m[3]) : 1,
      afterMarker: m.index + m[0].length,
    });
  }

  const fragments = [];
  const leadText = text.slice(0, pins[0].start).trim();
  if (leadText) fragments.push({ text: leadText, beatNum: 1, sixteenth: 1, isPickup: false });
  pins.forEach((pin, i) => {
    const segEnd = i + 1 < pins.length ? pins[i + 1].start : text.length;
    const segText = (pin.word + text.slice(pin.afterMarker, segEnd)).trim();
    fragments.push({ text: segText, beatNum: pin.beatNum, sixteenth: pin.sixteenth, isPickup: false });
  });
  return fragments;
}

// Splits one lyric line's text into per-bar word groups — `placements[i]`
// is the list of text fragments that belong under bar i+1, each already
// carrying the beat position it should sit at within THAT bar. This is
// what lets a bar's chords and its lyrics wrap together as one unit on
// narrow screens, instead of all the chords wrapping as one block and all
// the lyrics as a separate one.
//
// A line containing "|" is split on it first (splitLyricSegments, songs.js).
// ADR 0023: the words before the first "|" are the pickup phrase (none when
// the line starts with "|"); the segments after it are bars 1, 2, 3, ...,
// each one bar's own words, positioned by its own "@<beat>[.<16th>]" pins
// (see splitPinnedBarSegment above). Segments past the row's bar count are
// ignored (songs.js warns). A bar with no segment of its own just gets no
// lyrics. The pickup is not drawn in this row's bars: renderLeadsheet hangs
// it at the end of the bar played just before (or in the section's gutter).
//
// A line with no "|" has no positional info (a pin there is a parse
// error, ADR 0018), so its words are split evenly by count across the
// row's bars — the same "evenly spaced by count" fallback the chord parser
// itself uses for an unpinned bar.
// Returns { bars: [fragments per bar], pickup: "text" } (pickup "" when none).
function splitLyricByBar(text, numBars) {
  if (text.includes("|")) {
    const shape = lyricLineShape(text);
    return {
      bars: Array.from({ length: numBars }, (_, i) => splitPinnedBarSegment(shape.bars[i] || "")),
      pickup: shape.pickup.replace(/@\d+(?:\.\d+)*/g, "").trim(),
      // ADR 0022: bars from here on have no segment (the line is short).
      missingFrom: shape.bars.length < numBars ? shape.bars.length : numBars,
    };
  }

  const placements = Array.from({ length: numBars }, () => []);
  const words = text.trim().split(/\s+/).filter(Boolean);
  words.forEach((word, i) => {
    placements[Math.min(numBars - 1, Math.floor((i * numBars) / words.length))].push(word);
  });
  // Merge each bar's words back into one fragment, all landing on beat 1.
  return { bars: placements.map(ws => ws.length
    ? [{ text: ws.join(" "), beatNum: 1, sixteenth: 1, isPickup: false }]
    : []), pickup: "", missingFrom: numBars };
}

// One bar's caption for one lyric line — positioned with the exact same
// beat-fraction formula buildMeasureEl uses for its own chord symbols
// (same box width, same "+10px" pad), so a caption lands pixel-for-pixel
// under its beat without needing to measure anything. An empty
// `fragments` still renders a blank spacer, so a bar with nothing for
// THIS verse keeps the same line height as its neighbors — otherwise
// bars would drift vertically out of sync with each other, verse by verse.
function buildBarCaptionEl(fragments, meterOrBeats) {
  const { beats: beatsPerMeasure, upb } = asMeter(meterOrBeats);
  const el = document.createElement("div");
  el.className = "bar-caption";
  if (fragments.length === 0) return el;
  el.classList.add("bar-caption-pinned");
  fragments.forEach((f) => {
    const span = document.createElement("span");
    // A pin past the bar is clamped to the bar's last 16th (songs.js warns).
    let beatNum = f.beatNum, sixteenth = Math.min(f.sixteenth, upb);
    if (beatNum > beatsPerMeasure) { beatNum = beatsPerMeasure; sixteenth = upb; }
    const pct = ((beatNum - 1) + (sixteenth - 1) / upb) / beatsPerMeasure * 100;
    span.textContent = f.text;
    span.className = "lyric-pin";
    span.style.left = `calc(${pct}% + 10px)`;
    // Read by fitAllLyrics (ADR 0018).
    span.dataset.left = span.style.left;
    span.dataset.pct = pct;
    if (beatNum === beatsPerMeasure) span.dataset.lastBeat = "1";
    el.appendChild(span);
  });
  return el;
}

// ADR 0023: a lyric line's pickup phrase, sung in the bar played just before
// the line's first bar. Drawn as the last word of that bar's caption: x past
// the bar's end with the last-beat flag, so the ADR 0018 fit rule
// right-aligns it at the barline and shrinks the bar's other words if needed.
function addHungPickup(cap, text) {
  cap.classList.add("bar-caption-pinned");
  const span = document.createElement("span");
  span.textContent = text;
  span.className = "lyric-pin lyric-pickup";
  span.style.left = "calc(100% + 10px)";
  span.dataset.left = span.style.left;
  span.dataset.pct = 100;
  span.dataset.lastBeat = "1";
  cap.appendChild(span);
}

// ADR 0023: a pickup with no earlier bar (the section's first lyric line)
// goes in the gutter, an empty space left of the row's first bar.
function addGutterPickup(cap, text) {
  const span = document.createElement("span");
  span.textContent = text;
  span.className = "lyric-gutter-pickup";
  cap.appendChild(span);
}

// ADR 0023: sizes each gutter section's left gutter to its widest gutter
// pickup (shrunk by the 0.6 fit rule when that is more than a third of the
// page), the same on every row of the section, with room for the V1/V2 label
// beside it. Sections with no gutter pickup are untouched.
function fitGutters() {
  const container = document.getElementById("leadsheet");
  const base = parseFloat(container.style.paddingLeft) || 0;
  container.querySelectorAll(".leadsheet-section[data-gutter]").forEach(sec => {
    const rows = sec.querySelector(".leadsheet-rows");
    const spans = [...sec.querySelectorAll(".lyric-gutter-pickup")].filter(sp => sp.offsetParent !== null);
    rows.style.marginLeft = "";
    spans.forEach(sp => { sp.style.fontSize = ""; });
    if (!spans.length) return;
    const widths = spans.map(sp => sp.offsetWidth);
    const G = Math.min(Math.max(...widths), Math.floor(container.clientWidth / 3));
    spans.forEach((sp, i) => {
      const scale = Math.max(LYRIC_MIN_SCALE, Math.min(1, G * LYRIC_FIT_SLACK / widths[i]));
      if (scale < 1) sp.style.fontSize = `${scale}em`;
    });
    sec.style.setProperty("--gutter-w", `${G}px`);
    const hasLabel = sec.classList.contains("lyrics-all-variants") && !!sec.querySelector("[data-lyric-variant-first]");
    rows.style.marginLeft = `${Math.max(0, G + 8 + (sec.classList.contains("has-pass") ? 22 : 0) + (hasLabel ? 30 : 0) - base)}px`;
  });
}

// ADR 0018: lays out every visible pinned caption so words stay on their
// beats and nothing overprints — shrinks crowded text (floor 60%) and
// right-aligns a last-beat word that would cross the barline. Measures at
// full size first, then applies, so it can run again after any layout or
// size change (render, resize, lyric size, a variant becoming visible).
function fitAllLyrics() {
  fitGutters();
  const caps = [...document.querySelectorAll("#leadsheet .bar-caption-pinned")].filter(c => c.offsetParent !== null);
  const jobs = caps.map(cap => {
    const spans = [...cap.querySelectorAll(".lyric-pin")];
    spans.forEach(sp => { sp.style.fontSize = ""; sp.style.left = sp.dataset.left; sp.style.right = ""; sp.classList.remove("lyric-crowded"); sp.removeAttribute("title"); });
    return { cap, spans };
  });
  const measured = jobs.map(({ cap, spans }) => ({
    W: cap.clientWidth,
    items: spans.map(sp => ({ sp, w: sp.offsetWidth, x: Number(sp.dataset.pct) / 100 * cap.clientWidth + 10, lastBeat: sp.dataset.lastBeat === "1" })),
  }));
  measured.forEach(({ W, items }) => {
    const order = items.slice().sort((a, b) => a.x - b.x);
    const res = fitLyricFragments(order, W);
    order.forEach((it, i) => {
      const r = res[i];
      it.sp.style.fontSize = r.scale < 1 ? `${r.scale}em` : "";
      if (r.right) { it.sp.style.left = "auto"; it.sp.style.right = `${LYRIC_PAD}px`; }
      if (r.crowded) { it.sp.classList.add("lyric-crowded"); it.sp.title = "Too crowded: shorten it or move the pin"; }
    });
  });
}

// One bar: its chord box, then — if lyrics are on — one caption line per
// lyric line sharing this row, each showing just the words that belong to
// THIS bar. Flex-column with default stretch sizing means the captions
// automatically take on the box's own width, no explicit sizing needed.
function buildBarUnitEl(measure, meterOrBeats, measureWidth, barPlacements) {
  const beatsPerMeasure = asMeter(meterOrBeats);
  const unit = document.createElement("div");
  unit.className = "bar-unit";
  unit.appendChild(buildMeasureEl(measure, beatsPerMeasure, measureWidth));
  // Tracks the last TAGGED variant seen in this bar's own stack, skipping
  // over untagged lines entirely (they neither start nor break a
  // divider) — used to decide exactly where a divider belongs, compared
  // by actual value rather than "was some earlier sibling also tagged"
  // (a plain CSS sibling selector can't tell two lines sharing the same
  // tag apart from an actual variant change).
  let prevTaggedVariant = null;
  barPlacements.forEach(({ variant, fragments, isFirstOccurrence, passLabel, missing }) => {
    const captionEl = buildBarCaptionEl(fragments, beatsPerMeasure);
    // ADR 0022: a bar with no words on a line that is short of segments.
    if (missing) captionEl.classList.add("lyric-missing");
    if (passLabel) {
      // ADR 0021: "1.", "2." ... in the gutter left of the first bar.
      const num = document.createElement("span");
      num.className = "pass-num";
      num.textContent = passLabel;
      captionEl.appendChild(num);
    }
    // Tagged (see LYRIC_VARIANT_RE in songs.js) -> only visible while
    // that occurrence is the one selected (applyLyricVariant toggles
    // .hidden on these); untagged lines get no attribute at all, so
    // they're simply never touched there and stay visible as always.
    if (variant) {
      captionEl.dataset.lyricVariant = variant;
      // The "V1"/"V2" label (see .lyrics-all-variants in style.css) —
      // only the very first row/bar in the section where this variant
      // shows up at all, not repeated on every row it continues into.
      if (isFirstOccurrence) captionEl.dataset.lyricVariantFirst = "";
      // A divider only between two DIFFERENT tagged variants in this
      // same bar — never above the first tagged line here (nothing to
      // divide from yet), and never between two lines sharing one tag.
      if (prevTaggedVariant !== null && prevTaggedVariant !== variant) {
        captionEl.classList.add("lyric-variant-divider");
      }
      prevTaggedVariant = variant;
    }
    unit.appendChild(captionEl);
  });
  return unit;
}

// Populated fresh by every renderLeadsheet call: one entry per row, in the
// exact section->row order the song data uses, each entry being a list of
// drawn copies (one in the normal view, one per Structure: occurrence in
// the Expanded view), each copy being that row's .chord-event DOM elements
// in event order. A repeated row (see "[<N>x]" in songs.js) still only
// gets ONE set of boxes per copy — playProgression needs this to know, for
// each pass, which set of elements to flash "playing" on.
let leadsheetRowChordEls = [];
// Same idea, but the row's .measure boxes themselves (one per bar) — lets
// playback look up "the beat-3 marker of bar 2" via that box's
// data-beat attribute, to pulse it in time with the beat grid.
let leadsheetRowBarEls = [];

// Sections (e.g. Verse/Chorus) each get a label on the left and their own
// stack of rows; a row never merges with the next one even if it would fit
// on the same line — that's the point of an explicit line break. Each bar
// in a row is its own flex item (chords + that bar's lyric captions,
// stacked), so on a narrow screen a bar's chords and its lyrics wrap onto
// the next line together, rather than every bar's chords wrapping as one
// block and every bar's lyrics wrapping as a separate block below.
// Root of the song's first saved scale (its Roman-numeral reference), set per
// render — null when the song has no Scales: line. Read by buildChordEventEl.
let mainScaleRoot = null;

function renderLeadsheet(song) {
  mainScaleRoot = song.scales && song.scales.length ? song.scales[0].root : null;
  const container = document.getElementById("leadsheet");
  container.innerHTML = "";
  leadsheetRowChordEls = [];
  leadsheetRowBarEls = [];
  // The px/beat slider IS the live value in effect (not a multiplier on
  // top of something else) — it's initialized from the song's own
  // "BeatWidth:" header default on load (see render()), but reads
  // straight off the slider here so the number you see is exactly the
  // one to paste back into the header once you've found a width you like.
  const beatWidth = Number(document.getElementById("beatWidth").value);
  const showLyrics = document.getElementById("showLyrics").checked;
  const wrapBars = getWrapBars();
  // Room for a pickup (anacrusis) — a word or chord that lands before beat
  // 1 of a row's first bar (see addGutterPickup / addHungPickup below) hangs
  // off to the LEFT of that bar, so without a reserved gutter here it just
  // gets clipped by the page edge. A quarter of a normal bar's width is
  // enough for the short lead-in words/chords this is actually for.
  // Both are capped to the container's width so a high BeatWidth shrinks
  // the bars on a narrow phone instead of overflowing the page sideways
  // (fitLeadsheetGutter / fitMeasureWidth in songs.js).
  const containerWidth = container.clientWidth;
  // ADR 0030: beatWidth is px per QUARTER note, so a bar is barUnits/4 quarters wide (a 7/8 bar is 3.5).
  const songQuarters = barUnits(song.meter || song.beatsPerMeasure) / 4;
  const gutter = fitLeadsheetGutter(Math.round((beatWidth * songQuarters) / 4), containerWidth);
  container.style.paddingLeft = gutter + "px";
  // Pinned lyrics are nowrap and can run past their bar's right edge (into
  // the next bar, normally) — on a row's last bar that spill used to widen
  // the page. When bars are being squeezed, keep a little room on the right.
  const squeezed = gutter + Math.max(160, songQuarters * beatWidth) > containerWidth;
  const rightGutter = squeezed ? Math.min(40, Math.floor(containerWidth / 8)) : 0;
  container.style.paddingRight = rightGutter + "px";
  const availableBarWidth = containerWidth - gutter - rightGutter;
  // Expanded view (the "Expanded" toggle): one block per Structure: entry,
  // in played order, each repeat drawn again with only ITS lyric lines.
  // Without a Structure: header there's nothing to expand, so it's the
  // normal view either way.
  const expanded = expandStructureOn
    && !!song.structure && song.structure.length > 0;
  // Written-order row index of each section's first row — playback and
  // seek (buildPlaybackRowSequence) index the per-row element arrays in
  // that order, however many times a row ends up drawn on screen.
  const rowStart = new Map();
  let totalRows = 0;
  song.sections.forEach((section) => { rowStart.set(section, totalRows); totalRows += section.rows.length; });
  leadsheetRowChordEls = Array.from({ length: totalRows }, () => []);
  leadsheetRowBarEls = Array.from({ length: totalRows }, () => []);

  // Draws one section block. `occ` is null in the normal view; in the
  // expanded view it's { label, index } — the occurrence's nav label,
  // which picks the tagged lyric lines to keep (untagged ones always stay).
  const occurrences = expanded ? structureOccurrences(song) : [];
  const abbrOfName = (name) => (song.sections.find(s => s.name === name) || {}).abbr || abbreviateSectionName(name);
  const occSeq = occurrences.map(({ name }) => ({ name, abbr: abbrOfName(name) }));
  const drawSection = (section, occ) => {
    // Which of this section's tagged lyric lines belong to THIS occurrence:
    // a tag equal to its label, or one pointing at it by position
    // ("(V3)" = 3rd verse-type pass — see occurrenceIndexForTag in
    // songs.js, same rule as the nav's applyLyricVariant). If no tag in the
    // section matches this occurrence at all, nothing is filtered out.
    let keepLine = () => true;
    if (occ) {
      const tags = new Set(section.rows.flatMap(r => r.lyrics.map(l => l.variant).filter(Boolean)));
      // Same precedence as the nav's applyLyricVariant: an exact label
      // match wins outright; only without one does position decide.
      const mine = tags.has(occ.label)
        ? (t) => t === occ.label
        : (t) => occurrenceIndexForTag(t, occSeq) === occ.index;
      if ([...tags].some(mine)) keepLine = (l) => !l.variant || mine(l.variant);
    }
    const sectionEl = document.createElement("div");
    sectionEl.className = "leadsheet-section";
    container.appendChild(sectionEl);

    if (section.name) {
      // Structure nav's scroll target — in the normal view a section
      // renders once however many times Structure: repeats it, so every
      // chip for that name scrolls to this one element (see
      // renderStructureNav); in the expanded view each occurrence has its
      // own block, found by data-occurrence.
      sectionEl.dataset.sectionName = section.name;
      const label = document.createElement("div");
      label.className = "section-label";
      label.textContent = section.name;
      // ADR 0039: the Structure: note(s) of this entry, to the right of the title.
      const noteText = occ ? ((occurrences[occ.index] || {}).note || "")
        : (song.structure || []).filter(e => e.name === section.name && e.note).map(e => e.note).join(" / ");
      if (noteText) {
        const note = document.createElement("span");
        note.className = "section-note";
        note.textContent = noteText;
        sectionEl.dataset.hasNote = "1";
        label.appendChild(note);
      }
      if (occ) {
        sectionEl.dataset.occurrence = occ.index;
        const badge = document.createElement("span");
        badge.className = "section-badge";
        badge.textContent = occ.label;
        label.appendChild(badge);
      }
      if (typeof pickSectionView === "function") label.appendChild(makeViewPill(section.name, section.view));
      sectionEl.appendChild(label);
    }
    const rowsEl = document.createElement("div");
    rowsEl.className = "leadsheet-rows";
    sectionEl.appendChild(rowsEl);

    // Which tagged variants have already gotten their "V1"/"V2" label
    // somewhere earlier in THIS section — reset per section, not per row,
    // so a variant that continues across several rows only gets it once,
    // at the very first row it appears in (see isFirstOccurrence below).
    const shownVariants = new Set();

    const drawnRows = [];
    section.rows.forEach((row, rowIdxInSection) => {
      const rowEl = document.createElement("div");
      rowEl.className = "leadsheet-row";
      rowsEl.appendChild(rowEl);

      const numBars = row.measures.length;
      // perLineByBar[verseIdx] = { variant, byBar: [that verse's fragments for each bar] }.
      // ADR 0021: on a repeated row cut from a longer chord line, each lyric
      // line is one pass; with several of a tag they are numbered 1., 2., 3.
      const shown = showLyrics ? row.lyrics.filter(keepLine) : [];
      const passCount = (v) => shown.filter(l => l.variant === v && l.pass !== undefined).length;
      const perLineByBar = shown.map(l => {
        const sp = splitLyricByBar(l.text, numBars);
        const numbered = row.repeatCount > 1 && l.pass !== undefined && passCount(l.variant) > 1;
        return { variant: l.variant, byBar: sp.bars, pickup: sp.pickup, missingFrom: sp.missingFrom, pass: l.pass, passLabel: numbered ? `${l.pass + 1}.` : "" };
      });
      if (perLineByBar.some(l => l.passLabel)) sectionEl.classList.add("has-pass");

      row.measures.forEach((measure, barIdx) => {
        const barPlacements = perLineByBar.map(l => {
          const isFirstOccurrence = !!l.variant && !shownVariants.has(l.variant);
          if (isFirstOccurrence) shownVariants.add(l.variant);
          return { variant: l.variant, fragments: l.byBar[barIdx], isFirstOccurrence, passLabel: barIdx === 0 ? l.passLabel : "", missing: barIdx >= l.missingFrom };
        });
        const barMeter = asMeter(measure.beatsPerMeasure ? measure : (song.meter || song.beatsPerMeasure));
        // A bar with a "(N)" beat-count override is stretched/shrunk
        // proportionally to its own length, not the song's usual one —
        // a 3-beat bar in a mostly-4/4 tune renders at 3/4 the width of a
        // normal bar, a 6-beat bar at 6/4, a 7/8 bar at 3.5/4 (quarter-note time).
        const measureWidth = fitMeasureWidth(Math.max(160, (barUnits(barMeter) / 4) * beatWidth), availableBarWidth);
        // Wrap setting: a zero-height full-width flex item forces the next
        // bar onto a new line. The bars stay in the same row element, so
        // playback order, loop sync and the lit-chord glow are untouched.
        if (wrapBars > 0 && barIdx > 0 && barIdx % wrapBars === 0) {
          const brk = document.createElement("div");
          brk.className = "wrap-break";
          rowEl.appendChild(brk);
        }
        rowEl.appendChild(buildBarUnitEl(measure, barMeter, measureWidth, barPlacements));
      });

      if (row.repeatCount > 1) {
        const repeatLabel = document.createElement("div");
        repeatLabel.className = "repeat-label";
        repeatLabel.textContent = `×${row.repeatCount}`;
        rowEl.appendChild(repeatLabel);
      }

      // Every drawn copy of a row is recorded, in drawing order — one
      // copy in the normal view, one per Structure: occurrence in the
      // expanded view (buildPlaybackRowSequence picks the right one).
      const globalIdx = rowStart.get(section) + rowIdxInSection;
      leadsheetRowChordEls[globalIdx].push([...rowEl.querySelectorAll(".chord-event")]);
      leadsheetRowBarEls[globalIdx].push([...rowEl.querySelectorAll(".measure")]);
      drawnRows.push({ rowEl, lines: perLineByBar });
    });

    // ADR 0023: hang each line's pickup at the end of the previous row's last
    // bar (the line of the same verse tag), or in the gutter when there is none.
    drawnRows.forEach((dr, r) => {
      dr.lines.forEach((line, k) => {
        if (!line.pickup) return;
        const caps = (rowEl) => { const units = rowEl.querySelectorAll(".bar-unit"); return [...units[units.length - 1].querySelectorAll(".bar-caption")]; };
        let target = null;
        const sameTag = (x) => x.variant === line.variant;
        if (line.pass > 0) {
          // A later pass hangs its pickup at the end of the previous pass's last bar.
          const j = dr.lines.findIndex(x => sameTag(x) && x.pass === line.pass - 1);
          if (j >= 0) target = caps(dr.rowEl)[j];
        } else if (r > 0) {
          const prev = drawnRows[r - 1];
          for (let j = prev.lines.length - 1; j >= 0; j--) if (sameTag(prev.lines[j])) { target = caps(prev.rowEl)[j]; break; }
        }
        if (target) addHungPickup(target, line.pickup);
        else {
          sectionEl.dataset.gutter = "1";
          addGutterPickup(dr.rowEl.querySelector(".bar-unit").querySelectorAll(".bar-caption")[k], line.pickup);
        }
      });
    });
  };

  if (expanded) {
    occurrences.forEach(({ name, label }, index) => {
      const section = song.sections.find(s => s.name === name);
      if (section) drawSection(section, { label, index });
    });
  } else {
    song.sections.forEach((section) => drawSection(section, null));
  }

  // This just rebuilt every element from scratch, so any previous
  // seek-point marker is gone even though the beat position it pointed to
  // is still perfectly valid — find whatever's at that position now and
  // re-mark it, rather than silently losing the highlight on every
  // unrelated re-render (px/beat, lyrics toggle, transpose, ...).
  if (seekStartUnit !== null) {
    const el = elForAbsUnit(song, seekStartUnit);
    if (el) el.classList.add("seek-marker");
  }

  renderStructureNav(song);
  fitAllLyrics();
}

// abbreviateSectionName now lives in songs.js — parseSongText needs it too,
// to resolve a Structure: entry like "B2" back to which written section
// it means (see resolveStructureEntry there).

// One chip per Structure: entry (or, for a song with no Structure header,
// one per section in written order — most songs today, since it's
// optional) — click one to jump straight to that section, since the
// leadsheet itself only ever renders a section once regardless of how
// many times Structure repeats it (see buildPlaybackRowSequence above).
// A name only gets a number suffix (V1/V2/...) when it actually repeats,
// so a typical unrepeated structure just reads as plain letters.
//
// Which occurrence is "selected" for each repeated section name — click
// a chip to select it. NOT scroll-driven: an earlier version highlighted
// whichever chip's section was scrolled near the top of the viewport,
// but scroll position can't tell V1 from V2 apart (there's only one
// physical Verse section on screen, however many times Structure repeats
// it) — and separately, a short last section can sit low enough on the
// page that the viewport can never scroll it up to the trigger line at
// all, so it silently never highlights. A plain click has neither
// problem, and it's also what applyLyricVariant (below) needs anyway to
// know which occurrence's lyric lines to show.
//
// Persists across a same-song re-render (px/beat, transpose, lyrics
// toggle, ...) — only cleared on an actual song switch (see render()) —
// so picking V2 doesn't silently reset back to V1 the next time you drag
// a slider. Only ONE occurrence total is ever selected at a time, across
// every section name, not one-per-name — picking a chip in a different
// section clears whatever was selected before (see the click handler in
// renderStructureNav below); deliberately simpler than letting several
// sections stay "focused" at once. null means "nothing selected" —
// nothing is pre-selected on load (see updateSectionSelection).
let selectedOccurrence = null;
// Expanded (section-by-section) view — persisted like the lyric size, since
// it's a viewing preference rather than per-song data. Toggled by the chip
// at the top of the structure nav (see renderStructureNav).
let expandStructureOn = false;
expandStructureOn = prefGet("ExpandStructure") === true; // ADR 0037
// { name, abbr } per structure entry, set by renderStructureNav — what
// applyLyricVariant resolves "(V3)"-style lyric tags against.
let structureSeq = [];

// Applies the current selectedOccurrence for one section name: which
// chip(s) show .active, the small dashed badge on that section's own
// label (only shown at all when the name has more than one occurrence —
// nothing to disambiguate otherwise), and — once lyric variants exist —
// which tagged lyric lines are visible.
function updateSectionSelection(name, chipsForName) {
  // undefined unless selectedOccurrence's own name is THIS name — nothing
  // is pre-selected on load, and selecting a different section clears this
  // one (see applyLyricVariant below for what "nothing selected" means for
  // a tagged section's lyrics). Shown regardless of whether the name
  // repeats — clicking a one-off section's chip (nothing to disambiguate
  // there) should still confirm "this is what you clicked" the same way a
  // repeated one does, not silently do nothing visible.
  const sel = selectedOccurrence && selectedOccurrence.name === name ? selectedOccurrence : undefined;
  const selected = sel ? sel.label : undefined;
  // Identity is the chip's POSITION in the structure, not its label: two
  // chips (or two different sections) can legitimately read the same
  // ("Verse I" and "Verse II" both abbreviate to "VI"), and clicking one
  // must not light up the others.
  chipsForName.forEach(({ chip, index }) => chip.classList.toggle("active", !!sel && index === sel.index));

  // Expanded view already draws every occurrence with only its own lyrics
  // and its own label badge, so there's nothing to filter or badge —
  // just the chip highlight above.
  if (document.querySelector(".leadsheet-section[data-occurrence]")) return;

  const sectionEl = document.querySelector(`.leadsheet-section[data-section-name="${CSS.escape(name)}"]`);
  if (sectionEl) {
    let badge = sectionEl.querySelector(".section-badge");
    if (selected !== undefined) {
      if (!badge) {
        badge = document.createElement("span");
        badge.className = "section-badge";
        sectionEl.querySelector(".section-label")?.appendChild(badge);
      }
      badge.textContent = selected;
      badge.classList.remove("hidden");
    } else if (badge) {
      badge.classList.add("hidden");
    }
  }

  applyLyricVariant(name, sel);
}

// Shows only the lyric line(s) tagged for the selected occurrence (see
// the inline "(V1)"/"(V2)" tag on a ">" line in songs.js) within one
// section — an untagged line has no data-lyric-variant attribute at all,
// so it's never touched here and stays visible the way it always has.
// Before any chip's been clicked (selectedLabel undefined), EVERY tagged
// variant shows too, stacked exactly like they did before this feature
// existed — nothing gets filtered down until you actually pick one.
function applyLyricVariant(name, sel) {
  const sectionEl = document.querySelector(`.leadsheet-section[data-section-name="${CSS.escape(name)}"]`);
  if (!sectionEl) return;
  const captions = [...sectionEl.querySelectorAll(".bar-caption[data-lyric-variant]")];
  // Which tag means "the selected occurrence" in THIS section: its chip
  // label if any line is tagged with it (the original rule); otherwise the
  // tag that points at this occurrence by position (occurrenceIndexForTag
  // in songs.js — "(V3)" = 3rd verse-type pass, even when the chips read
  // "VI"/"VII" and so can't match a "V3" tag by label); and if neither
  // matches anything, show everything rather than hide it all.
  let wanted = null;
  if (sel) {
    const tags = [...new Set(captions.map(el => el.dataset.lyricVariant))];
    wanted = tags.includes(sel.label)
      ? sel.label
      : tags.find(t => occurrenceIndexForTag(t, structureSeq) === sel.index) || null;
  }
  captions.forEach((el) => {
    el.classList.toggle("hidden", wanted !== null && el.dataset.lyricVariant !== wanted);
  });
  // Drives the divider + "(V1)" label between stacked variants (see
  // .lyrics-all-variants in style.css) — only worth showing while
  // multiple variants are actually stacked together; once filtered down
  // to one, there's nothing left to divide or label.
  sectionEl.classList.toggle("lyrics-all-variants", wanted === null);
  fitAllLyrics();
}

function renderStructureNav(song) {
  const nav = document.getElementById("structureNav");
  nav.innerHTML = "";
  // One { name, label } per chip, labels already resolved (see
  // structureOccurrences in songs.js).
  const sequence = structureOccurrences(song);
  if (sequence.length === 0) return;

  // Repeated names (e.g. Head appearing as H1 and H2) map to every one of
  // that name's chips — clicking either one selects that same label for
  // both (see updateSectionSelection), since a repeat that reuses an
  // already-numbered abbreviation (see the digit check in
  // structureOccurrences) means both chips show the SAME label on purpose.
  // A section's own "(XYZ)" line wins over the auto-abbreviation.
  const abbrByName = new Map(song.sections.filter(s => s.name).map(s => [s.name, s.abbr]));
  const abbrFor = (name) => abbrByName.get(name) || abbreviateSectionName(name);
  structureSeq = sequence.map(({ name }) => ({ name, abbr: abbrFor(name) }));
  // Written/Expanded switch — only meaningful when the song has a Structure:
  // header (see renderLeadsheet), so only shown then.
  if (song.structure && song.structure.length > 0) {
    const mode = document.createElement("button");
    mode.type = "button";
    mode.id = "expandStructureBtn";
    mode.className = "structure-chip structure-mode-chip" + (expandStructureOn ? " active" : "");
    mode.textContent = "Exp";
    mode.title = "Expanded: lay the chart out section by section in the order Structure: plays them";
    mode.setAttribute("aria-pressed", String(expandStructureOn));
    mode.addEventListener("click", () => {
      expandStructureOn = !expandStructureOn;
      prefSet("ExpandStructure", expandStructureOn);
      renderLeadsheet(applyTranspose(SONGS[document.getElementById("song").value]));
    });
    nav.appendChild(mode);
  }
  const chipsByName = new Map();
  sequence.forEach(({ name, label, note }, index) => {
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = "structure-chip";
    chip.textContent = label;
    chip.title = note ? `${name}: ${note}` : name;
    chip.addEventListener("click", () => {
      // Clicking the already-selected chip again clears the selection —
      // back to every tagged variant shown stacked, same as before you'd
      // clicked anything. Without this there was no way back to "show
      // everything" once you'd picked one.
      const alreadySelected = selectedOccurrence && selectedOccurrence.index === index;
      // Only one occurrence is ever selected at once, across every section
      // — picking a chip elsewhere clears whichever OTHER name was
      // selected, so its own chip/badge/lyrics need refreshing too, not
      // just this name's.
      const previousName = selectedOccurrence ? selectedOccurrence.name : null;
      selectedOccurrence = alreadySelected ? null : { name, label, index };
      updateSectionSelection(name, chipsByName.get(name));
      if (previousName && previousName !== name) updateSectionSelection(previousName, chipsByName.get(previousName));
      // Centered instead of pinned to the top — makes it easy to see what
      // comes right before and after the section you just jumped to.
      // Expanded view: this chip's own block, not just the first one by name.
      (document.querySelector(`.leadsheet-section[data-occurrence="${index}"]`)
        || document.querySelector(`.leadsheet-section[data-section-name="${CSS.escape(name)}"]`))
        ?.scrollIntoView({ behavior: "smooth", block: "center" });
    });
    nav.appendChild(chip);
    if (!chipsByName.has(name)) chipsByName.set(name, []);
    chipsByName.get(name).push({ chip, label, index });
  });

  // Re-applies whatever was already picked (persisted across a same-song
  // re-render) to this fresh DOM — a name never clicked stays unselected,
  // same as on first load.
  chipsByName.forEach((chips, name) => updateSectionSelection(name, chips));
}

// Draws a (possibly transposed) song's notation blocks — shared by render()
// and the transpose-key change handler so both stay in step.
function renderNotationBlocksFor(shownSong) {
  renderNotationBlocks(
    document.getElementById("notationBlocksRow"), shownSong.notationBlocks, shownSong.meter || shownSong.beatsPerMeasure,
    () => Number(document.getElementById("bpm").value) || 100,
    getWrapBars(), shownSong.bpm,
  );
  addNotationViewPills(document.getElementById("notationBlocksRow"), shownSong.notationBlocks || []);
}

// ---- Rehearsal | Live pills on each section and notation block, and the notation zoom ----
// A pill saves the section's `-[Tag]` line into the song file through the page's
// pickSectionView(name, view) (Progressions only: a page without it shows no pills) (view = "rehearsal", "live" or null to clear). It shows only for a
// section the current mode draws, so a rehearsal-only section is untagged from Rehearsal mode.
function makeViewPill(name, current) {
  const pill = document.createElement("span");
  pill.className = "sec-view-pill";
  pill.setAttribute("role", "group");
  pill.setAttribute("aria-label", `Show "${name}" in`);
  [["rehearsal", "Rehearsal"], ["live", "Live"]].forEach(([v, label]) => {
    const b = document.createElement("button");
    b.type = "button";
    b.dataset.v = v;
    b.textContent = label;
    b.setAttribute("aria-pressed", String(current === v));
    b.title = current === v ? `Shown only in ${label}: click to show in both` : `Show "${name}" only in ${label}`;
    b.addEventListener("click", (ev) => { ev.stopPropagation(); pickSectionView(name, current === v ? null : v); });
    pill.appendChild(b);
  });
  return pill;
}

// The notation blocks are drawn in song order, so the pills line up with shownSong.notationBlocks.
function addNotationViewPills(row, blocks) {
  if (typeof pickSectionView !== "function") return;
  [...row.children].forEach((el, i) => {
    const block = blocks[i], header = el.querySelector(".notation-block-header");
    if (block && block.name && header) header.appendChild(makeViewPill(block.name, block.view));
  });
}

const NOTATION_ZOOM_KEY = "lyre-notation-zoom";
function initNotationZoom() {
  // The size is set on Progressions (the slider lives there); other pages just follow it.
  const input = document.getElementById("notationZoom");
  let pct = 80;
  { const v = prefGet("NotationZoom"); if (v >= 40 && v <= 160) pct = v; } // ADR 0037
  const apply = (v) => {
    document.documentElement.style.setProperty("--notation-zoom", String(v / 100));
    const label = document.getElementById("notationZoomLabel");
    if (label) label.textContent = String(v);
  };
  apply(pct);
  if (!input) return;
  input.value = String(pct);
  input.addEventListener("input", () => {
    apply(Number(input.value));
    prefSet("NotationZoom", Number(input.value));
  });
}
initNotationZoom();
