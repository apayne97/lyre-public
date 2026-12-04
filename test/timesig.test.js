// ADR 0030: a song has a time signature and the beat is its denominator note.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { loadLyre, plain } = require("./helpers/load-lyre.js");
const {
  parseSongText, parseMelodyVoiceLine, parsePercussionVoiceLine, parseTimeSpec, parseBarMeterOverride,
  makeMeter, asMeter, barUnits, groupStarts, secPer16th, sectionTempo, bpmInMeter, splitVoicesIntoSystems, playbackBars, meterAtLine, highlightSongText, SONG_HEADER_RE,
  expandNotationRepeats, notationBarCount, notationPlayPlan, copyRhythmLines,
} = loadLyre();

const song = (time, body, extra = "") => parseSongText(`Title: T\n${time ? `Time: ${time}\n` : ""}${extra}\n${body}`);

test("Beats: N still means N/4; a song with no header is 4/4", () => {
  const a = parseSongText("Title: T\nBeats: 3\n\nV:\nC | G");
  assert.equal(a.beatsPerMeasure, 3);
  assert.deepEqual(plain(a.meter), { beats: 3, unit: 4, upb: 4, groups: null });
  const b = parseSongText("V:\nC | G");
  assert.deepEqual(plain(b.meter), { beats: 4, unit: 4, upb: 4, groups: null });
  assert.equal(barUnits(b.meter), 16);
});

test("Time: reads every signature, with the default groups", () => {
  const want = {
    "7/8": [7, 8, 2, [2, 2, 3]], "6/8": [6, 8, 2, [3, 3]], "9/8": [9, 8, 2, [3, 3, 3]], "12/8": [12, 8, 2, [3, 3, 3, 3]],
    "5/8": [5, 8, 2, [2, 3]], "5/4": [5, 4, 4, [3, 2]], "4/4": [4, 4, 4, null], "3/4": [3, 4, 4, null], "2/4": [2, 4, 4, null], "3/2": [3, 2, 8, null],
  };
  for (const [sig, [beats, unit, upb, groups]] of Object.entries(want)) {
    const s = song(sig, "V:\nC | G");
    assert.ok(!s.error, sig);
    assert.deepEqual(plain(s.meter), { beats, unit, upb, groups }, sig);
    assert.equal(s.beatsPerMeasure, beats);
    assert.equal(s.unitsPerBeat, upb);
    assert.equal(s.sections[0].rows[0].measures[0].unitsPerBeat, upb, "each bar carries its units per beat");
  }
});

test("Time: groups can be overridden; bad ones are errors that say why", () => {
  assert.deepEqual(plain(song("7/8 3+2+2", "V:\nC").meter.groups), [3, 2, 2]);
  assert.deepEqual(plain(groupStarts(parseTimeSpec("7/8 3+2+2").meter)), [1, 4, 6]);
  assert.deepEqual(plain(groupStarts(asMeter(4))), [1]);
  assert.match(song("7/8 3+3", "V:\nC").error, /add up to 6, but "7\/8" has 7 beats/);
  assert.match(song("7/16", "V:\nC").error, /bottom number must be 2, 4 or 8/);
  assert.match(song("seven", "V:\nC").error, /couldn't read "seven"/);
});

test("Beats: and Time: that disagree warn, and Time: wins; agreeing ones don't", () => {
  const bad = parseSongText("Title: T\nBeats: 4\nTime: 6/8\n\nV:\nC");
  assert.equal(bad.beatsPerMeasure, 6);
  assert.equal(bad.meter.unit, 8);
  assert.equal(bad.warnings.length, 0, "Beats: 4 is the default, so it can't disagree");
  const w = parseSongText("Title: T\nBeats: 3\nTime: 6/8\n\nV:\nC");
  assert.ok(w.warnings.some(x => /"Beats: 3" and "Time: 6\/8" .* disagree; Time: is used/.test(x)));
  assert.equal(parseSongText("Title: T\nBeats: 3\nTime: 3/4\n\nV:\nC").warnings.length, 0);
});

test("bar length: barUnits is beats times units per beat", () => {
  assert.equal(barUnits(4), 16);
  assert.equal(barUnits(3), 12);
  for (const [sig, units] of [["7/8", 14], ["6/8", 12], ["9/8", 18], ["12/8", 24], ["5/8", 10], ["5/4", 20], ["3/2", 24]]) {
    assert.equal(barUnits(parseTimeSpec(sig).meter), units, sig);
  }
  const s = song("7/8", "V:\nC | G");
  assert.equal(barUnits(s.sections[0].rows[0].measures[0]), 14, "a parsed bar works too");
});

test("chord pins: beats run to the numerator, sub-beats to units per beat", () => {
  const s = song("7/8", "V:\nC@1 G@7 | D@3.2 E@5");
  assert.ok(!s.error);
  const [m1, m2] = s.sections[0].rows[0].measures;
  assert.deepEqual(plain(m1.map(e => e.beat)), [1, 7]);
  assert.equal(m2[0].sixteenth, 2);
  assert.match(song("7/8", "V:\nC@8").error, /Beat 8 is out of range .* 7 beats per bar/);
  assert.match(song("7/8", "V:\nC@3.3").error, /Sub-beat "\.3" is out of range in "C@3\.3": a beat here is a eighth note, which splits into 2 16ths \("\.1" to "\.2"\)/);
  assert.match(song("12/8", "V:\nC@2.4").error, /out of range/);
  assert.ok(!song("4/4", "V:\nC@2.4").error, ".4 stays valid in a quarter-beat song");
  assert.ok(song("3/2", "V:\nC@3.8").sections, "a half-note beat has 8 slots");
});

test("unpinned chords spread evenly over the beats of the bar", () => {
  const s = song("6/8", "V:\nC G");
  assert.deepEqual(plain(s.sections[0].rows[0].measures[0].map(e => e.beat)), [1, 4]);
});

test("lyric pins check the beat count and sub range of the meter", () => {
  const ok = song("7/8", "V:\nC | G\n> | la@7 la@3.2 | la");
  assert.equal(ok.warnings.length, 0);
  const bad = song("7/8", "V:\nC | G\n> | la@8 | la@3.3");
  assert.equal(bad.warnings.filter(w => /outside the bar \(beat 1 to 7, 16th 1 to 2\)/.test(w)).length, 2);
});

test("a notation voice in 7/8: pins are eighths, :N stays a real note value", () => {
  const r = parseMelodyVoiceLine("C4@1 D4@4 E4@7", asMeter(parseTimeSpec("7/8").meter));
  assert.deepEqual(plain(r.events.filter(e => e.pitches).map(e => [e.pos, e.dur])), [[0, 2], [6, 2], [12, 2]]);
  // the bar is 14 units long, so the last note is followed by nothing and the rests fill the gaps
  assert.equal(r.events.reduce((n, e) => n + e.dur, 0), 14);
  assert.match(parseMelodyVoiceLine("C4@8", parseTimeSpec("7/8").meter).error, /Beat 8 is out of range/);
  assert.match(parseMelodyVoiceLine("C4@1.3", parseTimeSpec("7/8").meter).error, /Sub-beat "\.3"/);
});

test("a held note can span a whole 7/8 bar (14 units) but not a bar of 4/4's length", () => {
  const m = parseTimeSpec("7/8").meter;
  assert.ok(!parseMelodyVoiceLine("C4@1-", m).error);
  assert.equal(parseMelodyVoiceLine("C4@1-", m).events[0].dur, 14);
  assert.match(parseMelodyVoiceLine("C4@3-", m).error, /doesn't land on a standard note value/, "10 units")
  assert.ok(!parseMelodyVoiceLine("C4@4-", m).error, "8 units is a half note");
});

test("rests fill and split at group boundaries (7/8 2+2+3 is 4, 4, 6 units)", () => {
  const m = parseTimeSpec("7/8").meter;
  // an empty remainder: a note on beat 1, the rest of the bar split at the group starts
  const n = parseMelodyVoiceLine("C4@1", m);
  const edges = n.events.map(e => e.pos);
  assert.ok(edges.includes(4) && edges.includes(8), `rests start at the group boundaries: ${edges}`);
  assert.ok(n.events.every(e => Math.floor(e.pos / 14 * 1) === 0 && ![4, 8].some(b => e.pos < b && e.pos + e.dur > b)), "no event crosses a group boundary");
  // 4/4 is unchanged: no groups, one rest fills what it can
  const four = parseMelodyVoiceLine("C4@1", 4);
  assert.deepEqual(plain(four.events.map(e => [e.pos, e.dur])), [[0, 4], [4, 12]]);
});

test("a percussion voice uses units per beat too", () => {
  const m = parseTimeSpec("6/8").meter;
  const r = parsePercussionVoiceLine("1 4 | 3.2", m);
  assert.deepEqual(plain(r.events.filter(e => e.hit).map(e => [e.pos, e.dur])), [[0, 2], [6, 2], [12 + 5, 1]]);
  assert.match(parsePercussionVoiceLine("7", m).error, /out of range/);
});

test("notation helpers use the block's meter", () => {
  const s = parseSongText("Title: T\nTime: 7/8\n\nMel:\n-[Notation] C4@1 | D4@1 | E4@1 | F4@1");
  const block = s.notationBlocks[0];
  assert.equal(block.meter.beats, 7);
  assert.equal(notationBarCount(block), 4);
  assert.equal(notationPlayPlan(block, undefined, 3).offset, 28);
  assert.equal(expandNotationRepeats(block).endPos, 56);
  const rep = parseSongText("Title: T\nTime: 6/8\n\nMel:\n-[Notation] |: C4@1 | D4@1 :|x3");
  assert.equal(expandNotationRepeats(rep.notationBlocks[0]).endPos, 3 * 2 * 12);
});

test("-[Time] changes one section; the next goes back to the header", () => {
  const s = parseSongText("Title: T\nBeats: 4\n\nA:\nC | G\n\nB:\n-[Time] 7/8\nC | G\n\nC:\nC | G");
  assert.ok(!s.error, s.error);
  assert.deepEqual(plain(s.sections.map(x => [x.meter.beats, x.meter.unit])), [[4, 4], [7, 8], [4, 4]]);
  assert.equal(s.sections[1].rows[0].measures[0].unitsPerBeat, 2);
  assert.equal(s.sections[0].rows[0].measures[0].unitsPerBeat, 4);
  assert.deepEqual(plain(s.sections[1].meter.groups), [2, 2, 3]);
  assert.equal(s.beatsPerMeasure, 4, "the song-level meter is the header's");
});

test("-[Time] with explicit groups, on a notation block, and its errors", () => {
  const n = parseSongText("Title: T\n\nMel:\n-[Time] 7/8 3+2+2\n-[Notation] C4@1 D4@4");
  assert.ok(!n.error, n.error);
  assert.deepEqual(plain(n.notationBlocks[0].meter.groups), [3, 2, 2]);
  assert.equal(n.notationBlocks[0].meter.beats, 7);
  assert.match(parseSongText("Title: T\n\nA:\n-[Time] 7/8\n-[Time] 6/8\nC").error, /two -\[Time\] lines/);
  assert.match(parseSongText("Title: T\n\nA:\nC | G\n-[Time] 7/8").error, /must come before the section's first bar line/);
  assert.match(parseSongText("Title: T\n\nA:\n-[Time] 7/16\nC").error, /bottom number must be 2, 4 or 8/);
});

test("per-bar overrides: (N), (n/d), (a+b+c)", () => {
  const base = makeMeter(4, 4);
  assert.equal(parseBarMeterOverride("3", base).meter.beats, 3);
  assert.equal(parseBarMeterOverride("4", base).meter, base, "the same length keeps the section's own meter");
  const eighths = makeMeter(7, 8);
  assert.equal(parseBarMeterOverride("6", eighths).meter.beats, 6, "(N) is N beats of the section's unit");
  const ts = parseBarMeterOverride("3/4", eighths).meter;
  assert.deepEqual([ts.beats, ts.unit], [6, 8], "(3/4) in a /8 song is (6)");
  const lone = parseBarMeterOverride("7/8", base).meter;
  assert.deepEqual([lone.beats, lone.unit, lone.upb], [7, 8, 2], "a lone (7/8) bar in 4/4 changes the unit");
  const groups = parseBarMeterOverride("3+2+2", eighths).meter;
  assert.deepEqual([groups.beats, plain(groups.groups)], [7, [3, 2, 2]]);
  assert.match(parseBarMeterOverride("3/3", base).error, /needs a bottom number of 2, 4 or 8/);
  const s = parseSongText("Title: T\n\nA:\nC | (3) G | (7/8) D | (3+2) E");
  assert.ok(!s.error, s.error);
  const bars = s.sections[0].rows[0].measures;
  assert.deepEqual(plain(bars.map(b => [b.beatsPerMeasure, b.unitsPerBeat])), [[4, 4], [3, 4], [7, 2], [5, 4]]);
  assert.deepEqual(plain(bars[3].groups), [3, 2]);
});

test("a (7/8) bar's pins use eighth beats while its neighbours use quarters", () => {
  const s = parseSongText("Title: T\n\nA:\nC@4.4 | (7/8) G@7.2 | D@4");
  assert.ok(!s.error, s.error);
  assert.match(parseSongText("Title: T\n\nA:\nC | (7/8) G@7.3").error, /Sub-beat "\.3"/);
});

test("copy rhythm writes pins in the block's own beats", () => {
  const r = copyRhythmLines(["-[Notation] C4@1 D4@5 E4@7.2"], parseTimeSpec("7/8").meter, { lengths: false });
  assert.equal(r.lines[0], "-[Rhythm] @1 @5 @7.2");
});

test("playback timing: BPM counts beats, and the eighth stays constant across a change", () => {
  assert.equal(secPer16th(120, 4), 0.125);
  const m78 = parseTimeSpec("7/8").meter;
  assert.equal(secPer16th(240, m78), 0.125, "12/8 or 7/8 at 240 is 240 eighths a minute = the same 16th speed as 4/4 at 120");
  assert.equal(60 / 240, secPer16th(240, m78) * m78.upb, "one beat is 60/BPM seconds");
  const first = sectionTempo(4, null, secPer16th(120, 4));
  assert.equal(first.bpm, 120);
  const into78 = sectionTempo(m78, null, first.sec16);
  assert.equal(into78.bpm, 240, "4/4 at 120 into 7/8 plays 240 eighths a minute");
  assert.equal(into78.sec16, first.sec16);
  const own = sectionTempo(m78, 100, first.sec16);
  assert.equal(own.bpm, 100);
  assert.equal(own.sec16, 60 / 100 / 2, "-[BPM] counts beats of the section's unit");
  // a whole 7/8 bar at 240 lasts 7 beats = 1.75 s
  assert.equal(barUnits(m78) * secPer16th(240, m78), 1.75);
});

test("-[BPM] on a section is read; bad values are errors", () => {
  const s = parseSongText("Title: T\nBPM: 120\n\nA:\nC\n\nB:\n-[Time] 7/8\n-[BPM] 200\nC");
  assert.equal(s.sections[0].bpm, null);
  assert.equal(s.sections[1].bpm, 200);
  assert.match(parseSongText("Title: T\n\nA:\n-[BPM] fast\nC").error, /needs a number/);
});

test("each signature round-trips a full chart row: 6/8, 9/8, 12/8, 5/4", () => {
  for (const sig of ["6/8", "9/8", "12/8", "5/4"]) {
    const s = song(sig, "V:\nC@1 G@4 | Am\n> | one@4 two | three");
    assert.ok(!s.error, sig + s.error);
    assert.equal(s.warnings.length, 0, sig);
    assert.equal(s.sections[0].rows[0].measures.length, 2);
  }
});

test("bpmInMeter keeps the 16th-note speed: 120 in 4/4 is 240 in 7/8 and 60 in 3/2", () => {
  assert.equal(bpmInMeter(120, 4, parseTimeSpec("7/8").meter), 240);
  assert.equal(bpmInMeter(240, parseTimeSpec("12/8").meter, 4), 120);
  assert.equal(bpmInMeter(120, 4, parseTimeSpec("3/2").meter), 60);
});

test("splitVoicesIntoSystems wraps by the bar length of a meter object", () => {
  const voice = [0, 14, 28, 42].map(pos => ({ pos, dur: 14 }));
  const sys = plain(splitVoicesIntoSystems([voice], parseTimeSpec("7/8").meter, 2));
  assert.equal(sys.length, 2);
  assert.deepEqual(sys[1][0].map(e => e.pos), [0, 14]);
  assert.equal(plain(splitVoicesIntoSystems([voice.slice(0, 2)], 4, 1)).length, 1, "a plain beat count still means quarters");
});

const entriesOf = song => song.sections.flatMap(section => section.rows.map(row => ({ section, row })));

test("playbackBars: bars of any length add up in 16ths; 4/4 at 120 then 7/8 at the same eighth", () => {
  const s = parseSongText("Title: T\nBPM: 120\n\nA:\nC | G\n\nB:\n-[Time] 7/8\nC | G");
  const t = playbackBars(entriesOf(s), s.meter, s.bpm, 120);
  assert.deepEqual(plain(t.bars.map(b => [b.startUnit, b.units])), [[0, 16], [16, 16], [32, 14], [46, 14]]);
  assert.equal(t.totalUnits, 60);
  assert.equal(t.bars[0].sec16, 0.125);
  assert.equal(t.bars[2].sec16, 0.125, "the 16th speed carries over: 240 eighths a minute");
  assert.equal(t.bars[1].startSec, 2);
  assert.equal(t.bars[2].startSec, 4);
  assert.equal(t.bars[3].startSec, 4 + 1.75);
  assert.equal(t.totalSec, 4 + 3.5);
});

test("playbackBars: -[BPM] sets a section's own tempo in its own beats, and follows the BPM slider", () => {
  const s = parseSongText("Title: T\nBPM: 120\n\nA:\nC\n\nB:\n-[Time] 6/8\n-[BPM] 180\nC\n\nC:\nC");
  const t = playbackBars(entriesOf(s), s.meter, s.bpm, 120);
  assert.equal(t.bars[1].sec16, 60 / 180 / 2, "180 eighths a minute");
  assert.equal(t.bars[1].units, 12);
  assert.equal(t.bars[2].sec16, t.bars[1].sec16, "a later section without -[BPM] keeps the speed in force");
  const faster = playbackBars(entriesOf(s), s.meter, s.bpm, 240); // slider doubled
  assert.equal(faster.bars[0].sec16, 0.0625);
  assert.equal(faster.bars[1].sec16, 60 / 360 / 2, "-[BPM] scales with the slider");
});

test("playbackBars: a per-bar override changes that bar's length, not the section's tempo", () => {
  const s = parseSongText("Title: T\n\nA:\nC | (3) G | (7/8) D");
  const t = playbackBars(entriesOf(s), s.meter, null, 100);
  assert.deepEqual(plain(t.bars.map(b => b.units)), [16, 12, 14]);
  assert.equal(new Set(t.bars.map(b => b.sec16)).size, 1);
});

test("meterAtLine: the nearest -[Time] in the section, else the header", () => {
  const text = "Title: T\nTime: 6/8\n\nA:\n-[Notation] C4@1\n\nB:\n-[Time] 7/8\n-[Notation] C4@1\n\nC:\n-[Notation] C4@1";
  const lines = text.split("\n");
  const at = (i) => meterAtLine(text, i).beats;
  assert.equal(at(lines.indexOf("-[Notation] C4@1")), 6);
  assert.equal(at(lines.indexOf("-[Time] 7/8") + 1), 7);
  assert.equal(at(lines.length - 1), 6, "the next section goes back to the header");
  assert.equal(meterAtLine("Title: T\nBeats: 3\n\nA:\n-[Notation] C4@1", 4).beats, 3);
});

test("the editor highlighter knows Time:, -[Time] and a bar's (n/d) prefix", () => {
  assert.ok(SONG_HEADER_RE.test("Time: 7/8"));
  const html = highlightSongText("Title: T\nTime: 7/8\n\nA:\n-[Time] 7/8 3+2+2\nC | (3/4) G | (3+2+2) D");
  assert.match(html, /<span class="hl-hkey">Time:<\/span> 7\/8/);
  assert.match(html, /<span class="hl-tag">-\[Time\]<\/span>/);
  assert.match(html, /<span class="hl-barlen">\(3\/4\)<\/span> G/);
  assert.match(html, /<span class="hl-barlen">\(3\+2\+2\)<\/span> D/);
});

// ---- MusicXML import (ADR 0030): beats and beat-type are read as written ----
const mxScore = (beats, beatType, notes) => `<score-partwise><part-list><score-part id="P1"/></part-list><part id="P1">` +
  `<measure number="1"><attributes><divisions>2</divisions><time><beats>${beats}</beats><beat-type>${beatType}</beat-type></time></attributes>${notes}</measure></part></score-partwise>`;
const mxNote = (step, dur) => `<note><pitch><step>${step}</step><octave>4</octave></pitch><duration>${dur}</duration></note>`;

test("MusicXML import keeps 6/8, 7/8 and 3/2 as Time: signatures, with pins in the beat-type note", async () => {
  const { importMusicXml, musicXmlHeaderText } = loadLyre();
  // 7/8 with divisions 2 (a quarter = 2): seven eighths are 1 division each.
  const seven = await importMusicXml(new TextEncoder().encode(mxScore(7, 8, ["C", "D", "E", "F", "G", "A", "B"].map(n => mxNote(n, 1)).join(""))));
  assert.equal(seven.error, undefined);
  assert.equal(seven.header.time, "7/8");
  assert.equal(seven.header.beats, 7);
  assert.ok(!seven.warnings.some(w => /quarter-note beats/.test(w)), "no convert-with-warning for an 8");
  assert.match(musicXmlHeaderText(seven.header), /^Time: 7\/8$/m);
  assert.match(seven.text, /C4@1 D4@2 E4@3 F4@4 G4@5 A4@6 B4@7-/);
  const song = parseSongText(`${musicXmlHeaderText(seven.header)}\n\n${seven.text}`);
  assert.equal(song.error, undefined);
  assert.deepEqual(plain(song.meter), { beats: 7, unit: 8, upb: 2, groups: [2, 2, 3] });
  assert.equal(song.warnings.length, 0);
  assert.deepEqual(plain(song.notationBlocks[0].voices[0].map(e => [e.pos, e.dur])), [[0, 2], [2, 2], [4, 2], [6, 2], [8, 2], [10, 2], [12, 2]]);

  const six = await importMusicXml(new TextEncoder().encode(mxScore(6, 8, mxNote("C", 3) + mxNote("G", 3))));
  assert.equal(six.header.time, "6/8");
  assert.match(six.text, /C4@1 G4@4-/);

  const threeTwo = await importMusicXml(new TextEncoder().encode(mxScore(3, 2, mxNote("C", 12))));
  assert.equal(threeTwo.header.time, "3/2");
  assert.equal(parseSongText(`${musicXmlHeaderText(threeTwo.header)}\n\n${threeTwo.text}`).error, undefined);
});

test("MusicXML import: 4/4 and 3/4 still write Beats:, and a 3/16 or 4/1 is converted with a warning as before", async () => {
  const { importMusicXml, musicXmlHeaderText } = loadLyre();
  const three = await importMusicXml(new TextEncoder().encode(mxScore(3, 4, mxNote("C", 6))));
  assert.equal(three.header.time, undefined);
  assert.match(musicXmlHeaderText(three.header), /^Beats: 3$/m);
  const whole = await importMusicXml(new TextEncoder().encode(mxScore(2, 1, mxNote("C", 16))));
  assert.ok(whole.warnings.some(w => /2\/1 time signature was imported as 8 quarter-note beats/.test(w)));
  assert.equal(whole.header.time, undefined);
  const sixteenth = await importMusicXml(new TextEncoder().encode(mxScore(4, 16, mxNote("C", 1))));
  assert.ok(sixteenth.warnings.some(w => /4\/16 time signature was imported as 1 quarter-note beats/.test(w)));
});

test("playback timing for each signature: a bar lasts beats x 60/BPM seconds", () => {
  for (const [sig, beats] of [["7/8", 7], ["6/8", 6], ["9/8", 9], ["12/8", 12], ["5/4", 5]]) {
    const m = parseTimeSpec(sig).meter;
    assert.ok(Math.abs(barUnits(m) * secPer16th(120, m) - beats * 0.5) < 1e-9, sig);
    const s = song(sig, "V:\nC | G\n\nW:\nD");
    const t = playbackBars(entriesOf(s), s.meter, 120, 120);
    assert.ok(Math.abs(t.totalSec - 3 * beats * 0.5) < 1e-9, `${sig}: 3 bars`);
  }
});

test("-[Time] and -[BPM] work beside a 0025 -[Tag], in either order, and the view still applies", () => {
  const { songForView } = loadLyre();
  const s = parseSongText("Title: T\n\nA:\n-[Tag] live\n-[Time] 7/8\n-[BPM] 180\nC | G\n\nB:\n-[Time] 6/8\n-[Tag] rehearsal\nD");
  assert.ok(!s.error, s.error);
  assert.deepEqual(plain(s.sections.map(x => [x.view, x.meter.beats, x.bpm])), [["live", 7, 180], ["rehearsal", 6, null]]);
  const live = songForView(s, "live");
  assert.deepEqual(plain(live.sections.map(x => x.name)), ["A"]);
  assert.equal(live.sections[0].meter.beats, 7, "a view filter keeps the section's meter");
});
