const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { loadLyre, plain } = require("./helpers/load-lyre.js");

const sigText = sig => {
  const order = ["B", "E", "A", "D", "G", "C", "F"], sharps = ["F", "C", "G", "D", "A", "E", "B"];
  const a = sig.accidentals;
  return [...order.filter(l => a[l] < 0).map(l => l + "b"), ...sharps.filter(l => a[l] > 0).map(l => l + "#")].join(" ");
};
const {
  parseSongText, parseMelodyVoiceLine, parsePercussionVoiceLine, readStructureNotes, setStructureNotes,
  parseKeySignature, abbreviateSectionName, resolveStructureEntry, occurrenceIndexForTag, structureOccurrences, sectionAbbreviationWarnings,
  expandNotationRepeats, notationBarCount, notationPlayedBars, notationPlayPlan,
  isSetlistBlock, parseSetlistText,
  SONG_TEXTS, fixBarSpacing, findGluedBars, highlightSongText, setNotesInRawText, splitLyricSegments, lyricLineShape, fitLyricFragments, parseSongHeaderTitleArtist, looksMarkdownMangled,
} = loadLyre();

test("basic chart: sections, bars, and beat count parse", () => {
  const song = parseSongText(`Title: Test\nArtist: Me\nBeats: 4\n\nVerse:\nCmaj7 | Dm7 G7 | Em7 | Em7`);
  assert.equal(song.title, "Test");
  assert.equal(song.beatsPerMeasure, 4);
  assert.equal(song.sections.length, 1);
  assert.equal(song.sections[0].rows[0].measures.length, 4);
});

test("% repeats the previous bar, %N repeats its last N chords", () => {
  const song = parseSongText(`Title: T\nArtist: A\n\nV:\nCmaj7 Dm7 Em7@3 | %`);
  const measures = song.sections[0].rows[0].measures;
  assert.equal(measures.length, 2);
  assert.deepEqual(measures[1].map(e => e.root), measures[0].map(e => e.root));
});

test("|: :|xN on a chart row sets its playback repeat count without duplicating it", () => {
  const song = parseSongText(`Title: T\nArtist: A\n\nV:\n|: Cmaj7 | Dm7 :|x4`);
  assert.equal(song.sections[0].rows[0].repeatCount, 4);
  assert.equal(song.sections[0].rows[0].measures.length, 2); // still just the 2 written bars
});

test("N.C. is a silent one-bar rest", () => {
  const song = parseSongText(`Title: T\nArtist: A\n\nV:\nN.C.`);
  assert.equal(song.sections[0].rows[0].measures[0][0].rest, true);
});

test("a chord can pin to an exact beat and 16th subdivision", () => {
  const song = parseSongText(`Title: T\nArtist: A\n\nV:\nCmaj7 A7@3.4`);
  const bar = song.sections[0].rows[0].measures[0];
  const pinned = bar.find(e => e.root === "A");
  assert.ok(pinned, "expected an A-rooted event in the bar");
  assert.equal(pinned.beat, 3);
  assert.equal(pinned.sixteenth, 4);
});

test("resolveStructureEntry disambiguates repeated sections by abbreviation+number", () => {
  const sections = [
    { name: "Bridge", abbr: undefined }, { name: "Bridge", abbr: undefined },
  ];
  assert.deepEqual(plain(resolveStructureEntry("B1", sections)), { name: "Bridge", label: "B1" });
  assert.deepEqual(plain(resolveStructureEntry("B2", sections)), { name: "Bridge", label: "B2" });
  assert.deepEqual(plain(resolveStructureEntry("Bridge", sections)), { name: "Bridge", label: null });
  assert.ok(resolveStructureEntry("Nonexistent", sections).error);
});

test("abbreviateSectionName takes initials of each word", () => {
  assert.equal(abbreviateSectionName("Rhythm Tricks"), "RT");
  assert.equal(abbreviateSectionName("Intro"), "I");
});

test("parseKeySignature accepts major and minor spellings, rejects nonsense", () => {
  assert.equal(sigText(parseKeySignature("Eb")), "Bb Eb Ab");
  assert.equal(sigText(parseKeySignature("F#")), "F# C# G# D# A# E#");
  assert.equal(sigText(parseKeySignature("Cm")), "Bb Eb Ab"); // relative minor of Eb major
  assert.equal(sigText(parseKeySignature("C minor")), "Bb Eb Ab");
  assert.equal(sigText(parseKeySignature("C aeolian")), "Bb Eb Ab");
  assert.equal(sigText(parseKeySignature("C ionian")), "");
  assert.ok(parseKeySignature("H").error);
});

test("parseKeySignature gives the same signature as the circle of fifths for every major and minor key", () => {
  // The old hand-written tables: signed count, +sharps / -flats.
  const MAJOR_KEY_SIGNATURES = { C: 0, G: 1, D: 2, A: 3, E: 4, B: 5, "F#": 6, "C#": 7, F: -1, Bb: -2, Eb: -3, Ab: -4, Db: -5, Gb: -6, Cb: -7 };
  const MINOR_KEY_SIGNATURES = { A: 0, E: 1, B: 2, "F#": 3, "C#": 4, "G#": 5, "D#": 6, "A#": 7, D: -1, G: -2, C: -3, F: -4, Bb: -5, Eb: -6, Ab: -7 };
  for (const [table, suffix] of [[MAJOR_KEY_SIGNATURES, ""], [MINOR_KEY_SIGNATURES, "m"]]) {
    for (const [key, count] of Object.entries(table)) {
      const acc = parseKeySignature(key + suffix).accidentals;
      const sum = Object.values(acc).reduce((a, v) => a + v, 0);
      assert.equal(sum, count, `${key}${suffix}`);
      assert.equal(Object.keys(acc).length, Math.abs(count), `${key}${suffix}`);
    }
  }
});

test("parseKeySignature spells a signature from a scale name", () => {
  assert.equal(sigText(parseKeySignature("D dorian")), "");                // the notes of C major
  assert.equal(sigText(parseKeySignature("E byzantine")), "G# D#");        // E F G# A B C D#
  assert.equal(sigText(parseKeySignature("e Harmonic Minor")), "F# D#");   // E F# G A B C D#
  assert.equal(sigText(parseKeySignature("C minorPentatonic")), "Bb Eb");  // 5 notes
  assert.equal(sigText(parseKeySignature("C whole tone")), "F# G# A#");    // 6 notes
  assert.equal(sigText(parseKeySignature("C hungarian major")), "Bb F# D#"); // flats first, then sharps
  const r = parseKeySignature("E byzantine");
  assert.equal(r.tonic, "E");
  assert.equal(r.scale, "byzantine");
});

test("parseKeySignature leaves out a letter the scale uses with two accidentals", () => {
  assert.equal(sigText(parseKeySignature("C blues")), "Bb Eb");            // C Eb F Gb G Bb: Gb and G conflict
  assert.equal(sigText(parseKeySignature("C diminished whole-half")), "Eb Gb"); // 8 notes, A and Ab conflict
  assert.equal(sigText(parseKeySignature("C chromatic")), "");
});

test("parseKeySignature: a tonic needing a double accidental gets no signature and a warning", () => {
  const r = parseKeySignature("G# major");
  assert.equal(sigText(r), "");
  assert.match(r.warning, /double accidental/);
  assert.ok(!parseKeySignature("C dorian").warning);
  const song = parseSongText("Title: T\nBeats: 4\n\nBlk:\n-[Key] G# major\n-[Notation] G#4@1\n");
  assert.match(song.warnings.join("\n"), /G# major.*double accidental/);
});

test("-[Key] takes a tonic and scale name", () => {
  const song = parseSongText("Title: T\nBeats: 4\n\nBlk:\n-[Key] E byzantine\n-[Notation] E4@1 G#4@2\n");
  assert.deepEqual(plain(song.warnings), []);
  const ks = song.notationBlocks[0].keySignature;
  assert.deepEqual(plain(ks), { accidentals: { G: 1, D: 1 }, tonic: "E", scale: "byzantine" });
});

test("\"|\" bars don't swallow the rest between two DIFFERENT legato groups (regression, 2026-09-24)", () => {
  // The exact Cuban Son montuno bars that surfaced the original bug: the
  // last note of one bar's (...) group was tying straight into the first
  // note of the next bar's (...) group, eating the rest that belonged
  // between them. (Originally reproduced with absolute @measure.beat.16th
  // pins before the "|"-relative grammar existed; same two bars, same bug.)
  const line = "([G3,G4]@1.1 [C4,Eb4]@2.1 [Ab3,Ab4]@2.3 [C4,Eb4]@3.3 [G3,G4]@4.3) | ([C4,Eb4]@1.3 [Ab3,Ab4]@2.3 [Ab3,Ab4]@3.1 [C4,Eb4]@4)";
  const result = parseMelodyVoiceLine(line, 4);
  assert.ok(!result.error, result.error);
  const rests = result.events.filter(e => !e.pitches && !e.chordSymbol);
  assert.equal(rests.length, 2, "expected a 16th rest + an 8th rest filling the barline gap");
  assert.deepEqual(plain(rests.map(r => r.dur)).sort((a, b) => a - b), [1, 2]);
  // Every event's duration must still tile the two bars exactly (no
  // overlap, no unaccounted gap).
  const totalDur = result.events.reduce((sum, e) => sum + e.dur, 0);
  assert.equal(totalDur, 4 * 4 * 2); // beatsPerMeasure(4) * 4 sixteenths/beat * 2 bars
});

test("legato groups: an interior note still fully stretches to meet the next", () => {
  const result = parseMelodyVoiceLine("(C4@1 E4@2 G4@3)", 4);
  assert.ok(!result.error, result.error);
  // C4 (pos 0) reaches exactly to E4's start (pos 4), and E4 to G4's start
  // (pos 8) — no rest at either interior transition. G4 itself (the note
  // that closes the group) correctly does NOT stretch past it: it keeps its
  // own quarter-note default and a trailing rest fills the rest of the
  // measure, same as any ordinary non-legato note would.
  assert.equal(result.events[0].dur, 4); // C4 -> E4
  assert.equal(result.events[1].dur, 4); // E4 -> G4
  assert.equal(result.events[2].dur, 4); // G4's own default, not stretched
  assert.equal(result.events.length, 4);
  // A rest event carries neither `pitches` nor `chordSymbol` — that absence
  // IS how the renderer (views.js) recognizes a rest, there's no separate flag.
  assert.ok(!result.events[3].pitches && !result.events[3].chordSymbol);
});

test("a lone single-note \"(A)\" group doesn't stretch past itself", () => {
  const result = parseMelodyVoiceLine("(C4@1) G4@3", 4);
  assert.ok(!result.error, result.error);
  // C4 has its own default (quarter-note) duration, capped at reaching G4 —
  // since G4 starts 8 sixteenths later, there's a gap that must be rest-filled.
  const rests = result.events.filter(e => !e.pitches);
  assert.ok(rests.length > 0, "expected a rest between the lone legato note and the next note");
});

test("held notes (dash-chained same pitch) merge into one longer note", () => {
  const result = parseMelodyVoiceLine("C4@1-C4@3", 4);
  assert.ok(!result.error, result.error);
  const sounding = result.events.filter(e => e.pitches);
  assert.equal(sounding.length, 1, "a dash-chained repeat of the same pitch should be one held note, not two attacks");
});

test("\"|\" bars in a melody voice are independent: nothing can carry across one", () => {
  // An unclosed "(" at the end of a bar is an error, not silently carried
  // into the next bar's own (fresh) legato state.
  const unclosed = parseMelodyVoiceLine("(C4@1 E4@2 | G4@1)", 4);
  assert.ok(unclosed.error, "an unclosed legato group should error, not silently close in the next bar");

  // A position beyond the bar's own length is an error too (only possible
  // to detect now that a bar's own extent is explicit via "|").
  const overflow = parseMelodyVoiceLine("C4@1 D4@2 E4@3 F4@4 G4", 4);
  assert.ok(overflow.error, "content spilling past the bar's own end should be rejected");
});

test("melody voice: out-of-range beat is rejected", () => {
  const result = parseMelodyVoiceLine("C4@9", 4);
  assert.ok(result.error, "beat 9 in a 4-beat measure should be rejected");
});

test("a rhythm-only line + a pitch-only line zip together into one voice", () => {
  // Same shape real content uses (Cuban Son pairs its notation blocks
  // with a "Chords:" section) — a notation block alone would parse fine
  // too (see "notation-only songs parse without a chord section" below).
  const song = parseSongText(`Title: T\nArtist: A\nBeats: 4\n\nMontuno:\n-[Rhythm] (@1.1 @2.1) | (@3 @4)\n-[Notation] [C4,E4] [D4,F4] G4 A4\n\nChords:\nC | G`);
  assert.ok(!song.error, song.error);
  const voice = song.notationBlocks[0].voices[0];
  const sounding = voice.filter(e => e.pitches);
  assert.equal(sounding.length, 4);
  assert.deepEqual(plain(sounding.map(e => e.pitches.map(p => p.letter))), [["C", "E"], ["D", "F"], ["G"], ["A"]]);
});

test("rhythm/pitch line pairing errors on a slot-count mismatch, either direction", () => {
  const tooFewPitches = parseSongText(`Title: T\nArtist: A\nBeats: 4\n\nM:\n-[Rhythm] @1 @2 @3\n-[Notation] C4 D4\n\nChords:\nC`);
  assert.ok(tooFewPitches.error);
  const tooManyPitches = parseSongText(`Title: T\nArtist: A\nBeats: 4\n\nM:\n-[Rhythm] @1 @2\n-[Notation] C4 D4 E4\n\nChords:\nC`);
  assert.ok(tooManyPitches.error);
});

test("percussion voice: \"|\" bars, bar-relative pins, gaps become rests, out-of-range beats error", () => {
  const result = parsePercussionVoiceLine("1 3 | 2.3", 4);
  assert.ok(!result.error, result.error);
  assert.ok(result.events.some(e => !e.hit), "expected at least one rest filling the gap");
  // "2.3" in bar 2 (barIdx 1) = beat2, 16th3 -> local pos (2-1)*4+(3-1)=6, absolute 16+6=22.
  assert.ok(result.events.some(e => e.hit && e.pos === 22), "expected bar 2's hit at its bar-relative position");

  const bad = parsePercussionVoiceLine("9", 4);
  assert.ok(bad.error, "beat 9 in a 4-beat measure should be rejected");
});

test("every built-in song (tutorial + seed progressions) parses cleanly, chart and notation alike", () => {
  for (const [key, text] of Object.entries(SONG_TEXTS)) {
    const song = parseSongText(text);
    assert.ok(!song.error, `${key}: ${song.error}`);
    assert.deepEqual(plain(song.warnings), [], `${key}: should use the tagged notation grammar`);
    for (const block of song.notationBlocks || []) {
      for (const voice of block.voices) {
        assert.ok(Array.isArray(voice.events) || Array.isArray(voice), `${key}/${block.name}: a voice failed to parse`);
      }
    }
  }
});

test("songs-data.txt (real saved content, incl. Cuban Son's rhythm/pitch-split montuno) parses cleanly", () => {
  const text = fs.readFileSync(path.join(__dirname, "..", "songs-data.txt"), "utf8");
  const blocks = text.split(/\n---\n/).filter(b => b.trim());
  assert.ok(blocks.length >= 2, "expected multiple \\n---\\n-separated songs in songs-data.txt");
  for (const block of blocks) {
    if (isSetlistBlock(block)) { // ADR 0028: a set parses by its own grammar and is not a song
      const set = parseSetlistText(block);
      assert.ok(!set.error, set.error);
      assert.deepEqual(plain(set.warnings), [], `${set.name}: ${set.warnings.join(" | ")}`);
      continue;
    }
    const title = (/^Title:\s*(.+)$/m.exec(block) || [, "(untitled)"])[1];
    const song = parseSongText(block);
    assert.ok(!song.error, `${title}: ${song.error}`);
    assert.equal(song.warnings.length, 0, `${title}: parse warnings: ${song.warnings.join(" | ")}`);
  }
});

test("notation-only songs parse without a chord section (no chart, just melody)", () => {
  const song = parseSongText(`Title: T\nArtist: A\nBeats: 4\n\nMelody:\n-[Notation] [C4,E4] [D4,F4] G4 A4`);
  assert.ok(!song.error, song.error);
  assert.equal(song.sections.length, 0);
  assert.equal(song.notationBlocks.length, 1);
  assert.equal(song.originalKey, "C", "falls back to C with no chord to read a key off of");
});

test("a section whose every line starts with \">\" becomes a standalone lyrics block, no chords needed", () => {
  const song = parseSongText(`Title: T\nArtist: A\n\nBridge:\n> words with no chords under them yet\n> more words, same deal`);
  assert.ok(!song.error, song.error);
  assert.equal(song.sections.length, 0);
  assert.equal(song.lyricsBlocks.length, 1);
  assert.equal(song.lyricsBlocks[0].name, "Bridge");
  assert.deepEqual(plain(song.lyricsBlocks[0].lines), [
    ["words with no chords under them yet"],
    ["more words, same deal"],
  ]);
});

test("a standalone lyrics line can use \"|\" to split itself into bars, same as a chord row", () => {
  const song = parseSongText(`Title: T\nArtist: A\n\nBridge:\n> words for bar one | and bar two | and bar three`);
  assert.ok(!song.error, song.error);
  assert.deepEqual(plain(song.lyricsBlocks[0].lines), [
    ["words for bar one", "and bar two", "and bar three"],
  ]);
});

test("a song with no chords, no notation, and no lyrics still errors", () => {
  const song = parseSongText(`Title: T\nArtist: A\n\nVerse:\n`);
  assert.ok(song.error, "expected an empty section to still error");
});

test("Notes: header parses multi-line free text, with blank lines and colons", () => {
  const song = parseSongText(`Title: T\nArtist: A\nNotes: slow down | bridge:\n  watch the G7\n  .\n  Title: not a field\n\nV:\nCmaj7`);
  assert.equal(song.notes, "slow down | bridge:\nwatch the G7\n\nTitle: not a field");
  assert.equal(song.title, "T");
  assert.deepEqual({ ...parseSongHeaderTitleArtist(`Title: T\nArtist: A\nNotes:\n  Title: nope\n\nV:\nC`) }, { title: "T", artist: "A" });
});

test("setNotesInRawText round-trips through parseSongText, replacing old notes", () => {
  const raw = `Title: T\nArtist: A\nBPM: 90\nNotes: old\n  older\n\nV:\nCmaj7 | Dm7`;
  for (const notes of ["new note", "a\n\nb", "  indented\nx", ".\n..", ""]) {
    const out = setNotesInRawText(raw, notes);
    const song = parseSongText(out);
    assert.equal(song.notes, notes);
    assert.equal(song.bpm, 90);
    assert.equal(song.sections[0].rows[0].measures.length, 2);
  }
  assert.equal(parseSongText(raw).notes, "old\nolder");
});

test("looksMarkdownMangled flags markdown-escaped songs files, not clean ones", () => {
  // What Drive's markdown editor turned a songs file into (2026-10-28).
  assert.equal(looksMarkdownMangled("Em7 \\| Am7 \\| F\\#m7 \\[2x\\]"), true);
  assert.equal(looksMarkdownMangled("Title: A\nArtist: B\n\nV:\n|: Em7 | Am7 | F#m7 :|x2\n> la la@1 |"), false);
  for (const text of Object.values(SONG_TEXTS)) assert.equal(looksMarkdownMangled(text), false);
});

test("occurrenceIndexForTag: (V3) is the 3rd verse-type pass, across Verse I / Verse II", () => {
  const seq = ["Verse I", "Verse II", "Chorus", "Verse I", "Verse II", "Chorus", "Verse I", "Chorus"]
    .map(name => ({ name, abbr: name === "Chorus" ? "C" : name === "Verse I" ? "VI" : "VII" }));
  assert.equal(occurrenceIndexForTag("V1", seq), 0);
  assert.equal(occurrenceIndexForTag("V2", seq), 1);
  assert.equal(occurrenceIndexForTag("V3", seq), 3);
  assert.equal(occurrenceIndexForTag("V5", seq), 6);
  assert.equal(occurrenceIndexForTag("V6", seq), -1);
  assert.equal(occurrenceIndexForTag("C2", seq), 5);
  assert.equal(occurrenceIndexForTag("X1", seq), -1);
});

test("structureOccurrences: played order with repeats numbered", () => {
  const song = parseSongText(`Title: T\nStructure: Intro, Verse, Chorus, Verse, Chorus\n\nIntro:\nC | G\n\nVerse:\nC | G\n\nChorus:\nF | G`);
  assert.deepEqual(plain(structureOccurrences(song)), [
    { name: "Intro", label: "I" }, { name: "Verse", label: "V1" }, { name: "Chorus", label: "C1" },
    { name: "Verse", label: "V2" }, { name: "Chorus", label: "C2" },
  ]);
});

test("structureOccurrences: explicit labels keep their pick; no Structure: falls back to written order", () => {
  const withLabels = parseSongText(`Title: T\nStructure: B2, B1\n\nBridge:\nC | G`);
  assert.equal(withLabels.structure.length, 2);
  const plainSong = parseSongText(`Title: T\n\nVerse:\nC | G\n\nChorus:\nF | G`);
  assert.deepEqual(plain(structureOccurrences(plainSong)), [
    { name: "Verse", label: "V" }, { name: "Chorus", label: "C" },
  ]);
});

test("sectionAbbreviationWarnings: Roman-numeral names collide, digit names don't", () => {
  const roman = parseSongText(`Title: T\nArtist: A\n\nVerse I:\nC | G\n\nVerse II:\nF | G`);
  assert.equal(roman.warnings.length, 1);
  assert.match(roman.warnings[0], /"Verse I" and "Verse II" both abbreviate to "VI"/);
  const digits = parseSongText(`Title: T\nArtist: A\n\nVerse 1:\nC | G\n\nVerse 2:\nF | G`);
  assert.deepEqual(plain(digits.warnings), []);
});

test("sectionAbbreviationWarnings: Intro/Interlude collide until a (XYZ) marker separates them", () => {
  const clash = parseSongText(`Title: T\nArtist: A\n\nIntro:\nC | G\n\nInterlude:\nF | G`);
  assert.equal(clash.warnings.length, 1);
  const fixed = parseSongText(`Title: T\nArtist: A\n\nIntro:\nC | G\n\nInterlude:\n(Int)\nF | G`);
  assert.deepEqual(plain(fixed.warnings), []);
});

test("sectionAbbreviationWarnings: explicit (VI)/(VII) markers, as in an existing chart, don't warn; repeats of one name don't either", () => {
  const marked = parseSongText(`Title: T\nArtist: A\nStructure: VI, VII, C, VI\n\nVerse I:\n(VI)\nC | G\n\nVerse II:\n(VII)\nF | G\n\nChorus:\nC | F`);
  assert.deepEqual(plain(marked.warnings), []);
  assert.deepEqual(plain(marked.structure.map(e => e.name)), ["Verse I", "Verse II", "Chorus", "Verse I"]);
  assert.deepEqual(plain(sectionAbbreviationWarnings([{ name: "Verse" }, { name: "Verse" }])), []);
});

// Transposing a song also transposes its notation blocks (issue #8).
const { transposeSong } = loadLyre();
const notationSong = () => parseSongText(`Title: T\nBeats: 4\n\nVerse:\nCmaj7 | Dm7\n\nMontuno:\n-[Key] C\n-[Notation] [Cmaj7]@1 E4@2 r@3 C4@4\n`);
const notePitches = block => block.voices[0].filter(e => e.pitches).map(e => { const p = e.pitches[0]; return `${p.letter}${p.acc === 1 ? "#" : p.acc === -1 ? "b" : ""}${p.octave}`; });

test("transposeSong shifts notation-block pitches, chord labels and key signature", () => {
  const song = notationSong();
  assert.equal(sigText(song.notationBlocks[0].keySignature), "");
  const out = transposeSong(song, 2, true).notationBlocks[0]; // C -> D, sharp spelling
  assert.equal(sigText(out.keySignature), "F# C#");
  assert.equal(out.voices[0].find(e => e.chordSymbol).chordSymbol.root, "D");
  assert.deepEqual(plain(notePitches(out)), ["F#4", "D4"]);
  assert.ok(out.voices[0].some(e => !e.pitches && !e.chordSymbol)); // the rest survives
  // the original song is untouched
  assert.deepEqual(plain(notePitches(song.notationBlocks[0])), ["E4", "C4"]);
});

test("transposeSong moves notation pitches the shortest way, across octaves", () => {
  const out = transposeSong(notationSong(), 11, false).notationBlocks[0]; // "up 11" = down 1
  assert.deepEqual(plain(notePitches(out)), ["Eb4", "B3"]);
  assert.equal(out.voices[0].find(e => e.chordSymbol).chordSymbol.root, "B");
  assert.equal(sigText(out.keySignature), "F# C# G# D# A#"); // B major: 5 sharps
});

test("transposeSong with 0 semitones leaves notation blocks as-is", () => {
  const song = notationSong();
  assert.equal(transposeSong(song, 0, false), song);
});

test("transposeNotationBlock key signature picks flats or sharps by preference", () => {
  const { transposeNotationBlock } = loadLyre();
  const blk = { keySignature: { accidentals: {}, tonic: "C", scale: "major" }, voices: [[]] };
  const tonicOf = (semis, sharp) => transposeNotationBlock(blk, semis, sharp).keySignature;
  assert.equal(sigText(tonicOf(1, false)), "Bb Eb Ab Db Gb"); // Db
  assert.equal(sigText(tonicOf(1, true)), "F# C# G# D# A# E# B#");  // C#
  assert.equal(sigText(tonicOf(6, false)), "Bb Eb Ab Db Gb Cb"); // Gb
  assert.equal(sigText(tonicOf(6, true)), "F# C# G# D# A# E#");  // F#
});

test("transposing a scale-derived key signature re-spells it for the new tonic", () => {
  const { transposeNotationBlock } = loadLyre();
  const ks = parseKeySignature("E byzantine");
  const blk = { keySignature: { accidentals: ks.accidentals, tonic: ks.tonic, scale: ks.scale }, voices: [[]] };
  const up = transposeNotationBlock(blk, 1, false).keySignature; // F byzantine: F Gb A Bb C Db E
  assert.equal(up.tonic, "F");
  assert.equal(sigText(up), "Bb Db Gb");
  const same = transposeNotationBlock(blk, 12, false).keySignature;
  assert.deepEqual(plain(same.accidentals), { G: 1, D: 1 });
  // a minor key whose flat spelling is impossible falls back to the sharp twin
  const cm = { keySignature: { accidentals: parseKeySignature("Cm").accidentals, tonic: "C", scale: "minor" }, voices: [[]] };
  const out = transposeNotationBlock(cm, 1, false).keySignature; // Db minor needs double flats -> C# minor
  assert.equal(out.tonic, "C#");
  assert.equal(sigText(out), "F# C# G# D#");
  // percussion blocks keep what they have
  assert.equal(transposeNotationBlock({ percussion: true, keySignature: blk.keySignature, voices: [[]] }, 1, false).keySignature, blk.keySignature);
});

test("fitMeasureWidth / fitLeadsheetGutter cap leadsheet sizes to the container (#9)", () => {
  const { fitMeasureWidth, fitLeadsheetGutter } = loadLyre();
  assert.equal(fitMeasureWidth(640, 215), 215);   // high BeatWidth on a phone shrinks
  assert.equal(fitMeasureWidth(224, 800), 224);   // roomy: unchanged
  assert.equal(fitMeasureWidth(300, 300), 300);   // exact fit
  assert.equal(fitMeasureWidth(300, 0), 300);     // unmeasured (hidden): leave alone
  assert.equal(fitLeadsheetGutter(160, 343), 85); // at most a quarter
  assert.equal(fitLeadsheetGutter(56, 800), 56);
  assert.equal(fitLeadsheetGutter(56, 0), 56);
});

// A trailing "-" holds a note to the end of its bar (needed for MusicXML import).
test("a trailing '-' holds a note to the barline (half note on 3, whole note)", () => {
  const durs = line => plain(parseMelodyVoiceLine(line, 4).events.filter(e => e.pitches).map(e => [e.pos, e.dur]));
  assert.deepEqual(durs("C4@1 D4@2 E4@3-"), [[0, 4], [4, 4], [8, 8]]);
  assert.deepEqual(durs("C4@1-"), [[0, 16]]);
  assert.deepEqual(durs("C4@1-D4@3- | E4@4.3-"), [[0, 8], [8, 8], [30, 2]]);
});

test("a trailing '-' that isn't a standard note value is still an error", () => {
  assert.ok(parseMelodyVoiceLine("C4@1.2-", 4).error); // 15 sixteenths
});

test("Scales: header parses root + scale, first is the main scale", () => {
  const song = parseSongText(`Title: T\nArtist: A\nScales: C dorian, G altered\n\nV:\nC-7 | F7`);
  assert.deepEqual(plain(song.scales), [{ root: "C", scale: "dorian" }, { root: "G", scale: "altered" }]);
  assert.deepEqual(plain(song.warnings), []);
});

test("Scales: unknown entries warn but don't break the song; absent means none", () => {
  const song = parseSongText(`Title: T\nArtist: A\nScales: C dorian, G bogus\n\nV:\nC-7`);
  assert.deepEqual(plain(song.scales), [{ root: "C", scale: "dorian" }]);
  assert.equal(song.warnings.length, 1);
  assert.deepEqual(plain(parseSongText(`Title: T\nArtist: A\n\nV:\nC-7`).scales), []);
});

test("transposeSong moves the saved scale roots with the chords", () => {
  const song = parseSongText(`Title: T\nArtist: A\nScales: C dorian, G altered\n\nV:\nC-7`);
  const out = transposeSong(song, 2, false);
  assert.deepEqual(plain(out.scales), [{ root: "D", scale: "dorian" }, { root: "A", scale: "altered" }]);
});

// ---- Notation line tags: [Notes] / [Chords] / [Rhythm], "[Chords] auto" ----
const blockOf = body => parseSongText(`Title: T\nBeats: 4\n\nBlk:\n${body}\n`);
const labels = voice => Array.from(voice.filter(e => e.chordSymbol).map(e => `${e.pos}:${e.chordSymbol.root}`));

test("[Chords] takes bare chord names, same events as the bracketed form", () => {
  const tagged = blockOf("-[Chords] C | G@3").notationBlocks[0].voices[0];
  assert.deepEqual(labels(tagged), ["0:C", "24:G"]);
  assert.ok(tagged.every(e => e.chordSymbol), "label-only voice: no filler rests");
  const bracketed = blockOf("-[Chords] [C] | [G]@3").notationBlocks[0].voices[0];
  assert.deepEqual(labels(bracketed), ["0:C", "24:G"]);
});

test("[Chords] accepts minor/7th/sharp names and a dash-minor like C-7", () => {
  const v = blockOf("-[Chords] Am7 F#m | C-7").notationBlocks[0].voices[0];
  assert.deepEqual(labels(v), ["0:A", "8:F#", "16:C"]);
});

test("tags are case-insensitive and need no space before the line", () => {
  const v = blockOf("-[chords]C | G").notationBlocks[0].voices[0];
  assert.deepEqual(labels(v), ["0:C", "16:G"]);
});

test("a bad chord name under [Chords] is an error", () => {
  assert.ok(blockOf("-[Chords] Hx | G").error);
});

test("[Rhythm] is shared by every pitch line below it", () => {
  const song = blockOf("-[Rhythm] (@1 @2 @3) | (@1 @3)\n-[Notation] C4 E4 G4 C5 E4\n-[Notation] E4 G4 B4 E5 G4");
  const [v1, v2] = song.notationBlocks[0].voices;
  assert.deepEqual(plain(v1.filter(e => e.pitches).map(e => e.pos)), [0, 4, 8, 16, 24]);
  assert.deepEqual(plain(v2.filter(e => e.pitches).map(e => e.pos)), [0, 4, 8, 16, 24]);
});

test("[Rhythm] pin/pitch count mismatch is reported", () => {
  assert.match(blockOf("-[Rhythm] @1 @2\n-[Notation] C4 D4 E4").error, /rhythm line/i);
});

test("a [Rhythm] line with pitches in it is rejected", () => {
  assert.ok(blockOf("-[Rhythm] C4@1\n-[Notation] C4 D4").error);
});

test("a [Rhythm] bar line glued to a pin names the token and the fix", () => {
  const e = blockOf("-[Rhythm] | @1 @2 @2.2 @3 @4| |\n-[Notation] C4 D4 E4 F4 G4").error;
  assert.match(e, /"@4\|" has a bar line stuck to it: write "@4 \|"/);
  assert.match(blockOf("-[Rhythm] |@1 @2\n-[Notation] C4 D4").error, /"\|@1" has a bar line stuck to it: write "\| @1"/);
});

test("other bad [Rhythm] tokens keep the generic message but are named", () => {
  const e = blockOf("-[Rhythm] @1 C4@2\n-[Notation] C4 D4").error;
  assert.match(e, /only position pins/);
  assert.match(e, /"C4@2"/);
});

test("[Chords] auto names chords from the stacked notes, on change only", () => {
  const song = blockOf("-[Notation] [C4,E4,G4]@1 [C4,E4,G4]@3 | [D4,F4,A4]@1\n-[Chords] auto");
  const auto = song.notationBlocks[0].voices[1];
  assert.deepEqual(labels(auto), ["0:C", "16:D"]);
  assert.equal(auto[0].chordSymbol.chord.quality, "major");
  assert.equal(auto[1].chordSymbol.chord.quality, "minor");
});

test("[Chords] auto combines the notes of several voices", () => {
  const song = blockOf("-[Notation] C4@1 D4@3\n-[Notation] E4@1 F4@3\n-[Notation] G3@1 A3@3\n-[Chords] auto");
  const auto = song.notationBlocks[0].voices[3];
  assert.deepEqual(labels(auto), ["0:C", "8:D"]);
  assert.equal(auto[1].chordSymbol.chord.quality, "minor");
});

test("[Chords] auto with a 7th chord and an inversion", () => {
  const song = blockOf("-[Notation] [E3,G3,C4]@1 [B3,D4,F4,G4]@3\n-[Chords] auto");
  const auto = song.notationBlocks[0].voices[1];
  assert.deepEqual(labels(auto), ["0:C", "8:G"]); // C/E -> C; G7/B -> G7
  assert.equal(auto[1].chordSymbol.chord.size, "7th");
});

test("[Chords] auto with nothing recognisable is a clear error", () => {
  assert.match(blockOf("-[Notation] C4@1 D4@2\n-[Chords] auto").error, /auto/);
});

test("auto chords follow transposition", () => {
  const song = blockOf("-[Notation] [C4,E4,G4]@1\n-[Chords] auto");
  const up = transposeSong(song, 2, true).notationBlocks[0].voices[1];
  assert.equal(up[0].chordSymbol.root, "D");
});

// ---- Old forms still render, but warn with what to write instead ----
const warningsOf = text => parseSongText(`Title: T\nBeats: 4\n\nBlk:\n${text}\n`).warnings;

test("fully tagged blocks produce no warnings", () => {
  assert.deepEqual(plain(warningsOf("-[Key] C\n-[Rhythm] (@1 @3)\n-[Notation] C4 E4\n-[Chords] C")), []);
  assert.deepEqual(plain(warningsOf("-[Perc] 1.1 2.3 4 | 2 3")), []);
});

test("an untagged notes line still renders but warns to add [Notes]", () => {
  const song = parseSongText("Title: T\nBeats: 4\n\nBlk:\n- C4@1 D4@2\n");
  assert.equal(song.notationBlocks[0].voices.length, 1);
  assert.equal(song.warnings.length, 1);
  assert.match(song.warnings[0], /"-\[Notation\] C4@1 D4@2"/);
});

test("an untagged bracketed chord line warns to use [Chords] without brackets", () => {
  const w = warningsOf("-[Notation] C4@1\n- [C] | [G]");
  assert.equal(w.length, 1);
  assert.match(w[0], /-\[Chords\] C \| G/);
});

test("untagged rhythm pair and percussion line each warn with the right tag", () => {
  assert.match(warningsOf("- (@1 @2)\n- C4 D4")[0], /\[Rhythm\]/);
  assert.match(warningsOf("- 1.1 2.3 4")[0], /\[Perc\]/);
});

test("a standalone Key: line still works but warns to use -[Key]", () => {
  const song = parseSongText("Title: T\nBeats: 4\n\nBlk:\nKey: Ab\n-[Notation] Ab4@1\n");
  assert.equal(sigText(song.notationBlocks[0].keySignature), "Bb Eb Ab Db");
  assert.match(song.warnings[0], /-\[Key\] Ab/);
});

test("-[Key] sets the block key signature", () => {
  const b = blockOf("-[Key] Ab\n-[Notation] Ab4@1 C5@2").notationBlocks[0];
  assert.equal(sigText(b.keySignature), "Bb Eb Ab Db");
  assert.equal(b.voices.length, 1); // the key line is not a voice
});

test("-[Key] errors: unknown key, missing name, or set twice", () => {
  assert.ok(blockOf("-[Key] H\n-[Notation] C4@1").error);
  assert.ok(blockOf("-[Key]\n-[Notation] C4@1").error);
  assert.ok(parseSongText("Title: T\nBeats: 4\n\nBlk:\nKey: C\n-[Key] G\n-[Notation] C4@1\n").error);
});

// ---- Repeat signs in notation blocks (ADR 0009) ----
const repeatsOf = body => {
  const song = blockOf(body);
  return song.error ? song : plain(song.notationBlocks[0].repeats);
};
const playedPositions = (body, voice = 0) => {
  const block = blockOf(body).notationBlocks[0];
  const { voices, endPos } = expandNotationRepeats(block, 4);
  return { pos: plain(voices[voice].filter(e => e.pitches).map(e => e.pos)), endPos };
};

test("|: and :|x3 record one repeat span; voices stay as written", () => {
  const block = blockOf("-[Notation] |: C4@1 | E4@1 :|x3 | G4@1").notationBlocks[0];
  assert.deepEqual(plain(block.repeats), [{ from: 0, to: 2, times: 3 }]);
  assert.equal(block.voices[0].filter(e => e.pitches).length, 3, "3 written notes, not 7");
});

test("a block without signs has repeats: []", () => {
  assert.deepEqual(repeatsOf("-[Notation] C4@1 | E4@1"), []);
});

test("the default count is 2 plays, and :|: closes one repeat and opens the next", () => {
  assert.deepEqual(repeatsOf("-[Notation] |: C4@1 :|: E4@1 :|x4"), [{ from: 0, to: 1, times: 2 }, { from: 1, to: 2, times: 4 }]);
});

test("a :| with no |: repeats from the first bar", () => {
  assert.deepEqual(repeatsOf("-[Notation] C4@1 | E4@1 :|"), [{ from: 0, to: 2, times: 2 }]);
});

test("the signs sit on the [Rhythm] line and the pitch line lists notes once per written bar", () => {
  const body = "-[Rhythm] |: @1 @3 | @1 :|x2 | @1\n-[Notation] C4 D4 E4 G4";
  assert.deepEqual(repeatsOf(body), [{ from: 0, to: 2, times: 2 }]);
  assert.deepEqual(playedPositions(body), { pos: [0, 8, 16, 32, 40, 48, 64], endPos: 80 });
});

test("signs on the untagged rhythm line of a rhythm/pitch pair work too", () => {
  assert.deepEqual(repeatsOf("-|: @1 @3 :|x2\n-C4 D4").error, undefined);
});

test("a pitch-only line can't carry signs", () => {
  assert.match(repeatsOf("-[Rhythm] @1 @2\n-[Notation] |: C4 D4 :|").error, /pitch line has no bars/);
});

test("chord and percussion lines take signs too", () => {
  assert.deepEqual(repeatsOf("-[Chords] |: C | G :|x3"), [{ from: 0, to: 2, times: 3 }]);
  assert.deepEqual(repeatsOf("-[Perc] |: 1 3 | 2 :|x3"), [{ from: 0, to: 2, times: 3 }]);
});

test("other voices follow the signs; an unmarked line is repeated with the rest", () => {
  const body = "-[Notation] |: C4@1 | E4@1 :|\n-[Notation] G4@1 | A4@1";
  assert.deepEqual(playedPositions(body, 1).pos, [0, 16, 32, 48]);
});

test("two lines whose signs differ are an error", () => {
  assert.match(repeatsOf("-[Notation] |: C4@1 | E4@1 :|\n-[Notation] |: C4@1 :| E4@1").error, /disagree/);
});

test("unclosed, nested, empty, and bad-count repeats are errors", () => {
  assert.match(repeatsOf("-[Notation] |: C4@1 | E4@1").error, /never closed/);
  assert.match(repeatsOf("-[Notation] |: C4@1 |: E4@1 :| :|").error, /nested/);
  assert.match(repeatsOf("-[Notation] C4@1 |: :|").error, /no bars/);
  assert.match(repeatsOf("-[Notation] |: C4@1 :|x1").error, /2 to 32/);
  assert.match(repeatsOf("-[Notation] |: C4@1 :|x99").error, /2 to 32/);
});

test("a repeat in the middle shifts what follows it; notes before it are untouched", () => {
  const body = "-[Notation] C4@1 | |: E4@1 | G4@1 :|x3 | A4@1";
  assert.deepEqual(playedPositions(body), { pos: [0, 16, 32, 48, 64, 80, 96, 112], endPos: 128 });
});

test("expandNotationRepeats leaves a block with no repeats alone", () => {
  const block = blockOf("-[Notation] C4@1 | E4@1").notationBlocks[0];
  const { voices, endPos } = expandNotationRepeats(block, 4);
  assert.equal(voices, block.voices);
  assert.equal(endPos, 32);
});

test("transposeSong keeps the repeats", () => {
  const song = blockOf("-[Notation] |: C4@1 | E4@1 :|x2");
  assert.deepEqual(plain(transposeSong(song, 2, true).notationBlocks[0].repeats), [{ from: 0, to: 2, times: 2 }]);
});

// ---- Continuation lines: an indented line continues the "-" line above ----
test("an indented line continues the line above, even mid-bar", () => {
  const whole = blockOf("-[Notation] (C4 D4) | (E4 F4) | G4@1");
  const split = blockOf("-[Notation] (C4 D4) | (E4\n    F4) | G4@1");
  assert.deepEqual(plain(split.warnings), []);
  assert.deepEqual(plain(split.notationBlocks[0].voices), plain(whole.notationBlocks[0].voices));
});

test("a tag on the first line applies to every continuation line", () => {
  const v = blockOf("-[Chords] C | G\n  | Am7 | F").notationBlocks[0].voices[0];
  assert.deepEqual(labels(v), ["0:C", "16:G", "32:A", "48:F"]);
});

test("continuations work with a [Rhythm] line and its pitch line", () => {
  const whole = blockOf("-[Rhythm] @1 @2 | @1 @3\n-[Notation] C4 D4 | E4 F4").notationBlocks[0].voices[0];
  const split = blockOf("-[Rhythm] @1 @2\n   | @1 @3\n-[Notation] C4 D4\n   | E4 F4");
  assert.deepEqual(plain(split.warnings), []);
  assert.deepEqual(plain(split.notationBlocks[0].voices[0]), plain(whole));
});

test("a blank line or a new '-' line ends a continuation", () => {
  const two = blockOf("-[Notation] C4 | D4\n-[Notation] E4 | F4\n  | G4").notationBlocks[0].voices;
  const ref = blockOf("-[Notation] C4 | D4\n-[Notation] E4 | F4 | G4").notationBlocks[0].voices;
  assert.equal(two.length, 2);
  assert.deepEqual(plain(two), plain(ref), "continuation went to the second line only");
});

test("an indented line with nothing to continue warns", () => {
  const song = blockOf("-[Notation] C4 | D4\n\n  | E4");
  assert.equal(song.warnings.length, 1);
  assert.match(song.warnings[0], /continues nothing/);
});

test("indented chart lines outside notation blocks don't warn", () => {
  const song = parseSongText("Title: T\nBeats: 4\n\nV:\n  C | G\n  Am | F");
  assert.deepEqual(plain(song.warnings), []);
});

test("a repeat can span indented continuation lines", () => {
  const wrapped = repeatsOf("-[Notation] |: C4@1 | E4@1\n  | G4@1 :|x3 | A4@1");
  const oneLine = repeatsOf("-[Notation] |: C4@1 | E4@1 | G4@1 :|x3 | A4@1");
  assert.deepEqual(wrapped, [{ from: 0, to: 3, times: 3 }]);
  assert.deepEqual(wrapped, oneLine);
  assert.deepEqual(playedPositions("-[Notation] |: C4@1 | E4@1\n  | G4@1 :|x3 | A4@1"), playedPositions("-[Notation] |: C4@1 | E4@1 | G4@1 :|x3 | A4@1"));
});

// ---- ADR 0012: a -[Chords] line in a notation block also fills the chart ----
const chartOf = body => parseSongText("Title: T\nArtist: A\nBeats: 4\n\n" + body);
const beatsOf = row => row.measures.map(m => m.map(e => `${e.root}${e.beat}.${e.sixteenth}`));

test("chords feed the chart: same rows as the same text in a chart section", () => {
  const both = chartOf("Intro:\n-[Chords] | Dm F@1.4 | F G@2 Dm7@3 |\n-[Notation] C4@1");
  const plainChart = chartOf("Intro:\n| Dm F@1.4 | F G@2 Dm7@3 |");
  assert.equal(both.sections.length, 1);
  assert.equal(both.sections[0].name, "Intro");
  assert.deepEqual(plain(both.sections[0].rows), plain(plainChart.sections[0].rows));
  assert.equal(both.notationBlocks.length, 1);
  assert.deepEqual(plain(both.warnings), []);
});

test("unpinned chords spread evenly in the chart row", () => {
  const s = chartOf("Intro:\n-[Chords] | Dm F | G7 |\n-[Notation] C4@1");
  assert.deepEqual(plain(beatsOf(s.sections[0].rows[0])), [["D1.1", "F3.1"], ["G1.1"]]);
});

test("a bracketed chord line feeds the chart too", () => {
  const s = chartOf("Intro:\n-[Chords] [C] | [G]@3\n-[Notation] C4@1");
  assert.deepEqual(plain(beatsOf(s.sections[0].rows[0])), [["C1.1"], ["G3.1"]]);
});

test("a |: :|xN repeat becomes a row repeated N times", () => {
  const s = chartOf("Intro:\n-[Chords] A | |: B | C :|x3 | D\n-[Notation] C4@1 | D4 | E4 | F4");
  assert.deepEqual(plain(s.sections[0].rows.map(r => [r.repeatCount, r.measures.length])), [[1, 1], [3, 2], [1, 1]]);
});

test("transposing moves the chart row too", () => {
  const s = transposeSong(chartOf("Intro:\n-[Chords] C | G\n-[Notation] C4@1"), 2);
  assert.deepEqual(plain(s.sections[0].rows[0].measures.map(m => m[0].root)), ["D", "A"]);
});

test("-[Chords] auto feeds the chart when there is no hand-written line", () => {
  const s = chartOf("Auto:\n-[Rhythm] (@1 @3) | (@1 @3)\n-[Notation] [E4,G4] [F4,A4] [E4,G4] [D4,F4,B4]\n-[Notation] C4 D4 C3 G3\n-[Chords] auto");
  assert.equal(s.sections.length, 1);
  assert.equal(s.sections[0].rows[0].measures.length, 2);
});

test("a same-name chart section warns, and both are kept", () => {
  const s = chartOf("Intro:\n-[Chords] C | G\n-[Notation] C4\n\nIntro:\nC | G");
  assert.equal(s.sections.length, 2);
  assert.equal(s.warnings.filter(w => /written twice/.test(w)).length, 1);
});

test("a notation block with no chords adds no chart section", () => {
  assert.equal(chartOf("Intro:\n-[Notation] C4@1\n\nVerse:\nC | G").sections.length, 1);
});

// ---- ADR 0014: a -[Chords] line has exactly the chart grammar ----
const chordVoice = song => song.notationBlocks[0].voices.find(v => v.every(e => e.chordSymbol));
const labelText = e => e.chordSymbol.nc ? "N.C." : e.chordSymbol.root;

test("staff and chart agree on unpinned multi-chord bars (beats 1 and 3)", () => {
  const s = chartOf("Intro:\n-[Chords] Dm F | G7\n-[Notation] C4@1 | D4@1");
  assert.deepEqual(plain(chordVoice(s).map(e => `${e.pos}:${labelText(e)}`)), ["0:D", "8:F", "16:G"]);
  assert.deepEqual(plain(beatsOf(s.sections[0].rows[0])), [["D1.1", "F3.1"], ["G1.1"]]);
});

test("-[Chords] positions use bar*16 + (beat-1)*4 + (sixteenth-1)", () => {
  const s = chartOf("Intro:\n-[Chords] Dm@2.3 | F@4.2\n-[Notation] C4@1 | D4@1");
  assert.deepEqual(plain(chordVoice(s).map(e => e.pos)), [6, 16 + 13]);
});

test("%, %N and - work in a -[Chords] line, staff and chart", () => {
  const s = chartOf("Intro:\n-[Chords] Dm F | % | G | - | Am Bm | %1\n-[Notation] C4@1");
  const rows = s.sections[0].rows[0].measures;
  assert.equal(rows.length, 6);
  assert.deepEqual(plain(chordVoice(s).map(e => `${e.pos}:${labelText(e)}`)), ["0:D", "8:F", "16:D", "24:F", "32:G", "64:A", "72:B", "80:B"]);
  assert.ok(rows[3][0].hold, "- is a hold in the chart");
});

test("N.C. in a -[Chords] line is a rest in the chart and an N.C. label on the staff", () => {
  const s = chartOf("Intro:\n-[Chords] Dm | N.C. | G\n-[Notation] C4@1");
  assert.equal(s.error, undefined);
  assert.equal(s.sections[0].rows[0].measures[1][0].rest, true);
  assert.deepEqual(plain(chordVoice(s).map(e => `${e.pos}:${labelText(e)}`)), ["0:D", "16:N.C.", "32:G"]);
});

test("a chart with a hold bar draws no new label for it", () => {
  const s = chartOf("Intro:\n-[Chords] Dm | - | G\n-[Notation] C4@1");
  assert.deepEqual(plain(chordVoice(s).map(e => e.pos)), [0, 32]);
});

test("|| starts a new chart row in a -[Chords] line, and bars keep counting", () => {
  const s = chartOf("Intro:\n-[Chords] Dm | G || C | F\n-[Notation] C4@1");
  assert.deepEqual(plain(s.sections[0].rows.map(r => r.measures.length)), [2, 2]);
  assert.deepEqual(plain(chordVoice(s).map(e => e.pos)), [0, 16, 32, 48]);
});

test("|: :|xN on a -[Chords] row: chart and playback agree", () => {
  const signs = chartOf("Intro:\n-[Chords] |: Dm | G :|x3\n-[Notation] C4@1 | D4@1");
  assert.equal(signs.sections[0].rows[0].repeatCount, 3);
  assert.deepEqual(plain(signs.notationBlocks[0].repeats), [{ from: 0, to: 2, times: 3 }]);
  assert.equal(expandNotationRepeats(signs.notationBlocks[0], 4).endPos, 6 * 16);
});

test("ADR 0017: [Nx] on a -[Chords] line is an error that gives the replacement", () => {
  const e = chartOf("Intro:\n-[Chords] Dm | G [3x]\n-[Notation] C4@1 | D4@1").error;
  assert.match(e, /^Notation block "Intro": "\[3x\]" is no longer a repeat: write "\|: \.\.\. :\|x3" around the bars to repeat \("-\[Chords\] Dm \| G \[3x\]" becomes "-\[Chords\] \|: Dm \| G :\|x3"\)\.$/);
});

test("ADR 0017: a || line takes a repeat per row, and a repeat can't cross ||", () => {
  const s = chartOf("Intro:\n-[Chords] |: Dm | G :|x2 || |: C :|x2\n-[Notation] C4@1 | D4@1 | E4@1");
  assert.deepEqual(plain(s.notationBlocks[0].repeats), [{ from: 0, to: 2, times: 2 }, { from: 2, to: 3, times: 2 }]);
  assert.match(chartOf("Intro:\n-[Chords] |: Dm | G || C :|x2\n-[Notation] C4@1 | D4@1 | E4@1").error, /cross a "\|\|" row break/);
});

test("(3) per-bar beat counts are a clear error in a -[Chords] line", () => {
  assert.match(chartOf("Intro:\n-[Chords] Dm | (3) G | C\n-[Notation] C4@1").error, /per-bar beat counts such as \(3\) aren't supported in a -\[Chords\] line yet/);
});

test("an empty bar warns in a -[Chords] line and in a plain chord section", () => {
  const s = chartOf("Intro:\n-[Chords] Dm | | G\n-[Notation] C4@1");
  assert.equal(s.warnings.filter(w => /empty bar/.test(w)).length, 1);
  assert.equal(s.sections[0].rows[0].measures.length, 2);
  const c = chartOf("Verse:\nDm | | G");
  assert.equal(c.warnings.filter(w => /empty bar/.test(w)).length, 1);
  assert.equal(c.sections[0].rows[0].measures.length, 2);
  // leading/trailing bar lines, row breaks and repeat signs are not empty bars
  assert.deepEqual(plain(chartOf("Verse:\n| Dm | G |\n| C || F |").warnings), []);
  assert.deepEqual(plain(chartOf("Intro:\n-[Chords] |: Dm | G :|x2 | C\n-[Notation] C4@1").warnings), []);
});

test("-[Chords] auto still feeds staff and chart as before", () => {
  const s = chartOf("Auto:\n-[Notation] [C4,E4,G4]@1 [C4,E4,G4]@3 | [D4,F4,A4]@1\n-[Chords] auto");
  assert.deepEqual(plain(chordVoice(s).map(e => `${e.pos}:${labelText(e)}`)), ["0:C", "16:D"]);
  assert.equal(s.sections[0].rows[0].measures.length, 2);
});

// ---- Drive: refuse trashed/missing files (see drive.js) ----

const { driveFileProblem, driveNameNotice, DRIVE_CANONICAL_NAME } = loadLyre();

test("driveFileProblem: normal file is fine", () => {
  assert.equal(driveFileProblem(200, { id: "x", name: "songs-data.txt", trashed: false }), null);
  assert.equal(driveFileProblem(200, { id: "x", name: "a.txt" }), null); // trashed field absent
});

test("driveFileProblem: trashed file is refused with the file name in the message", () => {
  const p = driveFileProblem(200, { id: "x", name: "songs-data.md", trashed: true });
  assert.equal(p.code, "trashed");
  assert.equal(p.message, 'Your Drive file "songs-data.md" is in the Trash. Restore it in Drive or pick another file.');
});

test("driveFileProblem: 404/403 means the file is no longer available", () => {
  assert.equal(driveFileProblem(404, null).code, "gone");
  assert.equal(driveFileProblem(403, null).code, "gone");
  assert.equal(driveFileProblem(500, null), null); // other failures are handled by the caller
});

test("driveNameNotice: only for a non-canonical name", () => {
  assert.equal(DRIVE_CANONICAL_NAME, "songs-data.txt");
  assert.equal(driveNameNotice({ name: "songs-data.txt" }), null);
  assert.equal(driveNameNotice(null), null);
  assert.match(driveNameNotice({ name: "songs-data.md" }), /songs-data\.md/);
});

// ---- Bar numbers and play-from-bar ----
const barBlock = body => blockOf(body).notationBlocks[0];
const REPEAT_BARS = "-[Notation] C4@1 | D4@1 | |: E4@1 | F4@1 :|x3 | G4@1";

test("bars are counted as written; a repeated stretch counts once", () => {
  assert.equal(notationBarCount(barBlock(REPEAT_BARS), 4), 5);
  assert.equal(notationBarCount(barBlock("-[Notation] C4@1 | D4@1"), 4), 2);
});

test("played bars map back to the written bar number", () => {
  assert.deepEqual(plain(notationPlayedBars(barBlock(REPEAT_BARS), 4)), [1, 2, 3, 4, 3, 4, 3, 4, 5]);
  assert.deepEqual(plain(notationPlayedBars(barBlock("-[Notation] C4@1 | D4@1"), 4)), [1, 2]);
});

test("played bar count matches the expanded endPos", () => {
  const block = barBlock(REPEAT_BARS);
  assert.equal(notationPlayedBars(block, 4).length * 16, expandNotationRepeats(block, 4).endPos);
});

test("play plan: no start bar plays from the top; offset is that bar's first pass", () => {
  const block = barBlock(REPEAT_BARS);
  assert.equal(notationPlayPlan(block, 4, null).offset, 0);
  assert.equal(notationPlayPlan(block, 4, 99).offset, 0, "out of range starts at the top");
  assert.equal(notationPlayPlan(block, 4, 2).offset, 16);
  assert.equal(notationPlayPlan(block, 4, 5).offset, 8 * 16, "after the repeat: past all 3 passes");
});

test("starting inside a repeat plays that bar, then the repeat's later passes normally", () => {
  const plan = notationPlayPlan(barBlock(REPEAT_BARS), 4, 4);
  assert.equal(plan.offset, 3 * 16, "bar 4's first pass");
  assert.deepEqual(plain(plan.bars.map(b => b.bar)), [4, 3, 4, 3, 4, 5]);
  assert.deepEqual(plain(plan.bars.map(b => b.at)), [0, 16, 32, 48, 64, 80], "relative to the start");
});

test("events kept from the start bar are the expanded music cut at the offset", () => {
  const block = barBlock(REPEAT_BARS);
  const plan = notationPlayPlan(block, 4, 4);
  const kept = expandNotationRepeats(block, 4).voices[0].filter(e => e.pitches && e.pos >= plan.offset).map(e => e.pos - plan.offset);
  assert.deepEqual(plain(kept), [0, 16, 32, 48, 64, 80], "F, E F, E F, G");
});

test("two voices share one bar count (numbers drawn once per block)", () => {
  const block = barBlock("-[Notation] C4@1 | D4@1\n-[Notation] C3@1 | D3@1");
  assert.equal(notationBarCount(block, 4), 2);
});

test("keySignatureMarks: circle-of-fifths sets keep engraved octaves, others sit inside the staff", () => {
  const { keySignatureMarks } = loadLyre();
  const show = key => keySignatureMarks(parseKeySignature(key).accidentals).map(m => m.letter + m.symbol + m.octave).join(" ");
  assert.equal(show("A"), "F♯5 C♯5 G♯5"); // standard: G#5 stays above the staff
  assert.equal(show("Eb"), "B♭4 E♭5 A♭4");
  assert.equal(show("E byzantine"), "G♯4 D♯5"); // G#4 on the 2nd line, D#5
  assert.equal(show("D dorian"), "");
  assert.equal(show("C harmonic minor"), "E♭4 A♭4"); // flats E, A: not the traditional B, E, so in-staff
  assert.equal(keySignatureMarks({ B: -1, F: 1, C: 1 }).map(m => m.letter + m.octave).join(" "), "B4 F4 C5"); // mixed
  // no two marks share a staff position, and all are within E4..F5
  for (const key of ["E byzantine", "A", "B", "Db", "C harmonic minor", "D lydian dominant"]) {
    const pos = keySignatureMarks(parseKeySignature(key).accidentals).map(m => m.octave * 7 + "CDEFGAB".indexOf(m.letter));
    assert.equal(new Set(pos).size, pos.length);
  }
});

// ---- ADR 0015: a sticky ":N" duration on note tokens ----
const durShape = line => {
  const r = parseMelodyVoiceLine(line, 4);
  assert.ok(!r.error, r.error);
  return plain(r.events.map(e => `${e.pos}/${e.dur}${e.pitches ? e.pitches.map(p => p.letter + (p.acc === 1 ? "#" : p.acc === -1 ? "b" : "") + p.octave).join("+") : e.chordSymbol ? "chord" : ""}`));
};
const legacyShape = line => durShape(line);

test(":N duration is sticky: eight 8ths from one suffix equal the pinned legato form", () => {
  assert.deepEqual(durShape("C4:8 D E F G A B C5"), legacyShape("(C4@1 D4@1.3 E4@2 F4@2.3 G4@3 A4@3.3 B4@4 C5@4.3-)"));
});

test(":N covers dotted values, rests and later changes", () => {
  assert.deepEqual(durShape("C4:8. D:16 E:4 F G"), legacyShape("(C4@1 D4@1.4 E4@2 F4@3 G4@4)"));
  assert.deepEqual(durShape("R:4 E4:8 G E:4 D:8 C"), legacyShape("(R@1 E4@2 G4@2.3 E4@3 D4@4 C4@4.3-)"));
});

test(":N persists across bars and bars still restart at beat 1", () => {
  const shape = durShape("C4:8 D E F G A B C5 | D E F G A B C D");
  assert.equal(shape.length, 16);
  assert.equal(shape[8], "16/2D5"); // bar 2 starts at 16 with the same duration
});

test(":N works on chords and chord symbols, and a pin moves position only", () => {
  assert.deepEqual(durShape("[E4,G4]:8 [E,G] [F,A]").slice(0, 3), ["0/2E4+G4", "2/2E4+G4", "4/2F4+A4"]);
  assert.deepEqual(durShape("[C]:2 [G]:2"), ["0/8chord", "8/8chord"]);
  assert.deepEqual(durShape("C4:8@1 D@3 E").slice(0, 4), ["0/2C4", "2/6", "8/2D4", "10/2E4"]);
});

test(":N is not confused with repeat signs", () => {
  const song = parseSongText("Title: T\nBeats: 4\n\nA:\n-[Rhythm] |: (@1 @2 @3 @4) :|x2\n-[Notation] C4 D E F\n\nB:\n-[Notation] |: C4:8 D E F G A B C5 :|x2");
  assert.deepEqual(plain(song.warnings), []);
  assert.equal(song.notationBlocks[1].repeats.length, 1);
  assert.equal(song.notationBlocks[1].voices[0].length, 8);
});

test(":N continues across an indented continuation line and a ':' line isn't zipped onto a [Rhythm] line", () => {
  const song = parseSongText("Title: T\nBeats: 4\n\nA:\n-[Notation] C4:8 D E F G A B C5\n       | D E F G A B C D\n\nB:\n-[Rhythm] (@1 @2)\n-[Notation] C4:4 D E F");
  assert.equal(song.notationBlocks[0].voices[0].length, 16);
  assert.equal(song.notationBlocks[1].voices[0].length, 4);
});

test(":N errors say what is wrong", () => {
  assert.equal(parseMelodyVoiceLine("C4:8t D", 4).error, 'Duration ":8t" in "C4:8t" isn\'t supported — use :1 :2 :4 :8 :16, with an optional "." for dotted (:2. :4. :8.), and it must fit in one bar.');
  assert.match(parseMelodyVoiceLine("C4:1. D", 4).error, /^Duration ":1\."/);
  assert.match(parseMelodyVoiceLine("C4:16. D", 4).error, /^Duration ":16\."/);
  assert.equal(parseMelodyVoiceLine("C4:2@4", 4).error, '"C4:2@4" at beat 4 lasts a half note, which runs past the end of bar 1 (this song has 4 beats per bar).');
  assert.match(parseMelodyVoiceLine("C4:2 D E", 4).error, /lands beyond the end of bar 1/);
  assert.ok(!parseMelodyVoiceLine("C4:2.", 3).error, "a dotted half is a whole 3/4 bar");
});

test(":N notes work beside a -[Chords] line and count bars like any other voice", () => {
  const song = parseSongText("Title: T\nBeats: 4\n\nA:\n-[Chords] C | G\n-[Notation] C4:8 D E F G A B C5 | D E F G A B C D");
  assert.deepEqual(plain(song.warnings), []);
  const block = song.notationBlocks[0];
  assert.equal(block.voices[1].length, 16);
  assert.equal(notationBarCount(block, 4), 2);
  assert.equal(song.sections.length, 1, "the chords line still fills the chart");
});

// ---- ADR 0016: a notation block's ">" lines are lyrics for its chart rows ----
const lyr = row => plain(row.lyrics.map(l => `${l.variant || ""}:${l.text}`));
const blockSong = body => parseSongText(`Title: T\nArtist: A\nBeats: 4\n\n${body}`);

test("block lyrics: '||' splits a verse across chart rows, one segment per row", () => {
  const s = blockSong("Intro:\n-[Chords] C | G || F | C\n-[Notation] C4@1\n> | one | two || three\n> four");
  assert.deepEqual(plain(s.warnings), []);
  assert.equal(s.notationBlocks.length, 1);
  assert.equal(s.lyricsBlocks.length, 0);
  const rows = s.sections[0].rows;
  assert.deepEqual(lyr(rows[0]), [":| one | two", ":four"]);
  assert.deepEqual(lyr(rows[1]), [":three"]);
});

test("block lyrics: (V1)/(V2) tags cover every segment of the line", () => {
  const s = blockSong("Intro:\n-[Chords] C || G\n-[Notation] C4@1\n> (V1) a || b\n> (V2) c || d");
  assert.deepEqual(lyr(s.sections[0].rows[0]), ["V1:a", "V2:c"]);
  assert.deepEqual(lyr(s.sections[0].rows[1]), ["V1:b", "V2:d"]);
});

test("block lyrics: a repeated row takes one segment; repeat signs cut rows", () => {
  const a = blockSong("Intro:\n-[Chords] |: C | G :|x2\n-[Notation] C4@1\n> once");
  assert.equal(a.sections[0].rows[0].repeatCount, 2);
  assert.deepEqual(lyr(a.sections[0].rows[0]), [":once"]);
  const b = blockSong("Intro:\n-[Chords] |: C :|x2 | G\n-[Notation] C4@1\n> first || second");
  assert.deepEqual(plain(b.sections[0].rows.map(r => lyr(r))), [[":first"], [":second"]]);
});

test("block lyrics: pins stay in the text and -[Chords] auto rows take lyrics", () => {
  const s = blockSong("Intro:\n-[Notation] [C4,E4,G4]@1 [D4,F4,A4]@1\n-[Chords] auto\n> | la@1 la@3");
  assert.deepEqual(plain(s.warnings), []);
  assert.deepEqual(lyr(s.sections[0].rows[0]), [":| la@1 la@3"]);
});

test("block lyrics: no -[Chords] line warns and drops the lyrics", () => {
  const s = blockSong("Intro:\n-[Notation] C4@1 | D4@1\n> words");
  assert.deepEqual(plain(s.warnings), [`Notation block "Intro": lyrics need a -[Chords] line to attach to, so its ">" lines are ignored — add "-[Chords] ..." or "-[Chords] auto".`]);
  assert.equal(s.notationBlocks.length, 1);
});

test("block lyrics: more segments than rows warns", () => {
  const s = blockSong("Intro:\n-[Chords] C | G\n-[Notation] C4@1\n> a || b || c");
  assert.deepEqual(plain(s.warnings), [`Notation block "Intro": a ">" lyric line has 3 row segments (split by "||") but the -[Chords] line makes only 1 chart row; the extra segments are ignored.`]);
  assert.deepEqual(lyr(s.sections[0].rows[0]), [":a"]);
});

test("block lyrics: all-'>' sections stay lyrics blocks; chart sections stay charts", () => {
  const s = blockSong("Bridge:\n> just words\n\nVerse:\nC | G\n> chart words");
  assert.equal(s.lyricsBlocks.length, 1);
  assert.deepEqual(lyr(s.sections[0].rows[0]), [":chart words"]);
});

// ---- ADR 0017: one repeat grammar for chart rows and notation blocks ----
const rowSig = r => `${r.measures.length}x${r.repeatCount}`;

test("ADR 0017: |: :|xN around a whole chart line repeats the row; a bare :| is x2", () => {
  const s = chartOf("V:\n|: Em7 | A7 :|x6\nC | G :|");
  assert.deepEqual(plain(s.sections[0].rows.map(rowSig)), ["2x6", "2x2"]);
});

test("ADR 0017: a repeat inside a chart row cuts it into rows; several per line; :|: both closes and opens", () => {
  const a = chartOf("V:\nC | |: F | G :|x3 | Am");
  assert.deepEqual(plain(a.sections[0].rows.map(rowSig)), ["1x1", "2x3", "1x1"]);
  const b = chartOf("V:\n|: C | G :|: F | Am :|x4");
  assert.deepEqual(plain(b.sections[0].rows.map(rowSig)), ["2x2", "2x4"]);
  const c = chartOf("V:\nC | G :| Am | F"); // ":|" with no opener repeats from the first bar
  assert.deepEqual(plain(c.sections[0].rows.map(rowSig)), ["2x2", "2x1"]);
});

test("ADR 0017: % copies the bar written before it, across a repeat sign", () => {
  const s = chartOf("V:\n|: C | G :|x2 | %");
  const rows = s.sections[0].rows;
  assert.equal(rows[1].measures[0][0].root, "G");
});

test("ADR 0017: N.C. can repeat, and a repeat can't cross ||", () => {
  assert.deepEqual(plain(chartOf("V:\n|: N.C. :|x2").sections[0].rows.map(rowSig)), ["1x2"]);
  assert.match(chartOf("V:\n|: C | G || F :|x2").error, /cross a "\|\|" row break/);
  assert.match(chartOf("V:\n|: C | G").error, /never closed/);
});

test("ADR 0017: lyrics follow the last row; a line cut by repeats splits its > lines on ||", () => {
  const plainLine = chartOf("V:\n|: C | G :|x2\n> words");
  assert.deepEqual(plain(plainLine.sections[0].rows[0].lyrics.map(l => l.text)), ["words"]);
  const cut = chartOf("V:\nC | |: F | G :|x2 | Am\n> one || two || three");
  assert.deepEqual(plain(cut.sections[0].rows.map(r => r.lyrics.map(l => l.text))), [["one"], ["two"], ["three"]]);
});

test("ADR 0017: [Nx] is an error naming section and line, lists every one, and keeps other errors", () => {
  const e = chartOf("Verse:\nEm7 | A7 [6x]\n\nChorus:\nC | G [2x]\nzzz | C").error;
  assert.match(e, /Section "Verse": "\[6x\]" is no longer a repeat: write "\|: \.\.\. :\|x6" around the bars to repeat \("Em7 \| A7 \[6x\]" becomes "\|: Em7 \| A7 :\|x6"\)\./);
  assert.match(e, /Section "Chorus": "\[2x\]"/);
  assert.equal(e.split("\n").length, 3); // two [Nx] lines + the other parse error
  assert.match(chartOf("V:\nC | G [2x]").error, /^Section "V": "\[2x\]"/);
});

test("ADR 0017: songs-data.txt has no [Nx] left", () => {
  assert.doesNotMatch(require("node:fs").readFileSync(require("node:path").join(__dirname, "..", "songs-data.txt"), "utf8"), /\[\d+x\]/);
});

// ---- ADR 0018: one lyric grammar ----
const lyricSong = (rows, lyric) => parseSongText(`Title: T\nBeats: 4\n\nV:\n${rows}\n${lyric}`);

test("lyrics: a line with no | and no pins flows, a bar-split line with beat pins parses", () => {
  assert.ok(!lyricSong("C | G | Am | F", "> w1 w2 w3 w4").error);
  const s = lyricSong("C | G | Am | F", "> | w1@1 w2@3.3 | w3 | w4@4 | w5");
  assert.ok(!s.error, s.error);
  assert.deepEqual(plain(s.warnings), []);
});

test("lyrics: a pin in a line with no | is an error that gives the converted line", () => {
  const e = lyricSong("C | G | Am | F", "> w1@1.3 w2 w3@2.1 w4 w5@4.4").error;
  assert.match(e, /has pins but no "\|"/);
  assert.match(e, /Replace with: "\| w1@3 w2 \| w3@1 w4 \| \| w5@4"/);
  assert.match(e, /e\.g\. "\| w1@3 w2 \| w3@1"/);
});

test("lyrics: old unsplit conversion keeps a first @1.1 pickup as its own segment and the 16th", () => {
  const e = lyricSong("C | G", "> lead w1@1.1 w2@2.3.3 w3").error;
  assert.match(e, /Replace with: "lead \| w1@1 \| w2@3\.3 w3"/);
});

test("lyrics: every old line is reported at once, in charts and notation blocks", () => {
  const song = parseSongText(`Title: T\nBeats: 4\n\nV:\nC | G\n> a@1.1 b\n\nIntro:\n-[Chords] C | G\n-[Notation] C4@1\n> c@2.1`);
  assert.equal(song.error.split("\n").length, 2);
  assert.match(song.error, /Section "V"/);
  assert.match(song.error, /Notation block "Intro"/);
});

test("lyrics: a one-bar row with pins uses a trailing |, which is ignored", () => {
  assert.ok(!lyricSong("C", "> | w1@3 w2 |").error);
  assert.deepEqual(plain(splitLyricSegments("w1@3 w2 |")), ["w1@3 w2"]);
  assert.deepEqual(plain(splitLyricSegments("a | b")), ["a", "b"]);
});

test("lyrics: a pin with a measure number inside a split line, and out-of-range pins", () => {
  assert.match(lyricSong("C | G", "> | a@2.3.4 | b").error, /has a measure number/);
  const w = lyricSong("C | G", "> | a@5 | b@2.5").warnings;
  assert.equal(w.length, 2);
  assert.match(w[0], /outside the bar/);
});

test("lyrics: pins in a pickup segment warn", () => {
  const w = lyricSong("C", "> hey@2 | go").warnings;
  assert.match(w.join("\n"), /pickup segment/);
});

test("lyrics: the tutorial song uses only the new grammar", () => {
  const text = fs.readFileSync(path.join(__dirname, "..", "songs-data.txt"), "utf8");
  assert.ok(!/^>.*@\d+\.\d+\.\d+/m.test(text));
});

test("fitLyricFragments: roomy fragments are untouched", () => {
  const r = fitLyricFragments([{ x: 10, w: 40, lastBeat: false }, { x: 100, w: 40, lastBeat: false }], 224);
  assert.deepEqual(plain(r.map(o => [o.left, o.scale, o.right, o.crowded])), [[10, 1, false, false], [100, 1, false, false]]);
});

test("fitLyricFragments: a crowded fragment shrinks to its room, down to the 0.6 floor", () => {
  const r = fitLyricFragments([{ x: 10, w: 120, lastBeat: false }, { x: 90, w: 30, lastBeat: false }], 224);
  assert.ok(Math.abs(r[0].scale - 0.6) < 1e-9 || r[0].scale < 1);
  assert.equal(r[0].scale, Math.max(0.6, (90 - 4 - 10) * 0.97 / 120));
  const tight = fitLyricFragments([{ x: 10, w: 200, lastBeat: false }, { x: 40, w: 30, lastBeat: false }], 224);
  assert.equal(tight[0].scale, 0.6);
  assert.equal(tight[0].crowded, true);
  assert.equal(tight[1].crowded, false);
});

test("fitLyricFragments: a last-beat word that would cross the barline ends at it", () => {
  const r = fitLyricFragments([{ x: 10, w: 40, lastBeat: false }, { x: 180, w: 80, lastBeat: true }], 224);
  assert.equal(r[1].right, true);
  assert.equal(r[1].left, 224 - 4);
  assert.equal(r[1].scale, 1);
  assert.equal(r[0].scale, 1);
  const fits = fitLyricFragments([{ x: 150, w: 40, lastBeat: true }], 224);
  assert.equal(fits[0].right, false);
});

test("fitLyricFragments: the word before a right-aligned one shrinks to leave a gap", () => {
  const r = fitLyricFragments([{ x: 100, w: 90, lastBeat: false }, { x: 180, w: 80, lastBeat: true }], 224);
  // The second starts at 220 - 80 = 140, so the first has 140 - 4 - 100 = 36px.
  assert.equal(r[0].scale, 0.6);
  assert.equal(r[0].crowded, true);
});

test("fitLyricFragments: a lone too-wide unpinned segment shrinks to the bar", () => {
  const r = fitLyricFragments([{ x: 10, w: 400, lastBeat: false }], 224);
  assert.equal(r[0].scale, 0.6);
  const ok = fitLyricFragments([{ x: 10, w: 260, lastBeat: false }], 400);
  assert.equal(ok[0].scale, 1);
});

test("ADR 0023: words before the first | are the pickup; a leading | means there is none", () => {
  assert.deepEqual(plain(lyricLineShape("It's close to | midnight And | dark")), { pickup: "It's close to", bars: ["midnight And", "dark"] });
  assert.deepEqual(plain(lyricLineShape("| It's close to | midnight And")), { pickup: "", bars: ["It's close to", "midnight And"] });
  assert.deepEqual(plain(lyricLineShape("| a | b |")), { pickup: "", bars: ["a", "b"] });
  assert.deepEqual(plain(lyricLineShape("a |")), { pickup: "a", bars: [] });
});

test("ADR 0023: a pickup is not counted against the bars, so a pickup line and a no-pickup line both fit", () => {
  assert.deepEqual(plain(lyricSong("C | G | Am | F", "> hey | b1 | b2 | b3 | b4").warnings), []);
  assert.deepEqual(plain(lyricSong("C | G | Am | F", "> | b1 | b2 | b3 | b4").warnings), []);
});

test("ADR 0023: more segments than bars is the extra-segments warning, not a longer pickup", () => {
  const w = lyricSong("C | G", "> | a | b | c").warnings;
  assert.equal(w.length, 1);
  assert.match(w[0], /3 bar segments but its chord row has 2 bars; the extra segments are ignored/);
  // Words first: one pickup, then two bars, so a third bar segment is extra.
  assert.equal(lyricSong("C | G", "> lead | a | b | c").warnings.length, 1);
});

test("ADR 0023: pins in the pickup warn; pins in bars still work", () => {
  assert.match(lyricSong("C", "> hey@2 | go@3").warnings.join("\n"), /pickup segment/);
  assert.deepEqual(plain(lyricSong("C | G", "> | a@3 | b@2.3").warnings), []);
});

test("ADR 0023: a pickup under a repeated row, and the old unsplit conversion starts with | when it has no pickup", () => {
  const s = lyricSong("|: C | G :|x2 | Am", "> | a || | b");
  assert.ok(!s.error, s.error);
  const e = lyricSong("C | G", "> w1@1.3 w2 w3@2.1").error;
  assert.match(e, /Replace with: "\| w1@3 w2 \| w3@1"/);
});

const slotChart = (lines) => chartOf("V:\n|: G7 | G7 :|x3 | Am | Am\n" + lines.join("\n"));
const passes = (song) => plain(song.sections[0].rows.map(r => r.lyrics.map(l => `${l.variant || ""}${l.pass}:${l.text}`)));

test("ADR 0021: > lines under a chord line cut by repeat signs fill the passes, then the next rows", () => {
  const s = slotChart(["> (V1) a", "> (V1) b", "> (V1) c", "> (V1) d"]);
  assert.deepEqual(plain(s.warnings), []);
  assert.deepEqual(passes(s), [["V10:a", "V11:b", "V12:c"], ["V10:d"]]);
  assert.deepEqual(plain(s.sections[0].rows.map(r => r.repeatCount)), [3, 1]);
});

test("ADR 0021: each verse tag (and no tag) counts its own slots", () => {
  const s = slotChart(["> (V1) a", "> (V2) x", "> (V1) b", "> y", "> z"]);
  assert.deepEqual(plain(s.warnings), []);
  assert.deepEqual(passes(s), [["V10:a", "V20:x", "V11:b", "0:y", "1:z"], []]);
});

test("ADR 0021: || still splits a line into rows; an empty segment starts it on a later row", () => {
  const s = slotChart(["> a || b"]);
  assert.deepEqual(plain(s.warnings), []);
  assert.deepEqual(passes(s), [["0:a"], ["0:b"]]);
  // The empty first segment takes row 1's pass 1 (left blank); "c" is row 2's pass 1.
  const t = slotChart(["> || c"]);
  assert.deepEqual(plain(t.warnings), []);
  assert.deepEqual(passes(t), [[], ["0:c"]]);
  // Row 2 has one slot, so a second line reaching it warns.
  const u = slotChart(["> a || b", "> c || d"]);
  assert.match(u.warnings.join("\n"), /no free pass on row 2 \(it has 1 slot for untagged lines\)/);
});

test("ADR 0021: more lines than slots warns with the slot count and ignores the extra line", () => {
  const s = slotChart(["> (V1) a", "> (V1) b", "> (V1) c", "> (V1) d", "> (V1) e"]);
  assert.equal(s.warnings.length, 1);
  assert.match(s.warnings[0], /no free pass to go on \(the chord line makes 4 slots for \(V1\): row 1 x3, row 2 x1\); the extra line is ignored/);
  assert.deepEqual(passes(s), [["V10:a", "V11:b", "V12:c"], ["V10:d"]]);
});

test("ADR 0021: a line too long for its row says to split with || or write one per pass", () => {
  const w = slotChart(["> | a | b | c"]).warnings;
  assert.equal(w.length, 1);
  assert.match(w[0], /3 bar segments; row 1 has 2 bars\. Split a line into rows with "\|\|", or write one line per pass\./);
});

test("ADR 0021: one whole-line repeat (|: ... :|x4) fills one pass per > line, with pickups of later passes kept", () => {
  const rep = (lines) => chartOf("V:\n|: Ebm7 | Ab7 | Ebm7 | Ab7 :|x4\n" + lines.join("\n"));
  const s = rep(["> (V1) | a | b | c | d", "> (V1) w | e | f | g | h", "> (V1) w | i | j | k | l", "> (V1) w | m | n | o | p"]);
  assert.deepEqual(plain(s.warnings), []);
  assert.equal(s.sections[0].rows.length, 1);
  assert.deepEqual(plain(s.sections[0].rows[0].lyrics.map(l => l.pass)), [0, 1, 2, 3]);
  // A fifth line has no pass left: the extra-line warning still fires.
  const t = rep(["> (V1) a", "> (V1) b", "> (V1) c", "> (V1) d", "> (V1) e"]);
  assert.equal(t.warnings.length, 1);
  assert.match(t.warnings[0], /no free pass to go on \(the chord line makes 4 slots for \(V1\): row 1 x4\)/);
});

test("ADR 0021: a whole-line repeat in a -[Chords] notation block fills passes too, and an unrepeated row is unchanged", () => {
  const b = parseSongText("Title: T\nBeats: 4\n\nV:\n-[Notation] c4 d e f\n-[Chords] |: C | G :|x3\n> a\n> b\n> c");
  const row = b.sections[0].rows[0];
  assert.deepEqual(plain(row.lyrics.map(l => l.pass)), [0, 1, 2]);
  const u = parseSongText("Title: T\nBeats: 4\n\nV:\n-[Notation] c4 d e f\n-[Chords] C | G\n> a\n> b");
  assert.equal(u.sections[0].rows[0].lyrics[0].pass, undefined);
});

test("ADR 0021: a chord line not cut by repeat signs still stacks its > lines under the last row", () => {
  const s = chartOf("V:\nC | G\n> a\n> b\n> c");
  assert.deepEqual(plain(s.sections[0].rows[0].lyrics.map(l => l.text)), ["a", "b", "c"]);
  assert.equal(s.sections[0].rows[0].lyrics[0].pass, undefined);
});

test("ADR 0022: fewer segments than bars warns once, names the blank bars, and is silenced by empty segments", () => {
  const w = lyricSong("C | G | Am | F", "> | a | b | c").warnings;
  assert.equal(w.length, 1);
  assert.match(w[0], /3 bar segments but its chord row has 4 bars; bar 4 has no words\. Add a "\|" where a word splits across a barline, or write an empty segment \("\| \|"\)/);
  assert.match(lyricSong("C | G | Am | F", "> | a | b").warnings[0], /bars 3 to 4 have no words/);
  assert.deepEqual(plain(lyricSong("C | G | Am | F", "> | a | b | | |").warnings), []);
  assert.equal(lyricSong("C | G | Am | F", "> | a | b | c |").warnings.length, 1);
});

test("ADR 0022: equal counts and flowing lines are silent; a trailing | is not a segment", () => {
  assert.deepEqual(plain(lyricSong("C | G", "> | a | b").warnings), []);
  assert.deepEqual(plain(lyricSong("C | G", "> | a | b |").warnings), []);
  assert.deepEqual(plain(lyricSong("C | G", "> just flowing words").warnings), []);
});

test("ADR 0022: a line that starts with words and is one bar short gets the \"start with |\" hint", () => {
  const w = lyricSong("C | G | Am | F", "> 'Cause this is | thriller | night | ever | more").warnings;
  assert.deepEqual(plain(w), []);
  const old = lyricSong("C | G | Am | F", "> 'Cause this is | thriller | night | ever").warnings;
  assert.equal(old.length, 1);
  assert.match(old[0], /If "'Cause this is" is bar 1, start the line with "\|"\./);
});

test("ADR 0022: a pass line (cut chord line) is compared with its own row, and the \"||\" segments each with theirs", () => {
  assert.match(slotChart(["> | a"]).warnings.join("\n"), /1 bar segment but its chord row has 2 bars; bar 2 has no words/);
  assert.deepEqual(plain(slotChart(["> | a | b || | c | d"]).warnings), []);
});

// ---- ADR 0027: [Rhythm] pins carry a sticky :N note length ----
const voiceOf = body => blockOf(body).notationBlocks[0].voices[0].map(e => JSON.stringify(e));
const sameAs = (rhythmBody, notesBody) => assert.deepEqual(voiceOf(rhythmBody), voiceOf(notesBody));

test("[Rhythm] lengths splice onto the pitches like a fused notes line", () => {
  sameAs("-[Rhythm] :8@1 @1.3 @2 | :4@1 @3\n-[Notation] C4 D4 E4 F4 G4", "-[Notation] C4:8@1 D4@1.3 E4@2 | F4:4@1 G4@3");
});

test("a [Rhythm] length is sticky across pins and bars until replaced", () => {
  const v = blockOf("-[Rhythm] :8@1 @1.3 | @1 | :4@1\n-[Notation] C4 D4 E4 F4").notationBlocks[0].voices[0];
  assert.deepEqual(plain(v.filter(e => e.pitches).map(e => e.dur)), [2, 2, 2, 4]);
});

test("before the first :N a [Rhythm] line behaves as before", () => {
  sameAs("-[Rhythm] @1 @2 @3\n-[Notation] C4 D4 E4", "-[Notation] C4@1 D4@2 E4@3");
  assert.deepEqual(plain(blockOf("-[Rhythm] @1 @2 @3\n-[Notation] C4 D4 E4").warnings), []);
});

test("an untagged :N pin line pairs with the pitch line under it", () => {
  const song = blockOf("- :8@1 @1.3\n- C4 D4");
  assert.ok(!song.error);
  sameAs("-[Rhythm] :8@1 @1.3\n-[Notation] C4 D4", "-[Notation] C4:8@1 D4@1.3");
});

test("[Rhythm] lengths work with rests, chords and chord symbols", () => {
  sameAs("-[Rhythm] :8@1 @1.3 @2 @2.3\n-[Notation] [C4,E4] R [Dm7] G4", "-[Notation] [C4,E4]:8@1 R@1.3 [Dm7]@2 G4@2.3");
});

test("a tied chain takes the length and pin on its last link", () => {
  sameAs("-[Rhythm] :8@1.3 @2\n-[Notation] C4-C4 D4", "-[Notation] C4-C4:8@1.3 D4@2");
});

test("a [Rhythm] length inside a legato group still stretches to the next note", () => {
  sameAs("-[Rhythm] (:8@1 @1.3 @2)\n-[Notation] C4 D4 E4", "-[Notation] (C4:8@1 D4@1.3 E4@2)");
});

test("a [Rhythm] length that overruns the bar is the notes-line error", () => {
  assert.match(blockOf("-[Rhythm] :2@4\n-[Notation] C4").error, /runs past the end of bar 1/);
});

test("a bad [Rhythm] length is the notes-line duration error", () => {
  assert.match(blockOf("-[Rhythm] :3@1\n-[Notation] C4").error, /^Duration ":3"/);
});

test("a pitch line with its own :N is not paired and warns, only when the [Rhythm] line has lengths", () => {
  const song = blockOf("-[Rhythm] :8@1 @1.3\n-[Notation] C4:4 D4");
  assert.ok(!song.error);
  assert.deepEqual(plain(song.notationBlocks[0].voices[0].filter(e => e.pitches).map(e => `${e.pos}:${e.dur}`)), ["0:4", "4:4"]);
  assert.match(plain(song.warnings)[0], /this line has its own :N, so the \[Rhythm\] line above is not applied to it/);
  assert.deepEqual(plain(blockOf("-[Rhythm] @1 @2\n-[Notation] C4:4 D4").warnings), []);
});

test("a [Rhythm] line with a pitch in it names lengths in its error", () => {
  assert.match(blockOf("-[Rhythm] :8@1 C4@2\n-[Notation] C4 D4").error, /note length/);
});

test("|:8@1 is a bar line and a length, not a repeat sign; signs need a space after |: and around :|", () => {
  assert.match(blockOf("-[Rhythm] :4@1 |:8@1\n-[Notation] C4 D4").error, /"\|:8@1" has a bar line stuck to it: write "\| :8@1"/);
  assert.equal(blockOf("-[Rhythm] :4@1 | :8@1\n-[Notation] C4 D4").notationBlocks[0].repeats.length, 0);
  const s = blockOf("-[Rhythm] |: @1 @2 :|x2\n-[Notation] C4 D4");
  assert.ok(!s.error);
  assert.equal(s.notationBlocks[0].repeats.length, 1);
});

test("ADR 0031: a bar line or repeat sign glued to text is an error that gives the spacing", () => {
  const e = chartOf("Verse:\nC|G | Am\n\nChorus:\n|:C | G:|x2\nC||G").error;
  assert.match(e, /Section "Verse", line 6, bar 1: "C\|G" has a bar line stuck to it: write "C \| G"/);
  assert.match(e, /Section "Chorus", line 9, bar 1: "\|:C" has a bar line stuck to it: write "\|: C"/);
  assert.match(e, /Section "Chorus", line 9, bar 2: "G:\|x2" has a bar line stuck to it: write "G :\|x2"/);
  assert.match(e, /Section "Chorus", line 10, bar 1: "C\|\|G" has a bar line stuck to it: write "C \|\| G"/);
});

test("ADR 0031: glued bar lines are caught in -[Chords], -[Notation] and -[Rhythm] lines, once each", () => {
  for (const line of ["-[Chords] C|G", "-[Notation] C4@1|D4@1", "-[Rhythm] @1|@2"]) {
    const e = blockOf(`${line}\n-[Notation] C4 D4`).error;
    assert.equal((e.match(/has a bar line stuck to it/g) || []).length, 1, line + "\n" + e);
  }
});

test("ADR 0031: spaced bar lines and signs, and a line start or end, are fine", () => {
  assert.ok(!chartOf("V:\n|: C | G :|x2 | Am |\nC || G").error);
});

test("fixBarSpacing spaces glued bar lines and signs song-wide, leaving lyric and header lines alone", () => {
  const raw = "Title: A|B\nArtist: Me\nBeats: 4\n\nVerse:\n|Bb-7 C-7@3 | Eb7b9@2.3 | -\n|:C G:|x2\n> la|la | la\n";
  const r = fixBarSpacing(raw);
  assert.equal(r.count, 3);
  assert.equal(r.text, "Title: A|B\nArtist: Me\nBeats: 4\n\nVerse:\n| Bb-7 C-7@3 | Eb7b9@2.3 | -\n|: C G :|x2\n> la|la | la\n");
  assert.ok(!parseSongText(r.text).error, "the fixed text parses");
  assert.equal(fixBarSpacing(r.text).count, 0);
});

test("a glued token's error gives its line and bar as the editor numbers them", () => {
  const e = parseSongText("Title: C\nArtist: J\n\nVerse:\n|Bb-7 C-7@3 | F | G|Am | -\nC | D").error;
  assert.match(e, /^Section "Verse", line 5, bar 1: "\|Bb-7" has a bar line stuck to it: write "\| Bb-7"/);
  assert.match(e, /\nSection "Verse", line 5, bar 3: "G\|Am" has a bar line stuck to it: write "G \| Am"/);
  const second = parseSongText("Title: C\nArtist: J\nBeats: 4\n\nVerse:\nC | G\n|Bb-7 | -").error;
  assert.match(second, /^Section "Verse", line 7, bar 1: "\|Bb-7"/);
});

test("a glued token before the first section never shows an empty section name", () => {
  const e = parseSongText("Title: C\nArtist: J\nBeats: 4\n\n|Bb-7 C-7@3 | Eb7b9@2.3 | -").error;
  assert.match(e, /^Line 5, bar 1: "\|Bb-7" has a bar line stuck to it: write "\| Bb-7"/);
  assert.ok(!e.includes('Section ""'));
});

test("findGluedBars gives each token's character range, and nothing for spaced text or lyric lines", () => {
  const text = "Title: C\nArtist: J\n\nVerse:\n|Bb-7 C | G\n> la|la\n";
  const g = findGluedBars(text);
  assert.equal(g.length, 1);
  assert.equal(text.slice(g[0].start, g[0].end), "|Bb-7");
  assert.deepEqual([g[0].line, g[0].bar, g[0].section], [5, 1, "Verse"]);
  assert.equal(findGluedBars("Title: C\nArtist: J\n\nVerse:\n| Bb-7 C | G\n").length, 0);
  const notation = findGluedBars("Title: C\n\nSolo:\n-[Notation] C4 |D4 | E4\n");
  assert.deepEqual([notation[0].line, notation[0].bar], [4, 2]);
});

test("highlightSongText paints marked ranges red without adding or losing text", () => {
  const text = "Title: C\nArtist: J\n\nVerse:\n|Bb-7 C-7@3 | G\n";
  const marks = findGluedBars(text);
  const html = highlightSongText(text, null, marks);
  assert.ok(html.includes('<span class="hl-err">'));
  const strip = h => h.replace(/<[^>]*>/g, "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
  assert.equal(strip(html), text + " "); // the final empty line's placeholder space
  const errText = [...html.matchAll(/<span class="hl-err">(.*?)<\/span>/g)].map(m => strip(m[1])).join("");
  assert.equal(errText, "|Bb-7");
  assert.ok(!highlightSongText("Verse:\n| C | G\n", null, findGluedBars("Verse:\n| C | G\n")).includes("hl-err"));
});

// ADR 0039: a Structure: entry can carry a note in square brackets.
test("Structure entries carry notes; commas inside a note do not split entries", () => {
  const p = parseSongText("Title: T\nStructure: Verse [light, fingerpicked], Chorus, Verse [last time]\n\nVerse:\nC | G\n\nChorus:\nF | C");
  assert.deepEqual(plain(p.structure.map(e => [e.name, e.note || ""])), [["Verse", "light, fingerpicked"], ["Chorus", ""], ["Verse", "last time"]]);
  assert.deepEqual(plain(structureOccurrences(p).map(o => [o.label, o.note || ""])), [["V1", "light, fingerpicked"], ["C", ""], ["V2", "last time"]]);
});

test("a Structure: note keeps a pinned label and an unclosed bracket is an unknown section", () => {
  const p = parseSongText("Title: T\nStructure: B2 [x], B1\n\nBridge:\nC\n\nBridge:\nG");
  assert.equal(p.structure[0].label, "B2");
  assert.equal(p.structure[0].note, "x");
  assert.match(parseSongText("Title: T\nStructure: Verse [oops\n\nVerse:\nC").error, /unknown section/);
});

test("Structure notes are read and rewritten in the header", () => {
  const text = "Title: T\nStructure: Verse, Chorus [big]\n\nVerse:\nC\n\nChorus:\nF";
  assert.deepEqual(plain(readStructureNotes(text).map(e => e.note)), ["", "big"]);
  const next = setStructureNotes(text, ["soft, low", "", ]);
  assert.match(next, /^Structure: Verse \[soft, low\], Chorus$/m);
  assert.equal(setStructureNotes(next, ["a]b[", ""]).includes("a b"), true);
  assert.equal(setStructureNotes("Title: T\n\nVerse:\nC", ["x"]), "Title: T\n\nVerse:\nC");
});
