const { test } = require("node:test");
const assert = require("node:assert/strict");
const { loadLyre, plain } = require("./helpers/load-lyre.js");

const { chordLightSteps, scaleLightSteps, marksToLight, pushHistory, arcPitchClasses, viewModeFlags, legacyViewMode, VIEW_MODES, overlayState, shortestSemitoneShift, chordSubstitutions, chordPickerPress, chordPickerActive, chordPickerEnabled, buildChord, buildScale, SCALES, buildIntervalSet, INTERVAL_ORDER, INTERVAL_DEFS } = loadLyre();

test("chord extension naming: altered top extension falls back to the last natural rung", () => {
  // The exact bug fixed 2026-09-23 — a flatted/sharped extension must never
  // lend its own number to the chord symbol.
  assert.equal(buildChord({ quality: "major", size: "9th", seventhKey: "dominant7", alt9: "b" }).symbol, "7♭9");
  assert.equal(buildChord({ quality: "major", size: "9th", seventhKey: "dominant7", alt9: "s" }).symbol, "7♯9");
  // A natural 9 with only the 11 altered names the chord "9", not "11".
  assert.equal(buildChord({ quality: "major", size: "11th", seventhKey: "dominant7", alt9: "nat", alt11: "s" }).symbol, "9♯11");
  // Reaching all the way to a natural 13 still names it "13" even though a
  // LOWER extension (the 9) is altered.
  assert.equal(
    buildChord({ quality: "major", size: "13th", seventhKey: "dominant7", alt9: "b", alt11: "omit", alt13: "nat" }).symbol,
    "13♭9"
  );
  // A natural 13 with an altered 11 in between — both real, both shown.
  assert.equal(
    buildChord({ quality: "major", size: "13th", seventhKey: "dominant7", alt9: "nat", alt11: "s", alt13: "nat" }).symbol,
    "13♯11"
  );
});

test("chord extension naming: fully natural extensions use the plain number", () => {
  assert.equal(buildChord({ quality: "major", size: "9th", seventhKey: "dominant7", alt9: "nat" }).symbol, "9");
  assert.equal(
    buildChord({ quality: "major", size: "13th", seventhKey: "dominant7", alt9: "nat", alt11: "omit", alt13: "nat" }).symbol,
    "13"
  );
});

test("triad qualities: correct interval stacks", () => {
  assert.deepEqual(plain(buildChord({ quality: "major", size: "triad" }).tones.map(t => t.interval)), [0, 4, 7]);
  assert.deepEqual(plain(buildChord({ quality: "minor", size: "triad" }).tones.map(t => t.interval)), [0, 3, 7]);
  assert.deepEqual(plain(buildChord({ quality: "diminished", size: "triad" }).tones.map(t => t.interval)), [0, 3, 6]);
  assert.deepEqual(plain(buildChord({ quality: "augmented", size: "triad" }).tones.map(t => t.interval)), [0, 4, 8]);
});

test("seventh chord symbols use the real-book glyphs", () => {
  assert.equal(buildChord({ quality: "major", size: "7th", seventhKey: "major7" }).symbol, "Δ7");
  assert.equal(buildChord({ quality: "minor", size: "7th", seventhKey: "minor7" }).symbol, "-7");
  assert.equal(buildChord({ quality: "diminished", size: "7th", seventhKey: "halfdim7" }).symbol, "ø7");
  assert.equal(buildChord({ quality: "diminished", size: "7th", seventhKey: "dim7" }).symbol, "°7");
  // Dominant 7 has no quality glyph at all — "" + "7".
  assert.equal(buildChord({ quality: "major", size: "7th", seventhKey: "dominant7" }).symbol, "7");
});

test("minor + sharp5 reads as minor-augmented (-+), not a plain -#5 suffix", () => {
  const built = buildChord({ quality: "minor", size: "triad", alt5: "s" });
  assert.equal(built.symbol, "-+"); // QUALITY_SYMBOL.minor ("-") + the augmented marker ("+")
  assert.ok(built.label.includes("#5") || built.label.includes("♯5"));
});

test("add chords skip the 7th entirely — add9 is not a 9th chord missing its 7th", () => {
  const built = buildChord({ quality: "major", addTone: 9 });
  const intervals = plain(built.tones.map(t => t.interval)).sort((a, b) => a - b);
  assert.deepEqual(intervals, [0, 4, 7, 14]); // root, 3rd, 5th, 9th — no b7 (10) anywhere
  assert.equal(built.symbol, "add9");
});

test("sus chords have no 3rd and no size/7th", () => {
  const sus4 = buildChord({ quality: "sus4", size: "triad" });
  assert.deepEqual(plain(sus4.tones.map(t => t.interval)), [0, 5, 7]);
  assert.equal(sus4.symbol, "sus4");
});

test("every scale's intervals and letterSteps arrays are the same length", () => {
  for (const [key, scale] of Object.entries(SCALES)) {
    assert.equal(
      scale.intervals.length, scale.letterSteps.length,
      `${key}: intervals/letterSteps length mismatch`
    );
  }
});

test("every scale starts on the root (interval 0)", () => {
  for (const [key, scale] of Object.entries(SCALES)) {
    assert.equal(scale.intervals[0], 0, `${key} doesn't start at interval 0`);
  }
});

test("buildScale closes the octave (repeats the root a 12th above)", () => {
  const built = buildScale("major");
  const last = built.tones[built.tones.length - 1];
  assert.equal(last.interval, 12);
});

test("Mixolydian b6 (added 2026-09-23) is the 5th mode of melodic minor", () => {
  // C Mixolydian b6 = C D E F G Ab Bb — mixolydian (0,2,4,5,7,9,10) with a
  // flatted 6th (8 instead of 9).
  assert.deepEqual(plain(SCALES.mixolydianB6.intervals), [0, 2, 4, 5, 7, 8, 10]);
});

test("buildIntervalSet (Chords page's \"Intervals\" mode, added 2026-09-25): every one of the 11 non-root semitones is reachable, unfolded", () => {
  // Unlike intervalStyle()'s arc-coloring fold (Math.min(semitones,
  // 12-semitones), which treats a minor 3rd and a major 6th as "the same
  // relationship"), each key here must map to its own distinct, un-folded
  // semitone offset — a major 6th (9) is not a minor 3rd (3) here, even
  // though they'd draw the same-colored arc elsewhere.
  const seen = new Set();
  for (const key of INTERVAL_ORDER) {
    const def = INTERVAL_DEFS[key];
    assert.ok(def.interval >= 1 && def.interval <= 11, `${key}: interval out of range`);
    assert.ok(!seen.has(def.interval), `${key}: interval ${def.interval} collides with another key`);
    seen.add(def.interval);
  }
  assert.equal(seen.size, 11);
});

test("buildIntervalSet always includes the root, and only the selected intervals", () => {
  const empty = buildIntervalSet([]);
  assert.deepEqual(plain(empty.tones.map(t => t.interval)), [0]);
  assert.equal(empty.label, "Root only");

  const built = buildIntervalSet(["fifth", "flat7"]);
  assert.deepEqual(plain(built.tones.map(t => t.interval)), [0, 7, 10]);
  assert.equal(built.label, "5th, ♭7th");
});

test("buildIntervalSet orders selected tones ascending regardless of input order", () => {
  const built = buildIntervalSet(["seventh", "half", "fourth"]);
  assert.deepEqual(plain(built.tones.map(t => t.interval)), [0, 1, 5, 11]);
});

test("buildIntervalSet's toneColors reuse an existing interval color per complement pair, root is neutral", () => {
  const built = buildIntervalSet(["minor3", "sixth"]);
  assert.equal(built.toneColors[0], "var(--dot)");
  // Minor 3rd (3 semitones) and its complement, a 6th (9 semitones), share
  // --minor by design — same as they already do in the arc-coloring fold.
  assert.equal(built.toneColors[1], "var(--minor)");
  assert.equal(built.toneColors[2], "var(--minor)");
});

// ---- findScaleKey / romanNumeral ----
const { findScaleKey, romanNumeral } = loadLyre();

test("findScaleKey matches keys and labels loosely, null when unknown", () => {
  assert.equal(findScaleKey("dorian"), "dorian");
  assert.equal(findScaleKey("Altered"), "altered");
  assert.equal(findScaleKey("harmonic minor"), "harmonicMinor");
  assert.equal(findScaleKey("Byzantine Scale"), "byzantine");
  assert.equal(findScaleKey("ionian"), "major");
  assert.equal(findScaleKey("Aeolian"), "minor");
  assert.equal(findScaleKey("major (ionian)"), "major");
  assert.equal(findScaleKey("nonsense"), null);
});

test("romanNumeral: distance from scale root, case from chord quality", () => {
  assert.equal(romanNumeral("C", "C", "major"), "I");
  assert.equal(romanNumeral("C", "D", "minor"), "ii");
  assert.equal(romanNumeral("C", "G", "major"), "V");
  assert.equal(romanNumeral("C", "Bb", "major"), "bVII");
  assert.equal(romanNumeral("C", "F#", "diminished"), "#iv°");
  assert.equal(romanNumeral("C", "E", "augmented"), "III+");
  assert.equal(romanNumeral("C", "F", "sus4"), "IV");
  // spelling-agnostic and wraps around the octave
  assert.equal(romanNumeral("A", "C#", "minor"), "iii");
  assert.equal(romanNumeral("Eb", "D", "major"), "VII");
  assert.equal(romanNumeral("Db", "C#", "major"), "I");
});

// ---------- circleEdges (chord-circle edge groups) ----------
const { circleEdges, CIRCLE_EDGE_GROUPS } = loadLyre();
const degreePairs = (edges) => [...edges].map(e => `${e.fromIdx + 1}-${e.toIdx + 1}`).sort();
const pcsOf = (key) => buildScale(key).tones.slice(0, -1).map(t => t.interval % 12);

test("circleEdges: each group on its own, for a 5-degree set", () => {
  const pcs = pcsOf("majorPentatonic");
  assert.deepEqual(degreePairs(circleEdges(pcs, ["stepwise"])), ["1-2", "2-3", "3-4", "4-5"]);
  assert.deepEqual(degreePairs(circleEdges(pcs, ["fromRoot"])), ["1-2", "1-3", "1-4", "1-5"]);
  assert.deepEqual(degreePairs(circleEdges(pcs, ["internal"])), ["2-4", "2-5", "3-5"]);
});

test("circleEdges: a pair in two groups is returned once, with both groups", () => {
  const edges = circleEdges(pcsOf("major"), ["stepwise", "fromRoot"]);
  const e12 = edges.filter(e => e.fromIdx === 0 && e.toIdx === 1);
  assert.equal(e12.length, 1);
  assert.deepEqual([...e12[0].groups], ["stepwise", "fromRoot"]);
  assert.equal(edges.length, 6 + 5); // 6 steps + 6 root pairs, 1-2 shared
  // all three groups on = every pair of 7 degrees exactly once
  assert.equal(circleEdges(pcsOf("major"), CIRCLE_EDGE_GROUPS).length, 21);
});

test("circleEdges: wrap-around adds last->root to Stepwise only when asked", () => {
  const triad = buildChord({ quality: "major", size: "triad" }).tones.map(t => t.interval % 12);
  assert.deepEqual(degreePairs(circleEdges(triad, ["stepwise"])), ["1-2", "2-3"]);
  assert.deepEqual(degreePairs(circleEdges(triad, ["stepwise"], { wrap: true })), ["1-2", "1-3", "2-3"]);
  // 1-3 is already From Root, so with both on it is still drawn once
  assert.equal(circleEdges(triad, ["stepwise", "fromRoot"], { wrap: true }).length, 3);
  // wrap must not leak into Internal
  assert.equal(circleEdges(triad, ["internal"], { wrap: true }).length, 0);
});

test("circleEdges: chords of 3-7 notes and 12-note scales", () => {
  const seventh = buildChord({ quality: "major", size: "7th", seventhKey: "dominant7" }).tones.map(t => t.interval % 12);
  assert.deepEqual(degreePairs(circleEdges(seventh, ["internal"])), ["2-4"]);
  const chromatic = pcsOf("chromatic");
  assert.equal(chromatic.length, 12);
  assert.equal(circleEdges(chromatic, CIRCLE_EDGE_GROUPS).length, 66);
  assert.equal(circleEdges([0], CIRCLE_EDGE_GROUPS).length, 0);
});

test("playback: midiToFreq anchors", () => {
  const { midiToFreq } = loadLyre();
  assert.equal(midiToFreq(69), 440);
  assert.ok(Math.abs(midiToFreq(60) - 261.6256) < 0.001);
});

test("playback: chord arpeggiates low-to-high, then a block of the same notes", () => {
  const { chordPlaybackSteps, stackedRootMidi } = loadLyre();
  const { steps, rootMidi } = plain(chordPlaybackSteps("C", buildChord({ quality: "major", size: "7th", seventhKey: "major7" }).tones));
  assert.equal(rootMidi, stackedRootMidi("C"));
  assert.equal(rootMidi, 60); // root between A3 and A4 -> C4
  assert.deepEqual(steps.slice(0, -1).map(s => s.midis), [[60], [64], [67], [71]]);
  assert.deepEqual(steps[steps.length - 1].midis, [60, 64, 67, 71]);
  assert.ok(steps[steps.length - 1].start > steps[steps.length - 2].start);
});

// voiceChord: every chord from C and from B voices strictly upward, with the
// extensions an octave up rather than folded down. Names are Eb-style flats.
test("voiceChord: common chords ascend strictly from the root, from C and from B", () => {
  const { voiceChord, stackedRootMidi } = loadLyre();
  const base = { quality: "major", size: "triad", seventhKey: "dominant7" };
  const chords = {
    triad: [base, [0, 4, 7]],
    minor: [{ ...base, quality: "minor" }, [0, 3, 7]],
    "7": [{ ...base, size: "7th" }, [0, 4, 7, 10]],
    "9": [{ ...base, size: "9th", alt9: "nat" }, [0, 4, 7, 10, 14]],
    "11": [{ ...base, size: "11th", alt9: "nat", alt11: "nat" }, [0, 4, 7, 10, 14, 17]],
    "13": [{ ...base, size: "13th", alt9: "nat", alt11: "nat", alt13: "nat" }, [0, 4, 7, 10, 14, 17, 21]],
    "7#9": [{ ...base, size: "9th", alt9: "s" }, [0, 4, 7, 10, 15]],
    "7#9b13": [{ ...base, size: "13th", alt9: "s", alt11: "omit", alt13: "b" }, [0, 4, 7, 10, 15, 20]],
    sus2: [{ ...base, quality: "sus2" }, [0, 2, 7]],
    sus4: [{ ...base, quality: "sus4" }, [0, 5, 7]],
    "7b5": [{ ...base, size: "7th", alt5: "b" }, [0, 4, 6, 10]],
    add2: [{ ...base, addTone: 2 }, [0, 2, 4, 7]],
    add4: [{ ...base, addTone: 4 }, [0, 4, 5, 7]],
    "6": [{ ...base, addTone: 6 }, [0, 4, 7, 9]],
    add9: [{ ...base, addTone: 9 }, [0, 4, 7, 14]],
    "add4b5": [{ ...base, addTone: 4, alt5: "b" }, [0, 4, 5, 6]],
  };
  for (const root of ["C", "B"]) {
    const rootMidi = stackedRootMidi(root);
    assert.equal(rootMidi, root === "C" ? 60 : 59);
    for (const [name, [chord, offsets]] of Object.entries(chords)) {
      const tones = buildChord(chord).tones;
      const voiced = plain(voiceChord(tones, rootMidi));
      assert.deepEqual(voiced.map(v => v.midi - rootMidi), offsets, `${root} ${name}`);
      for (let i = 1; i < voiced.length; i++) assert.ok(voiced[i].midi > voiced[i - 1].midi, `${root} ${name} ascends`);
      assert.equal(voiced[0].midi, rootMidi, `${root} ${name} starts on the root`);
      // each voiced note still names its own tone
      voiced.forEach(v => assert.equal(v.midi - rootMidi, tones[v.toneIndex].interval));
    }
  }
});

test("voiceChord: a chord past maxMidi shifts down whole octaves, never clips", () => {
  const { voiceChord } = loadLyre();
  const tones = buildChord({ quality: "major", size: "13th", seventhKey: "dominant7", alt9: "nat", alt11: "nat", alt13: "s" }).tones;
  const low = plain(voiceChord(tones, 68));
  assert.equal(low[low.length - 1].midi, 90); // 68 + 22 fits under the default 92
  const shifted = plain(voiceChord(tones, 68, { maxMidi: 80 }));
  assert.equal(shifted.length, tones.length);
  assert.deepEqual(shifted.map(v => v.midi), low.map(v => v.midi - 12));
});

test("playback: add2 sounds in pitch order (D between C and E), not after the 5th", () => {
  const { chordPlaybackSteps } = loadLyre();
  const { steps } = plain(chordPlaybackSteps("C", buildChord({ quality: "major", size: "triad", addTone: 2 }).tones));
  assert.deepEqual(steps.slice(0, -1).map(s => s.midis[0]), [60, 62, 64, 67]);
});

test("playback: stacked root stays between A3 and A4", () => {
  const { stackedRootMidi } = loadLyre();
  assert.equal(stackedRootMidi("A"), 57);
  assert.equal(stackedRootMidi("G#"), 68);
  assert.equal(stackedRootMidi("Bb"), 58);
});

test("playback: scale ascends one note at a time and closes on the octave", () => {
  const { scalePlaybackSteps } = loadLyre();
  const { steps, rootMidi } = plain(scalePlaybackSteps("D", buildScale("major").tones));
  assert.equal(rootMidi, 62);
  assert.deepEqual(steps.map(s => s.midis[0] - rootMidi), [0, 2, 4, 5, 7, 9, 11, 12]);
  assert.ok(steps.every(s => s.midis.length === 1));
});

test("chord picker grid: presses map to builder fields", () => {
  const base = { quality: "major", size: "triad", alt5: "default", seventhKey: "dominant7", alt9: "nat", alt11: "nat", alt13: "nat" };
  // One tap for a 7♭9: size 9th plus a flat 9, dominant 7th untouched.
  let s = chordPickerPress({ ...base, size: "7th" }, "9", "b");
  assert.deepEqual([s.size, s.alt9], ["9th", "b"]);
  assert.equal(buildChord(s).symbol, "7\u266D9");
  // A sharp 11 on a plain triad jumps to size 11th.
  s = chordPickerPress(base, "11", "s");
  assert.deepEqual([s.size, s.alt11], ["11th", "s"]);
  // Pressing a lit flat/sharp at the top size turns it back to natural.
  assert.equal(chordPickerPress(s, "11", "s").alt11, "nat");
  // 7th column: flat = dominant, middle = major 7th; sharp is disabled.
  assert.equal(chordPickerPress(base, "7", "b").seventhKey, "dominant7");
  assert.equal(chordPickerPress(base, "7", "mid").seventhKey, "major7");
  assert.equal(chordPickerPress(base, "7", "mid").size, "7th");
  assert.equal(chordPickerEnabled(base, "7", "s"), false);
  assert.deepEqual(plain(chordPickerPress(base, "7", "s")), base);
  // ...and follows the quality (minor: flat = m7, middle = minor-major 7).
  assert.equal(chordPickerPress({ ...base, quality: "minor" }, "7", "b").seventhKey, "minor7");
  assert.equal(chordPickerPress({ ...base, quality: "minor" }, "7", "mid").seventhKey, "minMaj7");
  // Raising the size keeps the chosen 7th type (Cmaj9, not C9).
  s = chordPickerPress({ ...base, size: "7th", seventhKey: "major7" }, "9", "mid");
  assert.deepEqual([s.size, s.seventhKey], ["9th", "major7"]);
  // 5th column changes only the 5th, never the size.
  s = chordPickerPress({ ...base, size: "7th" }, "5", "b");
  assert.deepEqual([s.size, s.alt5], ["7th", "b"]);
  assert.equal(chordPickerPress(s, "5", "b").alt5, "default");
  // Pressing a lit button deselects it.
  // ...an extension below the top is omitted (C13 without its 9th), and pressing again restores it.
  s = chordPickerPress({ ...base, size: "13th", seventhKey: "dominant7" }, "9", "mid");
  assert.deepEqual([s.size, s.alt9], ["13th", "omit"]);
  assert.equal(chordPickerPress(s, "9", "mid").alt9, "nat");
  // ...the top size shrinks by one rung.
  assert.equal(chordPickerPress({ ...base, size: "11th" }, "11", "mid").size, "9th");
  assert.equal(chordPickerPress({ ...base, size: "9th" }, "9", "mid").size, "7th");
  // ...a lit 7th button at the 7th size trims to a triad; the 5th middle trims too.
  assert.equal(chordPickerPress({ ...base, size: "7th" }, "7", "b").size, "triad");
  assert.equal(chordPickerPress({ ...base, size: "9th" }, "5", "mid").size, "triad");
  assert.equal(chordPickerPress(base, "5", "mid").size, "triad");
  // Lit set: a 13th with a flat 9 and sharp 11.
  const lit = chordPickerActive({ ...base, size: "13th", alt9: "b", alt11: "s" });
  for (const k of ["5mid", "7b", "9b", "11s", "13mid"]) assert.ok(lit.has(k), k);
  assert.ok(!lit.has("9mid"));
});

test("substitution wheel targets", () => {
  const C7 = { rootIdx: 0, toneIdx: [0, 4, 7, 10], quality: "major", size: "7th", seventhKey: "dominant7" };
  const s = plain(chordSubstitutions(C7));
  // C7's tritone (E-Bb) is shared with F#7; each dominant also offers its dim7 stand-in a half step above (Db and G).
  const has = (list, pc, q) => list.some(c => c.pc === pc && c.quality === q);
  assert.ok(has(s.tritone, 6, "major") && has(s.tritone, 1, "diminished") && has(s.tritone, 7, "diminished"));
  assert.ok(!has(s.tritone, 0, "major"), "the chord itself is not offered");
  assert.deepEqual(s.resolution.slice().sort((a, b) => a - b), [5, 11]);
  assert.deepEqual(s.enharmonic, []);
  // The chord itself is never offered as its own substitute: F#7 sees C7 and Db-dim7... not F#7.
  const f = plain(chordSubstitutions({ ...C7, rootIdx: 6, toneIdx: [6, 10, 1, 4] }));
  assert.ok(f.tritone.some(c => c.pc === 0 && c.quality === "major"));
  assert.ok(!f.tritone.some(c => c.pc === 6 && c.quality === "major"));
  // Diminished 7th: three enharmonic roots, and up to four implied dominants.
  const d = plain(chordSubstitutions({ rootIdx: 0, toneIdx: [0, 3, 6, 9], quality: "diminished", size: "7th", seventhKey: "dim7" }));
  assert.deepEqual(d.enharmonic.map(c => c.pc).sort((a, b) => a - b), [3, 6, 9]);
  assert.equal(d.resolution.length, 4);
  // Cm7 = Eb6 needs a 6th the builder cannot make, so it is not offered.
  const m = plain(chordSubstitutions({ rootIdx: 0, toneIdx: [0, 3, 7, 10], quality: "minor", size: "7th", seventhKey: "minor7" }));
  assert.deepEqual(m.enharmonic, []);
});

test("transpose shift is the shortest way round", () => {
  assert.equal(shortestSemitoneShift(0, 4), 4);
  assert.equal(shortestSemitoneShift(0, 7), -5);
  assert.equal(shortestSemitoneShift(0, 6), 6);
  assert.equal(shortestSemitoneShift(0, 0), 0);
  assert.equal(shortestSemitoneShift(11, 1), 2);
  assert.equal(shortestSemitoneShift(2, 0), -2);
});

test("overlay marker states", () => {
  assert.equal(overlayState(true, true), "both");
  assert.equal(overlayState(false, true), "chord");
  assert.equal(overlayState(true, false), "scale");
  assert.equal(overlayState(false, false), null);
});

test("view modes: scale, scale + chord, chord only", () => {
  assert.deepEqual(plain(viewModeFlags("scale")), { scale: true, chord: false, overlay: false });
  assert.deepEqual(plain(viewModeFlags("both")), { scale: true, chord: true, overlay: true });
  assert.deepEqual(plain(viewModeFlags("chord")), { scale: false, chord: true, overlay: false });
  assert.deepEqual(plain(VIEW_MODES), ["scale", "both", "chord"]);
  // The old on/off flag maps onto the new modes.
  assert.equal(legacyViewMode(true), "both");
  assert.equal(legacyViewMode(false), "scale");
});

test("circle arcs keep a chord's top extension and drop only a scale's closing octave", () => {
  const e9 = buildChord({ quality: "major", size: "9th", seventhKey: "dominant7", alt9: "nat" });
  const pcs = e9.tones.map(t => (4 + t.interval) % 12);
  assert.deepEqual(plain(arcPitchClasses(pcs, e9.tones)), plain(pcs), "9th stays");
  const major = buildScale("major");
  const scalePcs = major.tones.map(t => t.interval % 12);
  assert.equal(arcPitchClasses(scalePcs, major.tones).length, scalePcs.length - 1, "closing octave dropped");
});

test("back history is a bounded stack", () => {
  const s = [];
  pushHistory(s, "a", 2); pushHistory(s, "b", 2); pushHistory(s, "c", 2);
  assert.deepEqual(plain(s), ["b", "c"]);
  assert.equal(s.pop(), "c");
});

test("circleEdges: Tension joins every half-step and tritone pair, alone or with other groups", () => {
  const { circleEdges } = loadLyre();
  // G7 = G B D F: B-F is a tritone, and nothing else is a half step.
  const g7 = [7, 11, 2, 5];
  assert.deepEqual(plain(circleEdges(g7, ["tension"])).map(e => [e.fromIdx + 1, e.toIdx + 1]), [[2, 4]]);
  // Cmaj7 = C E G B: B-C (7th, a half step) is the only one.
  assert.deepEqual(plain(circleEdges([0, 4, 7, 11], ["tension"])).map(e => [e.fromIdx + 1, e.toIdx + 1]), [[1, 4]]);
  // With From root on, the C-B pair is one edge carrying both groups.
  const both = plain(circleEdges([0, 4, 7, 11], ["fromRoot", "tension"]));
  assert.equal(both.length, 3);
  assert.ok(both.find(e => e.toIdx === 3).groups.includes("tension"));
});

test("circleEdges: Tension also joins the three major 3rds of an augmented triad", () => {
  const { circleEdges } = loadLyre();
  // C E G# : no half step or tritone, but an augmented triad.
  const aug = plain(circleEdges([0, 4, 8], ["tension"])).map(e => [e.fromIdx + 1, e.toIdx + 1]);
  assert.deepEqual(aug, [[1, 2], [1, 3], [2, 3]]);
  // A major 3rd without its third note is not tension (C major triad).
  assert.equal(circleEdges([0, 4, 7], ["tension"]).length, 0);
  // Any spelling of the cycle works (E G# C order, pitch classes 4 8 0).
  assert.equal(circleEdges([4, 8, 0], ["tension"]).length, 3);
});

test("playback steps: chord arpeggio then all together; scale up and down", () => {
  const C7 = buildChord({ quality: "major", size: "7th", seventhKey: "dominant7" });
  const steps = plain(chordLightSteps(0, C7.tones, 1));
  assert.deepEqual(steps.slice(0, 4).map(s => s.pcs), [[0], [4], [7], [10]]);
  assert.deepEqual(steps[4].pcs, [0, 4, 7, 10]);
  assert.ok(Math.abs(steps[1].at - 0.5) < 1e-9 && Math.abs(steps[4].at - 2.2) < 1e-9);
  // Faster rate shortens every time.
  assert.ok(plain(chordLightSteps(0, C7.tones, 2))[1].at < steps[1].at);
  // A scale: up through the closing octave, then back down without repeating it.
  const sc = plain(scaleLightSteps(0, buildScale("major").tones, 1));
  assert.deepEqual(sc.map(s => s.pcs[0]), [0, 2, 4, 5, 7, 9, 11, 0, 11, 9, 7, 5, 4, 2, 0]);
});

test("playback lights one mark per note: low and octave C never glow together", () => {
  const major = buildScale("major").tones; // 0 2 4 5 7 9 11 12
  const marks = major.map(t => ({ pc: t.interval % 12, offset: t.interval }));
  const steps = plain(scaleLightSteps(0, major, 1));
  // First step (root) lights only the low C; the closing C only the high one.
  assert.deepEqual(plain(marksToLight(marks, steps[0])), [0]);
  assert.deepEqual(plain(marksToLight(marks, steps[7])), [7]);
  assert.deepEqual(plain(marksToLight(marks, steps[14])), [0]); // back down to the low C
  // Chords: each pitch class lights once, on its lowest mark (C major: C E G).
  const chordSteps = plain(chordLightSteps(0, buildChord({ quality: "major", size: "5th" }).tones, 1));
  const all = plain(marksToLight(marks, chordSteps[chordSteps.length - 1])).map(i => marks[i].offset);
  assert.deepEqual(all, [0, 4, 7]);
});

// ---- Wrap bars helpers ----
{
  const { parseWrapBars, chunkBars, splitVoicesIntoSystems, repeatsForSystem, repeatsForSystemIndex } = loadLyre();

  test("parseWrapBars: whole numbers >= 1 wrap, anything else is off", () => {
    assert.equal(parseWrapBars("4"), 4);
    assert.equal(parseWrapBars(8), 8);
    assert.equal(parseWrapBars("6.9"), 6);
    for (const v of ["", "0", "off", "-3", null, undefined, "abc"]) assert.equal(parseWrapBars(v), 0, String(v));
  });

  test("chunkBars: groups of N, last one short; off keeps one group", () => {
    assert.deepEqual(plain(chunkBars([1, 2, 3, 4, 5], 2)), [[1, 2], [3, 4], [5]]);
    assert.deepEqual(plain(chunkBars([1, 2, 3], 0)), [[1, 2, 3]]);
    assert.deepEqual(plain(chunkBars([], 4)), []);
  });

  test("splitVoicesIntoSystems: re-bases pos per system and keeps voices aligned", () => {
    // 4/4 -> 16 units a bar; 2 bars per system = 32 units
    const v1 = [{ pos: 0, dur: 16 }, { pos: 16, dur: 16 }, { pos: 32, dur: 16 }, { pos: 48, dur: 16 }, { pos: 64, dur: 16 }];
    const v2 = [{ pos: 0, dur: 64 }, { pos: 64, dur: 16 }]; // first note spans 2 systems
    const sys = plain(splitVoicesIntoSystems([v1, v2], 4, 2));
    assert.equal(sys.length, 3);
    assert.deepEqual(sys[1][0].map(e => e.pos), [0, 16]);
    assert.deepEqual(sys[2][0].map(e => e.pos), [0]);
    assert.deepEqual(sys[0][1], [{ pos: 0, dur: 32 }]); // clipped at the system end
    assert.deepEqual(sys[1][1], []);                    // voice order kept even when empty
    assert.deepEqual(sys[2][1], [{ pos: 0, dur: 16 }]);
  });

  test("splitVoicesIntoSystems: off returns the voices untouched; originals are not mutated", () => {
    const voices = [[{ pos: 0, dur: 16 }, { pos: 40, dur: 8 }]];
    assert.equal(splitVoicesIntoSystems(voices, 4, 0)[0], voices);
    splitVoicesIntoSystems(voices, 4, 1);
    assert.deepEqual(plain(voices), [[{ pos: 0, dur: 16 }, { pos: 40, dur: 8 }]]);
  });

  test("repeatsForSystem: repeats are re-based per system and split across a break", () => {
    const reps = [{ from: 1, to: 6, times: 2 }];
    // 4 bars per system: system 0 holds the open only, system 1 the close only
    assert.deepEqual(plain(repeatsForSystem(reps, 0, 4)), [{ from: 1, to: -1, times: 2 }]);
    assert.deepEqual(plain(repeatsForSystem(reps, 4, 4)), [{ from: -1, to: 2, times: 2 }]);
    assert.deepEqual(plain(repeatsForSystem(reps, 8, 4)), []);
    // a close exactly at a system's end shows there, not at the next system's start
    assert.deepEqual(plain(repeatsForSystem([{ from: 0, to: 4, times: 2 }], 0, 4)), [{ from: 0, to: 4, times: 2 }]);
    assert.deepEqual(plain(repeatsForSystem([{ from: 0, to: 4, times: 2 }], 4, 4)), []);
    // unwrapped = untouched
    assert.deepEqual(plain(repeatsForSystem(reps, 0, Infinity)), plain(reps));
  });

  test("repeatsForSystemIndex: wrap Off keeps every repeat (regression: 0 * Infinity = NaN dropped them)", () => {
    const reps = [{ from: 1, to: 6, times: 2 }];
    assert.deepEqual(plain(repeatsForSystemIndex(reps, 0, 0)), plain(reps));
    assert.deepEqual(plain(repeatsForSystemIndex(reps, 0, 4)), [{ from: 1, to: -1, times: 2 }]);
    assert.deepEqual(plain(repeatsForSystemIndex(reps, 1, 4)), [{ from: -1, to: 2, times: 2 }]);
  });
}

test("camelotCode: all 24 keys, enharmonics, modes, exotic scales", () => {
  const { camelotCode } = loadLyre();
  const majors = { C: "8B", G: "9B", D: "10B", A: "11B", E: "12B", B: "1B", "F#": "2B", Db: "3B", Ab: "4B", Eb: "5B", Bb: "6B", F: "7B" };
  const minors = { A: "8A", E: "9A", B: "10A", "F#": "11A", "C#": "12A", "G#": "1A", Eb: "2A", Bb: "3A", F: "4A", C: "5A", G: "6A", D: "7A" };
  for (const [k, v] of Object.entries(majors)) assert.equal(camelotCode(k, "major"), v, k + " major");
  for (const [k, v] of Object.entries(minors)) assert.equal(camelotCode(k, "minor"), v, k + " minor");
  // enharmonic spellings share a code
  for (const [a, b] of [["C#", "Db"], ["D#", "Eb"], ["F#", "Gb"], ["G#", "Ab"], ["A#", "Bb"]]) {
    assert.equal(camelotCode(a, "major"), camelotCode(b, "major"), a + "/" + b + " major");
    assert.equal(camelotCode(a, "minor"), camelotCode(b, "minor"), a + "/" + b + " minor");
  }
  // relative major/minor share a number; a fifth up adds one
  assert.equal(camelotCode("C", "major").slice(0, -1), camelotCode("A", "minor").slice(0, -1));
  assert.equal(camelotCode("G", "major"), "9B");
  // modes take the code of the major they share notes with (or minor for Aeolian)
  assert.equal(camelotCode("D", "dorian"), "8B");
  assert.equal(camelotCode("E", "phrygian"), "8B");
  assert.equal(camelotCode("F", "lydian"), "8B");
  assert.equal(camelotCode("G", "mixolydian"), "8B");
  assert.equal(camelotCode("B", "locrian"), "8B");
  assert.equal(camelotCode("A", "minorPentatonic"), "8A");
  assert.equal(camelotCode("C", "majorPentatonic"), "8B");
  // pitch class input; exotic scales and bad input give null
  assert.equal(camelotCode(0, "major"), "8B");
  for (const s of ["harmonicMinor", "melodicMinor", "blues", "wholeTone", "chromatic", "circleOfFifths", "nope"]) assert.equal(camelotCode("C", s), null, s);
  assert.equal(camelotCode(undefined, "major"), null);
});

// ---- Piano voicings (ADR 0029): options.voicing on voiceChord ----
const midiNames = (voiced) => voiced.map(v => v.midi);
const chordTones = (c) => buildChord({ quality: "major", size: "triad", seventhKey: "dominant7", ...c }).tones;
const m7 = { quality: "minor", size: "7th", seventhKey: "minor7" };
const dom7 = { size: "7th" };
const maj7 = { size: "7th", seventhKey: "major7" };

test("voiceChord voicing: unknown or missing name is root position", () => {
  const { voiceChord } = loadLyre();
  const t = chordTones(dom7);
  assert.deepEqual(midiNames(plain(voiceChord(t, 60, { voicing: "nope" }))), [60, 64, 67, 70]);
  assert.deepEqual(plain(voiceChord(t, 60, { voicing: "root" })), plain(voiceChord(t, 60)));
});

test("voiceChord voicing: inversions rotate the lowest notes up an octave, placed near the common centre; too-short chords stay root", () => {
  const { voiceChord } = loadLyre();
  const t = chordTones(dom7); // C E G Bb
  const inv = n => plain(voiceChord(t, 60, { voicing: n })).map(v => v.midi);
  // same notes as the rotation of C E G Bb, moved by whole octaves only
  const pcs = a => a.map(m => m % 12);
  assert.deepEqual(pcs(inv("inv1")), [4, 7, 10, 0]);
  assert.deepEqual(pcs(inv("inv2")), [7, 10, 0, 4]);
  assert.deepEqual(pcs(inv("inv3")), [10, 0, 4, 7]);
  for (const n of ["root", "inv1", "inv2", "inv3"]) {
    const m = inv(n);
    assert.ok(Math.abs(m.reduce((a, b) => a + b) / m.length - 65) <= 6, n);
    for (let i = 1; i < m.length; i++) assert.ok(m[i] > m[i - 1] && m[i] - m[i - 1] < 12, n);
  }
  const tri = chordTones({});
  assert.deepEqual(plain(voiceChord(tri, 60, { voicing: "inv3" })).map(v => v.midi), plain(voiceChord(tri, 60, { voicing: "root" })).map(v => v.midi));
  plain(voiceChord(t, 60, { voicing: "inv2" })).forEach(v => assert.equal((((v.midi - 60 - t[v.toneIndex].interval) % 12) + 12) % 12, 0));
});

test("voiceChord voicing: shell is bass root, 7th, 3rd above", () => {
  const { voiceChord } = loadLyre();
  const v = plain(voiceChord(chordTones(dom7), 60, { voicing: "shell" }));
  assert.deepEqual(midiNames(v), [48, 58, 64]); // C3 Bb3 E4
  assert.equal(v[0].bass, true);
  assert.equal(v[1].bass, undefined);
  assert.deepEqual(midiNames(plain(voiceChord(chordTones(maj7), 60, { voicing: "shell" }))), [48, 59, 64]);
  assert.deepEqual(midiNames(plain(voiceChord(chordTones({}), 60, { voicing: "shell" }))), [48, 55, 64]); // no 7th: the 5th stands in
});

test("voiceChord voicing: rootless A and B, bass root below, 9th made up when the chord lacks it", () => {
  const { voiceChord, voicedToneList } = loadLyre();
  const t = chordTones(m7); // Dm7 from D (62)
  const a = plain(voiceChord(t, 62, { voicing: "rootlessA" }));
  assert.deepEqual(midiNames(a), [50, 65, 69, 72, 76]); // D3 | F A C E
  assert.equal(a[0].bass, true);
  const made = a[a.length - 1];
  assert.equal(made.toneIndex, t.length); // past the chord's own tones
  assert.deepEqual([made.interval, made.letterStep], [14, 8]);
  assert.deepEqual(plain(voicedToneList(t, a))[t.length], { interval: 14, letterStep: 8 });
  const b = plain(voiceChord(t, 62, { voicing: "rootlessB" }));
  assert.deepEqual(midiNames(b), [50, 60, 64, 65, 69]); // D3 | C E F A
  for (const v of [a, b]) for (let i = 1; i < v.length; i++) assert.ok(v[i].midi > v[i - 1].midi);
});

test("voiceChord voicing: rootless A on a dominant uses the 13th in place of the 5th; a chord's own 9th is kept", () => {
  const { voiceChord } = loadLyre();
  // G7 (67): B3 E4 F4 A4 = 3 13 7 9, centred near F4
  assert.deepEqual(midiNames(plain(voiceChord(chordTones(dom7), 67, { voicing: "rootlessA" }))), [43, 59, 64, 65, 69]);
  // G7b9: the chord's own b9 (Ab) is used, not a made-up natural 9
  const alt = chordTones({ size: "9th", alt9: "b" });
  const v = plain(voiceChord(alt, 67, { voicing: "rootlessB" }));
  assert.deepEqual(midiNames(v), [55, 65, 68, 71, 74]); // G3 | F4 Ab4 B4 D5
  assert.ok(v.every(n => n.toneIndex < alt.length));
});

test("voiceChord voicing: bass root + full chord doubles the root an octave down", () => {
  const { voiceChord } = loadLyre();
  const v = plain(voiceChord(chordTones(maj7), 60, { voicing: "bassFull" }));
  assert.deepEqual(midiNames(v), [48, 60, 64, 67, 71]);
  assert.deepEqual(v.map(n => n.toneIndex), [0, 0, 1, 2, 3]);
});

test("voiceChord voicing: same shape in every key, and a tall chord still shifts down whole octaves", () => {
  const { voiceChord } = loadLyre();
  const t = chordTones(dom7);
  // each note's interval above the root (mod 12), low to high, is the same in every key
  for (const key of ["root", "shell", "inv1", "bassFull", "rootlessA", "rootlessB"]) {
    const shape = r => plain(voiceChord(t, r, { voicing: key })).map(v => (v.midi - r + 120) % 12);
    for (const r of [57, 60, 63, 66, 68]) assert.deepEqual(shape(r), shape(60), `${key} from ${r}`);
  }
  const big = chordTones({ size: "13th", alt9: "nat", alt11: "nat", alt13: "s" });
  const low = plain(voiceChord(big, 68, { voicing: "bassFull" }));
  const shifted = plain(voiceChord(big, 68, { voicing: "bassFull", maxMidi: 70 }));
  assert.ok(low[low.length - 1].midi > 70);
  assert.deepEqual(shifted.map(v => v.midi), low.map(v => v.midi - 12 * Math.ceil((low[low.length - 1].midi - 70) / 12)));
});

test("smoothVoicings: ii-V-I with rootless A/B alternates and keeps the right hand close", () => {
  const { smoothVoicings, buildChord: bc } = loadLyre();
  const prog = [["D", m7], ["G", dom7], ["C", maj7]].map(([rootName, c]) => ({ rootName, tones: chordTones(c) }));
  const out = plain(smoothVoicings(prog, "rootlessA"));
  const rh = out.map(v => v.filter(n => !n.bass).map(n => n.midi));
  assert.deepEqual(rh[0], [65, 69, 72, 76]); // first chord: as chosen (A)
  assert.deepEqual(rh[1], [65, 69, 71, 74]); // G7 as B: F A B D
  assert.deepEqual(rh[2], [64, 67, 71, 74]); // Cmaj7 back to A: E G B D
  assert.ok(out.every(v => v[0].bass));
});

test("smoothVoicings: inversions stay near the previous chord; rests carry over; no family = unchanged", () => {
  const { smoothVoicings, voiceChord, stackedRootMidi } = loadLyre();
  const prog = [["D", m7], ["G", dom7], ["C", maj7]].map(([rootName, c]) => ({ rootName, tones: chordTones(c) }));
  const out = plain(smoothVoicings([prog[0], null, prog[1], prog[2]], "root"));
  assert.equal(out[1], null);
  assert.deepEqual(midiNames(out[0]), [62, 65, 69, 72]);
  // each next chord is no farther from the last than the plain root position would be
  const dist = (a, b) => midiNames(b).reduce((s, m) => s + Math.min(...midiNames(a).map(x => Math.abs(x - m))), 0);
  assert.ok(dist(out[0], out[2]) <= dist(out[0], plain(voiceChord(prog[1].tones, stackedRootMidi("G")))));
  assert.ok(out.filter(Boolean).every(v => v[0].midi >= 52 && v[v.length - 1].midi <= 92));
  // shell has no family: Smooth leaves it alone
  const shell = plain(smoothVoicings(prog, "shell"));
  prog.forEach((c, i) => assert.deepEqual(shell[i], plain(voiceChord(c.tones, stackedRootMidi(c.rootName), { voicing: "shell" }))));
});

test("chordPlaybackSteps: a voicing (or a ready-made voiced list) is what plays", () => {
  const { chordPlaybackSteps } = loadLyre();
  const t = chordTones(dom7);
  const sh = plain(chordPlaybackSteps("C", t, { voicing: "shell" }));
  assert.deepEqual(sh.steps.slice(0, -1).map(s => s.midis[0]), [48, 58, 64]);
  assert.deepEqual(sh.steps[sh.steps.length - 1].midis, [48, 58, 64]);
  const ready = plain(chordPlaybackSteps("C", t, { voiced: [{ midi: 70 }, { midi: 74 }] }));
  assert.deepEqual(ready.steps.map(s => s.midis), [[70], [74], [70, 74]]);
});

test("shape voicings share one register rule: right hand centred near F4, bass root a 5th+ under it", () => {
  const { voiceChord, stackedRootMidi } = loadLyre();
  const prog = [["C", maj7], ["A", m7], ["D", m7], ["G", dom7], ["F", maj7], ["Bb", dom7], ["Eb", maj7]];
  for (const key of ["rootlessA", "rootlessB", "shell"]) {
    for (const [root, c] of prog) {
      const v = plain(voiceChord(chordTones(c), stackedRootMidi(root), { voicing: key }));
      const hand = v.filter(n => !n.bass).map(n => n.midi);
      const mean = hand.reduce((a, b) => a + b) / hand.length;
      assert.ok(Math.abs(mean - 65) <= 6, `${key} ${root} centred (mean ${mean})`);
      assert.ok(hand[0] - v[0].midi >= 7 || v[0].midi >= 40, `${key} ${root} bass`);
      assert.ok(v[0].midi >= 40 && v[0].midi % 12 === stackedRootMidi(root) % 12, `${key} ${root} bass is the root, on the piano`);
    }
  }
});

test("rootless A and B: I-vi-ii-V moves smoothly without Smooth, Am7 sits next to Cmaj7", () => {
  const { voiceChord, stackedRootMidi } = loadLyre();
  const rh = (key, root, c) => plain(voiceChord(chordTones(c), stackedRootMidi(root), { voicing: key })).filter(n => !n.bass).map(n => n.midi);
  assert.deepEqual(rh("rootlessB", "C", maj7), [59, 62, 64, 67]);
  assert.deepEqual(rh("rootlessB", "A", m7), [55, 59, 60, 64]);
  assert.deepEqual(rh("rootlessA", "C", maj7), [64, 67, 71, 74]);
  assert.deepEqual(rh("rootlessA", "A", m7), [60, 64, 67, 71]);
});

test("chordDegree: labels and colour groups (3, b7, #9, 13; 2/4/6 colour like 9/11/13)", () => {
  const { chordDegree } = loadLyre();
  const label = (tones, i) => plain(chordDegree(tones[i]));
  const dom = buildChord({ quality: "major", size: "13th", seventhKey: "dominant7", alt9: "s", alt11: "omit", alt13: "b" }).tones;
  assert.deepEqual(plain(dom.map((_, i) => label(dom, i).label)), ["1", "3", "5", "♭7", "♯9", "♭13"]);
  assert.deepEqual(plain(dom.map((_, i) => label(dom, i).group)), [1, 3, 5, 7, 9, 13]);
  const min = buildChord({ quality: "minor", size: "7th", seventhKey: "minor7" }).tones;
  assert.deepEqual(plain(min.map((_, i) => label(min, i).label)), ["1", "♭3", "5", "♭7"]);
  const add2 = buildChord({ quality: "major", size: "triad", addTone: 2 }).tones;
  assert.deepEqual(plain(chordDegree(add2[3])), { label: "2", group: 9 });
  const six = buildChord({ quality: "major", size: "triad", addTone: 6 }).tones;
  assert.deepEqual(plain(chordDegree(six[3])), { label: "6", group: 13 });
});

// ---- Theory page: circle-of-fifths pick + Roman-numeral bar ----
test("scaleChords: C major gives I ii iii IV V vi vii°", () => {
  const { scaleChords } = loadLyre();
  const c = plain(scaleChords("C", "major"));
  assert.deepEqual(c.map(x => x.numeral), ["I", "ii", "iii", "IV", "V", "vi", "vii°"]);
  assert.deepEqual(c.map(x => x.rootName), ["C", "D", "E", "F", "G", "A", "B"]);
  assert.deepEqual(c.map(x => x.quality), ["major", "minor", "minor", "major", "major", "minor", "diminished"]);
});

test("scaleChords: roots are spelled for the key and are root-select options", () => {
  const { scaleChords, ROOT_OPTIONS } = loadLyre();
  assert.deepEqual(plain(scaleChords("Bb", "major")).map(x => x.rootName), ["Bb", "C", "D", "Eb", "F", "G", "A"]);
  // F# major has E# and B#: not select options, so the same pitch is used.
  for (const key of ["F#", "C#", "G#", "Db"]) {
    for (const c of scaleChords(key, "major")) assert.ok(ROOT_OPTIONS.includes(c.rootName), `${key}: ${c.rootName}`);
  }
});

test("scaleChords: minor, a mode, and harmonic minor's augmented III", () => {
  const { scaleChords } = loadLyre();
  assert.deepEqual(plain(scaleChords("A", "minor")).map(x => x.numeral), ["i", "ii°", "bIII", "iv", "v", "bVI", "bVII"]);
  assert.deepEqual(plain(scaleChords("D", "dorian")).map(x => x.numeral), ["i", "ii", "bIII", "IV", "v", "vi°", "bVII"]);
  assert.equal(plain(scaleChords("A", "harmonicMinor"))[2].numeral, "bIII+");
});

test("scaleChords: scales without 7 notes have no bar", () => {
  const { scaleChords } = loadLyre();
  assert.equal(scaleChords("C", "majorPentatonic"), null);
  assert.equal(scaleChords("C", "nonsense"), null);
});

test("fifthsPick: the outer ring is a major key, the inner ring the minor key, first chord is I / i", () => {
  const { fifthsPick } = loadLyre();
  assert.deepEqual(plain(fifthsPick(1, "major")), { root: "G", scale: "major", chordRoot: "G", chordQuality: "major" });
  assert.deepEqual(plain(fifthsPick(1, "minor")), { root: "E", scale: "minor", chordRoot: "E", chordQuality: "minor" });
  assert.deepEqual(plain(fifthsPick(7, "major")), { root: "Db", scale: "major", chordRoot: "Db", chordQuality: "major" });
});

test("fifthsPick: every wedge is a valid root, and each minor wedge is the relative minor of the major beside it", () => {
  const { fifthsPick, ROOT_OPTIONS } = loadLyre();
  const pc = n => { const i = n.length > 1 ? (n[1] === "#" ? 1 : -1) : 0; return ({C:0,D:2,E:4,F:5,G:7,A:9,B:11})[n[0]] + i; };
  for (let i = 0; i < 12; i++) {
    const maj = fifthsPick(i, "major"), min = fifthsPick(i, "minor");
    assert.ok(ROOT_OPTIONS.includes(maj.root) && ROOT_OPTIONS.includes(min.root));
    assert.equal(((pc(min.root) - pc(maj.root) + 3) % 12 + 12) % 12, 0);
  }
});
