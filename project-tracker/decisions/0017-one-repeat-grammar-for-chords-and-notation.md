# 0017: Chord rows and notation blocks share one repeat grammar, `|: ... :|xN`; the row suffix `[Nx]` is removed

- **Status:** accepted
- **Date:** 2026-11-30
- **Supersedes:** the `[Nx]` parts of 0014 only (its "a trailing `[Nx]` repeats the line's rows ... same repeat as `:|xN`" bullet, its `[Nx]` example, and its "if `[Nx]` and `|: :|xN` describe different repeats" rule). The rest of 0014, and all of 0009, stand. (0014 is not edited; this ADR says so.)
- **Review by:** (optional)

## Decision
A chord line in a plain chart section takes the same repeat signs as a notation block (0009): `|:` opens, `:|` closes, `:|xN` plays the bars N times in all (default 2, 2 to 32), `:|:` closes and opens. The old trailing `[Nx]` is removed: a chord line or `-[Chords]` line that ends in `[Nx]` is a parse error that gives the replacement.

- **Scope of a repeat:** one source line. A span may cover any run of bars inside a row, may stand anywhere on the line, and a line may have several. A `:|` with no `|:` before it repeats from where the previous repeat ended, or from the line's first bar (0009's rule).
- **`||` row break:** a repeat cannot cross it, in a chart line and in a `-[Chords]` line (0014's rule, unchanged). Put each repeat inside one `||` segment.
- **Stored** as in 0016: `extractRepeatMarks` and `buildRepeatSpans` (the notation code, shared) read the line, and the line's rows are cut at the span edges, each repeated span becoming its own row with `repeatCount: N`. The chart draws it with the existing `×N` label; playback, looping, Wrap, the lit-chord glow and `Structure:` already work on `repeatCount` and need no change. The row-cutting code moves out of `chordsFeedingChart` into one shared function used by chart sections and blocks.
- **Bars** are read in written order first, so `%`, `%N` and `-` copy the bar written just before them, whatever repeat sign sits between. Bar counts, `(3)` beat overrides and the empty-bar warning are unchanged. A repeat of a whole `N.C.` line works (`|: N.C. :|x2`).
- **Lyrics:** a `>` line belongs to the row most recently started, as today. When a chord line was cut into several rows by repeat signs, the `>` lines below it follow 0016's rule instead: split on `||`, one segment per row, `(V1)` applying to all segments. A line that was not cut behaves exactly as before.
- **Sections:** a repeat is inside a section; a section repeats through `Structure:`, unchanged.
- **The error:** every `[Nx]` is reported, with its section and line, in one message together with any other parse error found, so fixing them is one pass:
  `Section "Verse": "[6x]" is no longer a repeat. Write "|: ... :|x6" around the bars to repeat ("Em7 | A7 [6x]" becomes "|: Em7 | A7 :|x6").`

```
Before                                  After
Em7 | A7 [6x]                           |: Em7 | A7 :|x6
Cmaj7 | Dm7 [4x]                        |: Cmaj7 | Dm7 :|x4
-[Chords] C Am | F || G | C [2x]        -[Chords] C Am | F || |: G | C :|x2
Fmaj7 | % | Dm7 G7 | %1 [2x]            |: Fmaj7 | % | Dm7 G7 | %1 :|x2

New, not possible before
C | |: F | G :|x2 | Am       (two bars repeated mid-row; drawn as three rows)
|: C | G :| Am | F           (first two bars twice; ":|" alone means x2)
```

One-time conversion for a song file: `[Nx]` at the end of a chord or `-[Chords]` line becomes `|: ` plus the line's text plus ` :|xN`, where a `||` line needs the signs per segment by hand. Roughly: `sed -E 's/^([^>][^>]*[^ ]) *\[([0-9]+)x\] *$/|: \1 :|x\2/'` (single-segment lines only; lines containing `||` are the ones to check by hand).

## Why
There were two spellings for one idea, and a third rule for which one a `-[Chords]` line honoured. One grammar means text moves between a chart section and a block unchanged, and a repeat can finally cover part of a row. Removing `[Nx]` rather than aliasing it keeps one way to write it.

## Alternatives considered
- Keep `[Nx]` as an alias: two spellings forever, the exact thing this removes.
- Keep rows whole and store `{from,to,times}` on them, drawing sign glyphs inside the row: the better picture, but chart playback, Wrap, the glow and lyric alignment would all learn about spans. Cutting rows reuses what 0016 already does for blocks. Revisit if the extra rows look wrong in real songs.
- A repeat across `||`: a row repeats as a unit, so a repeat across two rows would need a new row group; the error stays.

## Evidence
- `songs.js`: `parseSectionLines`, `extractRepeatMarks`, `buildRepeatSpans`, `chordsFeedingChart`; `progressions.html`: `buildPlaybackRowSequence`.
- Tests: `test/songs.test.js`. Tutorial: `songs-data.txt`.

## Consequences
- A song file that still has `[Nx]` fails to parse until edited, including songs in Drive. The error lists every occurrence.
- A repeat in the middle of a chord line makes extra chart rows; adding a sign can shift 0016 lyric segments to a different row.
- 0014's `[Nx]` bullet and example, and 0016's `[2x]` example, describe syntax that is now an error.
