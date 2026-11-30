# 0014: A `-[Chords]` line has exactly the chord-chart grammar and is read once

- **Status:** accepted
- **Date:** 2026-11-30
- **Supersedes:** (none; extends 0012 and keeps 0009's repeats in agreement)
- **Review by:** (optional)

## Decision
A hand-written `-[Chords]` line in a notation block is read once, by the chart parser, and means exactly what the same text means in an ordinary chart section. The staff's chord labels are built from those same parsed bars, so the staff and the chart always agree (`Dm F` is beats 1 and 3 in both). This replaces the second, bracket-based parse that 0012 described, and lifts 0012's list of unavailable forms:

- `%`, `%N`, `-` and `N.C.` work. `%`/`%N` arrive expanded; a `-` bar draws no new label on the staff; an `N.C.` bar draws an "N.C." label (silent in playback).
- `||` breaks the chart row, and a trailing `[Nx]` repeats the line's rows. `[Nx]` is the same repeat as `:|xN` on those bars and joins the block's repeats, so notation playback repeats them too. If `[Nx]` and `|: :|xN` describe different repeats for the same bars, the block is an error.
- `(3)`-style per-bar beat counts are an error in a block for now: "per-bar beat counts such as (3) aren't supported in a -[Chords] line yet". Every voice in a block shares one bar length.
- An empty bar (`Dm | | G`) is still skipped, but now produces a warning. This also applies to a plain chord section, which shares the parser.

`-[Chords] auto` is unchanged.

```
-[Chords] Dm F | % | G7 | - | N.C. | C [2x]
  staff labels:  Dm  F    Dm  F    G7        N.C.    C        (no label on the "-" bar)
  chart row:     6 bars, repeated twice, same as  |: ... :|x2
```

## Why
The grammar of a chord section and of a `-[Chords]` line should be the same, so text can move between the two without changing meaning. Reading it twice, once as a staff voice and once as a chart row, made some chart forms fail with a confusing "couldn't parse as a chord symbol" and let the two spacings drift apart.

## Alternatives considered
- Keep the two parses and teach the staff voice each chart form: two grammars to keep equal, which is the drift we are removing.
- Build the chart from the staff voice (rejected already in 0012): the chart-only forms have no staff equivalent.
- Support `(3)` now by giving the block per-bar lengths: every voice and the renderer assume one bar length, so a larger change; deferred.

## Evidence
- `songs.js`: `parseChordsLine`, `parseSectionLines` (empty-bar warning), `chordsFeedingChart`; `views.js`: `chordLabelText`.
- Tests: `test/songs.test.js` ("ADR 0014" block). Tutorial: `songs-data.txt` Chart Bars section and the "Chords written once" note.

## Consequences
- Staff label positions for an unpinned multi-chord bar move: `Am7 F#m` is beats 1 and 3, no longer 1 and 2.
- A staff chord label has a duration up to the next label or the end of its bar, not a fixed quarter note; playback still sounds each chord as a quarter-note hit.
- An `N.C.` label is a chord symbol with `nc: true` and no root; code that reads `chordSymbol.root` must check `nc` first (transposition and the renderer do).
- A chords line is no longer a staff voice built from bracketed tokens; `bracketChordTokens` is left in `songs.js` for any other caller.
