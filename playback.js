// Playback of the chart, shared by the Progressions page and the Setlist page's level 5
// (ADR 0033): the metronome click, the row sequence in playing order, seek points, and the
// scheduling of audio and highlights. A classic script sharing globals with the page, which supplies:
//   elements:  #song (selected song key), #bpm, #playBtn, #metronome, the .chord-event / .beat-marker
//              boxes chart.js draws
//   functions: applyTranspose(song) (the song as shown), voicedFor(root, chord, el) (the notes to
//              sound), showChordOnInstrument(root, chord, el) (may do nothing)
//   state:     currentChord, loop (a makeLoopController), seekStartUnit, viewMode

// A short percussive tick for the metronome — a sine blip with a fast
// decay, accented (louder + higher) on beat 1 of each bar.
function playClick(ctx, time, accent) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "square";
  // accent: true = bar start (loudest), "group" = start of a beat group (ADR 0030), false = soft
  osc.frequency.value = accent === true ? 1600 : (accent === "group" ? 1300 : 1000);
  osc.connect(gain);
  gain.connect(ctx.destination);
  gain.gain.setValueAtTime(0, time);
  gain.gain.linearRampToValueAtTime(accent === true ? 0.22 : (accent === "group" ? 0.17 : 0.13), time + 0.002);
  gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.05);
  osc.start(time);
  osc.stop(time + 0.06);
  registerOscillator(osc);
}

// The row sequence in actual PLAYBACK order — grouped by section (via
// "Structure:" if given, else written order) and expanded so a repeated
// row (row.repeatCount) appears once per repeat — shared by
// playProgression (which schedules audio/highlights over it) and
// absUnitForEl/elForAbsUnit (which just need to find where a specific
// rendered element, or a given moment, falls in that same timeline). A
// row's DOM elements only exist once, however many times it gets played.
function buildPlaybackRowSequence(song) {
  const rowsBySection = new Map();
  let rowIdx = 0;
  song.sections.forEach((section) => {
    const key = (section.name || "").trim().toLowerCase();
    const list = rowsBySection.get(key) || [];
    section.rows.forEach((row) => {
      list.push({ section, row, copiesChord: leadsheetRowChordEls[rowIdx] || [], copiesBar: leadsheetRowBarEls[rowIdx] || [] });
      rowIdx++;
    });
    rowsBySection.set(key, list);
  });

  // song.structure entries are { name, label } — label only affects
  // structure-nav display (see renderStructureNav); playback only cares
  // which WRITTEN section's rows to play, same content regardless of
  // which lyric-variant label a given repeat was given.
  const entryKeys = song.structure && song.structure.length > 0
    ? song.structure.map(entry => entry.name.toLowerCase())
    : song.sections.map(section => (section.name || "").trim().toLowerCase());

  // The nth time a section is played uses its nth drawn copy (Expanded
  // view draws one per Structure: entry; otherwise there's just one, so
  // this is always copy 0). Clamped so a missing copy falls back to the last.
  const timesPlayed = new Map();
  const sequence = [];
  entryKeys.forEach((key) => {
    const n = timesPlayed.get(key) || 0;
    timesPlayed.set(key, n + 1);
    (rowsBySection.get(key) || []).forEach(({ section, row, copiesChord, copiesBar }) => {
      const chordEls = copiesChord[Math.min(n, copiesChord.length - 1)] || [];
      const barEls = copiesBar[Math.min(n, copiesBar.length - 1)] || [];
      for (let rep = 0; rep < (row.repeatCount || 1); rep++) sequence.push({ section, row, chordEls, barEls });
    });
  });
  return sequence;
}

// Where a specific rendered chord-event span (or beat-marker span) falls
// in the playback timeline, in 16th-note units (ADR 0030: bars of different
// lengths and beats of different sizes all add up in 16ths) — the first
// occurrence, if a "|: :|xN" repeat means the same element plays more than
// once; in the Expanded view each drawn copy is its own element, so it maps
// to its own position. Returns null if `el` isn't actually part of this
// song's leadsheet.
function absUnitForEl(song, el) {
  let absUnit = 0;
  for (const { row, chordEls, barEls } of buildPlaybackRowSequence(song)) {
    let elIdx = 0;
    for (let barIdxInRow = 0; barIdxInRow < row.measures.length; barIdxInRow++) {
      const measure = row.measures[barIdxInRow];
      const barEl = barEls[barIdxInRow];
      const mt = asMeter(measure.beatsPerMeasure ? measure : (song.meter || song.beatsPerMeasure));
      if (barEl && barEl.contains(el) && el.dataset && el.dataset.beat) {
        return absUnit + (Number(el.dataset.beat) - 1) * mt.upb;
      }
      for (const ev of measure) {
        if (ev.hold) continue;
        const matched = chordEls[elIdx] === el;
        elIdx++;
        if (matched) return absUnit + (ev.beat - 1) * mt.upb + ((ev.sixteenth || 1) - 1);
      }
      absUnit += barUnits(mt);
    }
  }
  return null;
}

// The inverse of absUnitForEl — given a position in 16ths, which currently-
// rendered chord-event or beat-marker sits exactly there. Used to
// re-attach the seek-point highlight after a re-render (renderLeadsheet
// rebuilds the whole leadsheet from scratch on every call, even ones
// triggered by an unrelated change like the px/beat slider), since the
// old marker's DOM element is gone but the position it pointed to is
// still perfectly valid.
function elForAbsUnit(song, targetUnit) {
  let absUnit = 0;
  for (const { row, chordEls, barEls } of buildPlaybackRowSequence(song)) {
    let elIdx = 0;
    for (let barIdxInRow = 0; barIdxInRow < row.measures.length; barIdxInRow++) {
      const measure = row.measures[barIdxInRow];
      const barEl = barEls[barIdxInRow];
      const mt = asMeter(measure.beatsPerMeasure ? measure : (song.meter || song.beatsPerMeasure));
      for (let b = 1; b <= mt.beats; b++) {
        if (absUnit + (b - 1) * mt.upb === targetUnit) {
          const marker = barEl ? barEl.querySelector(`[data-beat="${b}"]`) : null;
          if (marker) return marker;
        }
      }
      for (const ev of measure) {
        if (ev.hold) continue;
        const evAbsUnit = absUnit + (ev.beat - 1) * mt.upb + ((ev.sixteenth || 1) - 1);
        const el = chordEls[elIdx];
        elIdx++;
        if (evAbsUnit === targetUnit) return el;
      }
      absUnit += barUnits(mt);
    }
  }
  return null;
}

// Marks `el` (a chord-event or beat-marker) as where the NEXT Play press
// should start from, and — if playback is already running — immediately
// jumps there too, so clicking ahead while a song's playing works like a
// seek, not just a pre-set marker for later. Called both by
// buildChordEventEl's click handler and the beat-marker one added in
// buildMeasureEl.
function selectSeekPoint(el) {
  const song = songForView(SONGS[document.getElementById("song").value], viewMode);
  const beat = absUnitForEl(song, el);
  if (beat === null) return;
  seekStartUnit = beat;
  document.querySelectorAll(".seek-marker").forEach(e => e.classList.remove("seek-marker"));
  el.classList.add("seek-marker");
  if (loop && loop.isPlaying()) {
    loop.stop();
    startPlayback(beat);
  }
}

// Song switch (or delete/load a different one) invalidates whatever was
// picked — a beat position from one song means nothing on another, and
// the marked element is about to be destroyed by the next renderLeadsheet
// anyway.
function clearSeekPoint() {
  seekStartUnit = null;
  document.querySelectorAll(".seek-marker").forEach(e => e.classList.remove("seek-marker"));
}

// Starts (or restarts, for a mid-playback seek) the loop from `fromUnit`
// if given, else wherever selectSeekPoint last left seekStartUnit, else
// the top. That start point only applies to THIS first pass — an
// automatic loop-around after the song ends always replays the whole
// thing, so a one-off seek doesn't get stuck replaying just the tail
// forever.
function startPlayback(fromUnit) {
  const bpmInput = document.getElementById("bpm");
  const playBtn = document.getElementById("playBtn");
  let nextStartUnit = fromUnit ?? seekStartUnit ?? 0;
  loop.start(() => {
    const args = [applyTranspose(SONGS[document.getElementById("song").value]), Number(bpmInput.value), nextStartUnit];
    nextStartUnit = 0;
    return args;
  });
  playBtn.textContent = "■ Stop";
}

// Walks the song once (see buildPlaybackRowSequence) and schedules audio +
// visual highlights for everything from `startUnit` onward — 0 plays the
// whole thing; a position (in 16ths) picked up from a chord/beat-marker click
// (see selectSeekPoint) plays from there instead, letting playback jump ahead
// without retyping/re-finding your place. Each chord sustains from its
// own position until a 16th before the NEXT event, and the very last chord of
// the whole song gets a full sustain of its own. Timing comes from
// playbackBars (songs.js, ADR 0030): bars of any length, each section at its
// own tempo (the eighth stays constant across a meter change unless a section
// has a -[BPM]). Returns the REMAINING duration in seconds (from startUnit to
// the end), which is what makeLoopController waits on before its next pass —
// a seeked start only applies to that first pass; once this partial
// playthrough ends, looping resumes from the top.
function playProgression(song, bpm, startUnit) {
  const ctx = getAudioCtx();
  const sequence = buildPlaybackRowSequence(song);
  const { bars, totalUnits, totalSec } = playbackBars(sequence, song.meter || song.beatsPerMeasure, song.bpm, bpm);
  const secAt = (unit) => {
    const bar = bars.find(b => unit < b.startUnit + b.units) || bars[bars.length - 1];
    return bar ? bar.startSec + (unit - bar.startUnit) * bar.sec16 : 0;
  };

  const events = [];
  const beats = []; // one per beat of every bar: { unit, sec, level, el } — the click, and the pulse of the beat-number markers
  bars.forEach((bar) => {
    const { chordEls, barEls } = sequence[bar.entry];
    const barEl = barEls[bar.bar];
    const mt = bar.meter, starts = groupStarts(mt);
    // chordEls is flat per row: skip past the earlier bars' chord events
    let elIdx = 0;
    for (const m of sequence[bar.entry].row.measures.slice(0, bar.bar)) elIdx += m.filter(ev => !ev.hold).length;
    for (let b = 1; b <= mt.beats; b++) {
      const unit = bar.startUnit + (b - 1) * mt.upb;
      beats.push({ unit, sec: bar.startSec + (b - 1) * mt.upb * bar.sec16, level: clickLevel(b - 1, starts), el: barEl ? barEl.querySelector(`[data-beat="${b}"]`) : null, beatSec: mt.upb * bar.sec16 });
    }
    bar.measure.forEach((ev) => {
      // A "hold" event isn't scheduled as its own thing at all — no
      // new note, no timeline boundary. The previous REAL event's
      // sustain duration is measured to the next entry actually IN
      // `events`, so skipping this one here means that sustain
      // naturally stretches across the whole hold bar instead of
      // being cut off and re-attacked at its beat 1.
      if (ev.hold) return;
      const unit = bar.startUnit + (ev.beat - 1) * mt.upb + ((ev.sixteenth || 1) - 1);
      events.push({ ...ev, absUnit: unit, sec: bar.startSec + (unit - bar.startUnit) * bar.sec16, sec16: bar.sec16, el: chordEls[elIdx] });
      elIdx++;
    });
  });
  // Out-of-range (e.g. the song got shorter since this was picked, or it
  // was never set) just plays the whole thing.
  const start = startUnit > 0 && startUnit < totalUnits ? startUnit : 0;
  const startSec = secAt(start);

  const allChordEls = [...document.querySelectorAll(".chord-event")];
  events.filter(ev => ev.absUnit >= start).forEach((ev, i, arr) => {
    const nextSec = i + 1 < arr.length ? arr[i + 1].sec : totalSec;
    // Each chord rings until a 16th note before the next one, then is cut
    // (playTone fades the last few ms, so no click).
    const durationSec = Math.max(0.1, (nextSec - ev.sec) - ev.sec16);
    const relSec = ev.sec - startSec;
    const startTime = ctx.currentTime + relSec;

    if (!ev.rest) {
      // sounds the notes the piano shows (chosen voicing, Smooth included)
      voicedFor(ev.root, ev.chord, ev.el).forEach(v => playNote(ctx, midiToFreq(v.midi), startTime, durationSec, 0.14));
    }

    const el = ev.el;
    scheduleTimeout(() => {
      allChordEls.forEach(c => c.classList.remove("playing"));
      if (el) el.classList.add("playing");
      if (!ev.rest) {
        currentChord = { root: ev.root, chord: ev.chord, el };
        showChordOnInstrument(ev.root, ev.chord, el);
      }
    }, relSec * 1000);
  });
  scheduleTimeout(() => allChordEls.forEach(c => c.classList.remove("playing")), (totalSec - startSec) * 1000);

  // One click per beat of each bar's own unit — loudest on beat 1, medium on
  // each group start, soft elsewhere (clickLevel, views.js).
  const upcoming = beats.filter(bt => bt.unit >= start);
  if (document.getElementById("metronome").checked) {
    upcoming.forEach(bt => playClick(ctx, ctx.currentTime + bt.sec - startSec, bt.level));
  }

  // Pulse every beat-number marker as playback actually passes it — not
  // gated by the metronome toggle, since it's a visual beat reference
  // independent of whether the audio click is on. Chords already get
  // their own sustained "playing" highlight above, so this only touches
  // the muted numbers (the beats with no chord landing on them).
  upcoming.forEach((bt) => {
    const el = bt.el;
    if (!el || !el.classList.contains("beat-marker")) return;
    const flashMs = Math.min(150, bt.beatSec * 1000 * 0.6);
    scheduleTimeout(() => {
      el.classList.add("beat-flash");
      scheduleTimeout(() => el.classList.remove("beat-flash"), flashMs);
    }, (bt.sec - startSec) * 1000);
  });

  return totalSec - startSec;
}

