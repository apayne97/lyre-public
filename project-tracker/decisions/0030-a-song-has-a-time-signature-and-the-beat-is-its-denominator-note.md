# 0030: Songs and sections have a time signature, `Time: 7/8` and `-[Time] 7/8`, and the beat is the note its bottom number names

- **Status:** proposed
- **Date:** 2026-11-30
- **Supersedes:** (none). It extends the `Beats:` header and the `(N)` bar override in `songs.js`; 0015, 0017, 0018 and 0023 stand unchanged (see Consequences).
- **Review by:** (optional)

## Decision
A song header can say `Time: N/D` (`D` is 2, 4 or 8), and any section can change it with a `-[Time] N/D` line in its body, in the same family as `-[Key]` and `-[Tag]` (0006, 0025: it adds no voice and no staff). The header is the default; a section's `-[Time]` applies to that section only and the next section without one goes back to the header. **The beat is the `1/D` note**: in `Time: 7/8` a beat is an eighth, there are 7 beats in a bar, and they are numbered 1 to 7. Everything that is "per beat" today (beat numbers, `@beat` chord and lyric pins, BPM, the click, `beatWidth`) now means per `1/D` note. `Beats: N` stays valid forever and means `Time: N/4`, so no existing song changes.

- **Grouping** is part of the signature: a bar is split into groups of beats. Defaults: `6/8` 3+3, `9/8` 3+3+3, `12/8` 3+3+3+3, `7/8` 2+2+3, `5/8` 2+3, `5/4` 3+2, every other signature (`4/4`, `3/4`, `2/4`, ...) has no groups, so it looks and sounds as today. Written `Time: 7/8 3+2+2` or `-[Time] 7/8 3+2+2` to override. Groups only affect looks and sound (below), never what a pin means.
- **Display (chosen by Alex):** the chart shows every beat number, and the first beat of each group is drawn heavier. Pins use the plain beat number (`@5`).
- **BPM (chosen by Alex):** `BPM` always counts beats, so 12/8 at BPM 240 is 240 eighths a minute. The header may show the dotted-quarter equivalent as a hint, nothing else.
- **Sub-beat pins:** `@beat.sub` splits the beat evenly into 16ths: 4 per quarter beat (`.1`-`.4`, "1 e & a", unchanged), **2 per eighth beat** (`.1` on the beat, `.2` the "&"). A `.3` in a `/8` song is an error that names the limit.
- **`:N` stays a real note value** (0015): `:8` is an eighth whatever the time signature, so in 7/8 `:8` is one beat and `:4` is two. Nothing in 0015 changes.
- **Changing meter mid-song:** a 4/4 verse and chorus, then a second verse with `-[Time] 7/8`, is one song. Beat unit and units per beat are per bar, read from the bar's section; pins, click, markers and notation take them from the bar, not the song. Bar widths use quarter-note time (`beatWidth` is px per quarter), so a 7/8 bar is drawn 3.5 quarters wide. A `-[Time]` line must come before the section's first bar line; one per section; inside one section the meter changes only through a per-bar override.
- **Tempo across a change (chosen: eighth stays constant):** the 16th-grid speed carries over, so 4/4 at BPM 120 into 7/8 plays 240 eighths a minute. A section can set its own tempo with a `-[BPM] N` line, which counts beats of that section's unit. (Tempo lines are a new, small addition: if `BPM` already has a section form, reuse it.)
- **Per-bar override:** `(N)` keeps its meaning, N beats of the section's unit. New: `(n/d)` is sugar for the same bar length when it is a whole number of the song's beats (`(3/4)` in a `/8` song is `(6)`); anything else is an error. `(a+b+c)` sets that bar's groups (and its length). `(n/d)` may also change the unit for that one bar (a lone `(7/8)` bar in a 4/4 section), by the same per-bar rule.
- **Playback:** one click per beat, loudest on beat 1, medium on each group start, soft elsewhere. `secPerBeat = 60 / BPM`; the internal 16th grid is unchanged (a beat is 2 or 4 or 8 grid units).
- **Notation:** beams run inside a group, never across a group boundary; auto-filled rests split at group boundaries; a note you write may cross one (drawn as written, no warning).
- **MusicXML import** reads `beats` and `beat-type` as is: 6/8 becomes `Time: 6/8`, not "3 quarter beats with a warning". Types 2, 4, 8 are kept; 1 or 16 keep today's convert-with-warning. Import-only (0003), so there is no export mapping to define.

## Why
Today `Beats: N` counts quarter notes only (`songs.js`, header regex near line 1836; `STD_DURATIONS_16THS`, the `beatsPerMeasure * 4` bar length used throughout; `musicxml.js` line ~419 converts or rejects every other signature). A 7/8 bar cannot be written, and 6/8, 9/8 and 12/8 only as 3, 4.5 or 6 quarters. For those meters the eighth *is* the pulse, and pins, beat numbers and the click must land on it.

The one idea that makes this small: the 16th-note grid underneath stays, so almost every length is already stored in 16th units. What changes is the number of units in a beat (`unitsPerBeat`: 8, 4 or 2) and the bar length (`beats * unitsPerBeat`), instead of the hard-coded `* 4`. The places that assume a quarter beat, and what each needs:

| Where | Assumption | Change |
|---|---|---|
| `songs.js` header (`Beats:` ~1836), `parseSongText` return, `parseSongSections(text, beatsPerMeasure)` | one song-wide `beatsPerMeasure` | parse `Time:` and `-[Time]`; the section parser takes a time signature per section; each measure carries `beatsPerMeasure`, `unitsPerBeat`, `groups` (measures already carry `beatsPerMeasure` for `(N)`) |
| `songs.js` bar override `(N)` (~1153) | quarter beats | also `(n/d)` and `(a+b+c)`; per-bar `unitsPerBeat` never differs |
| `songs.js` `parseBarTokens` (~204), even spacing by count | beat `1 + round(i*N/tokens)` | unchanged, N is beats of the unit |
| `songs.js` pins, `posToUnits` (~446), `checkLyricLine` (~341) | 4 sixteenths per beat, `* 4` | use `unitsPerBeat`; sub range `1..unitsPerBeat`; error text names it |
| `songs.js` `STD_DURATIONS_16THS` (~438), `DURATION_NAMES`, `fillGapsAndCompleteMeasure`, `notationBarCount`, `expandNotationRepeats`, `notationPlayPlan`, `parseMelodyVoiceLine`, `parsePercussionVoiceLine`, `parseChordsLine`, `chordsFeedingChart` | whole bar = `beatsPerMeasure * 4` | one `barUnits(bar)` helper; the standard list is already in units, a 7/8 bar (14 units) is "whole bar" like any odd length; rest fill splits at group boundaries |
| `progressions.html` `buildMeasureEl`, `buildBarCaptionEl` (~417-570) | beat markers, 16th ticks at quarter spacing | markers per beat, heavier at group starts, ticks per `unitsPerBeat`; `beatWidth` stays "px per beat" |
| `progressions.html` `playProgression` (~1315), `views.js` `playNotationBlock` (~2192, 2225) | `secPerUnit = 60 / bpm / 4`; click `b % beatsPerMeasure`, one quarter per click | seconds per 16th from the tempo of the bar's section (eighth-constant rule above); click per beat with group accents; the structure/seek timeline sums bar lengths in 16ths, not beats |
| `progressions.html` row layout (~740-860), `beatWidth` | bar width = beats × px per beat | bar width = quarter-equivalents × px per quarter |
| `views.js` `noteValueFor` (1597), `renderCombinedStaff` (1826), `renderPercussionVoice` (1944), `buildNotationBlockEl` (2007) | one `beatsPerMeasure` per block; whole bar `* 4`; beams by beat | per-bar `barUnits`; beam by group; a time-signature glyph at the start and wherever it changes |
| `musicxml.js` (~305-420, 510, 518) | beat-type forced to 4 | as above; header line prints `Time: n/d` when `beat-type` is not 4, else `Beats: n` |
| Header comment in `songs.js` and the Edit-box highlighter (0024) | `Beats:` only | document `Time:`, highlight it and the `(n/d)` prefix |

## Alternatives considered
- **`Beats: 7/8` (extend the old key):** one key, but `Beats: 6/8` reads as "6 beats of 8", and old parsers would silently read `7` as 7 quarters. A new key makes the difference loud. Not chosen.
- **`Beats: 7` plus `Unit: 8`:** two lines that must agree. Not chosen.
- **Dotted-quarter as the beat in 6/8, 9/8, 12/8 (2, 3, 4 beats):** how most players count them and fewer markers, but the requirement is the eighth as beat, pins on every eighth, and one rule for every `x/8`. The pulse feel is kept through grouping marks and click accents instead. A song that wants the big pulse as its beat can still write `Beats: 3` (quarters) as today.
- **Count within the group (`1 2 | 1 2 | 1 2 3`, pins as `@3.2`):** matches spoken counting but collides with `@beat.16th` and breaks "same pin everywhere" (0018). Not chosen (Alex chose all numbers, group starts bold).
- **BPM per group in compound meters:** reads naturally (♩.=80) but makes the rule depend on the meter. Not chosen (Alex chose BPM per beat).
- **A header key per change, `Time: 7/8` repeated mid-song, or `Time:` as a section-heading suffix:** headers sit before the first section, and `-[Key]` / `-[Tag]` already set the pattern for section-level lines (Alex's call). Not chosen.
- **One meter per song:** blocks the 4/4 to 7/8 song. Not chosen.
- **Beat stays constant across a change:** 7/8 at the same BPM would sound twice as fast. Not chosen; a `-[BPM]` line overrides it.
- **`:N` relative to the beat (`:1` = one beat):** would change every existing song and 0015. Not chosen.

## Evidence
- `songs.js`: header regex `Beats:` (~1836), `(N)` override (~1153), `STD_DURATIONS_16THS` (~438), `* 4` bar length in `parseMelodyVoiceLine`, `parsePercussionVoiceLine`, `notationPlayPlan`.
- `progressions.html`: `buildMeasureEl` (~417), `playProgression` (~1315). `views.js`: `playNotationBlock` (~2192-2225), `noteValueFor` (1597).
- `musicxml.js` ~387-420: "can't be written: the grammar counts whole quarter-note beats per bar".
- `songs-data.txt`: all 14 songs use `Beats: 4`, so no data to migrate.

## Consequences
- **Compatibility:** `Beats: N` and `(N)` read exactly as today; a song without either is 4/4. If both `Beats:` and `Time:` are present and disagree, it is a parse warning and `Time:` wins.
- **0015:** unchanged; its `:N` values and "sticky" rule stand. **0017:** unchanged (repeats count bars). **0018:** pins are `word@beat[.sub]`; "`.16th`" now means sub-slot of the beat (2 in `/8`); the last-beat right-align uses the last beat of the bar. Wording only, no supersede needed since the grammar is the same. **0023:** unchanged (a lyric pickup has no length).
- **0024 (unbuilt):** the highlighter and outline must know the `Time:` header, `-[Time]` lines and `(n/d)` / `(a+b+c)` bar prefixes; build 0024 after this one or add them in the same pass.
- **0025:** `-[Time]` is a section line like `-[Tag]`; a hidden (tagged) section's meter still counts for the section after it. **0028, 0029:** none.
- **0027 (unbuilt) must wait for this ADR's build, and needs from it:** a shared `barUnits(bar)` and `unitsPerBeat` (no `* 4`), pin sub range `1..unitsPerBeat`, and length checks against the bar length (a `:4` in 7/8 beat 7 overruns). Its `:N` values and syntax need no change.
- **Tests and tutorials:** each of 7/8, 9/8, 12/8, 6/8, 5/4 gets parse/pin/length/playback-timing tests; `test/tutorials.test.js` needs one feature row for `Time:`, demoed in the rhythm tutorial song.
- Not decided here: swing/shuffle feel in 6/8, and a gradual tempo change (ritardando).
