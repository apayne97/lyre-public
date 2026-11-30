# 0012: A `-[Chords]` line in a notation block also fills the chord chart

- **Status:** accepted
- **Date:** 2026-11-30
- **Supersedes:** (none; extends 0006, keeps 0009's repeats in agreement)
- **Review by:** (optional)

## Decision
A hand-written `-[Chords]` line in a notation block also produces a chord-chart section with the block's name, so one `Intro:` can hold the staff (`-[Notes]`) and the chart (`-[Chords]`) without writing the chords twice. The line's text is read with the chord-chart grammar (`|` bars, `@beat` and `@beat.16th` pins, unpinned chords spread evenly across the bar), so it means what the same text means in an ordinary chart section. The chart-only bar forms `%`, `-`, `N.C.` and `(3)` are not available in a `-[Chords]` line, because the same line is also read as a staff voice, which rejects them. A `|: ... :|xN` repeat in the block becomes a chart row repeated N times (the chart's `[Nx]` row repeat), so chart playback and notation playback agree. With no hand-written line, `-[Chords] auto` feeds the chart instead: each bar gets its named chords at their positions, and a bar with none holds the previous chord. If a separate chart section with the same name also exists, both stay and the song shows a warning: `Section "Intro" is written twice: once as a chart section and once as the -[Chords] line of a notation block. Both are kept and play one after the other; delete one.`

```
Before (chords written twice)        After (written once)
Intro:                               Intro:
-[Chords] | Dm F@1.4 | F G@2 Dm7@3 |  -[Chords] | Dm F@1.4 | F G@2 Dm7@3 |
-[Notes]  ...                        -[Notes]  ...
Intro:
| Dm F@1.4 | F G@2 Dm7@3 |
```

## Why
Today the same bars are typed once as a tagged line and once as a chart section, and the two copies can drift apart. The tagged line already holds everything the chart needs, so the block can feed both.

## Alternatives considered
- Build the chart row from the notation voice's timed events: always agrees with the staff, and spaces unpinned chords on successive beats where a chart spreads them evenly (`Dm F` is beats 1 and 3 in a chart, 1 and 2 in the voice).
- Keep `auto` out of the chart: its labels are guesses with gaps, but Alex wanted a block with only auto chords to still get a chart.
- Merge or drop the explicit chart section when names match: silently hides one of two things the user wrote.

## Evidence
- Parser: `songs.js` (`parseSongSections`, `parseSectionLines`, `sectionAbbreviationWarnings`); chart playback: `progressions.html` (`buildPlaybackRowSequence`).
- Tests: `test/songs.test.js` ("chords feed the chart" block). Tutorial: `songs-data.txt` Notes entry.

## Consequences
Existing songs with a `-[Chords]` line gain a chart section named after the block (the tutorial's Ode to Joy, Key signature and Repeat Signs sections do). The block's chord line is parsed twice (as a voice and as a chart row), so an unpinned bar with several chords can sit on different beats in the staff and the chart. Lyrics (`>` lines) cannot sit inside a notation block, so a section written this way has no lyrics. The MusicXML importer writes a `Chords:` chart section and no `-[Chords]` line, so it is unaffected.
