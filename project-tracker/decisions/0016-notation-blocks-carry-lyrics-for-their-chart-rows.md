# 0016: A notation block's `>` lines are lyrics for the chart rows its `-[Chords]` line makes

- **Status:** proposed
- **Date:** 2026-11-30
- **Supersedes:** (none; extends 0012 and 0014)
- **Review by:** (optional)

## Decision
A section that has both `-` lines and `>` lines is a notation block, and its `>` lines are lyrics for the chart rows that its `-[Chords]` line (hand-written or `auto`) produces. They use the chart's lyric grammar unchanged: `＠beat.16th` pins, `(V1)`/`(V2)` occurrence tags, `|` to split a line across a row's bars. Lyrics are drawn in the chart row only, never on the staff.

- Each `>` line is one lyric line (one verse). It is split on `||` into row segments: the first segment goes on the first chart row, the second on the second, and so on. The rows are the ones the chart draws, so a `||` in the chords line and a row cut by a `|: :|xN` repeat each start a new row. A `[Nx]` repeat is one row, so it takes one segment and shows it once.
- A `(V1)` tag at the start of a line applies to all of that line's segments. Several `>` lines give a row several lyric lines, as in a chart section.
- Fewer segments than rows leaves the later rows without lyrics. More segments than rows is a warning: `Notation block "Intro": a ">" lyric line has 3 row segments (split by "||") but the -[Chords] line makes only 2 chart rows; the extra segments are ignored.`
- A block with `>` lines and no `-[Chords]` line is a warning, and the lyrics are dropped: `Notation block "Intro": lyrics need a -[Chords] line to attach to, so its ">" lines are ignored — add "-[Chords] ..." or "-[Chords] auto".`
- A section whose lines are all `>` is still a standalone lyrics block (unchanged); a section with no `-` lines is still a chart section (unchanged).

```
Before (lyrics need a second, chart-only section)
Intro:
-[Notes] ...
-[Chords] Dm F | G7 | C
Intro (chart):        <- a duplicate-name warning
| Dm F | G7 | C
> la la la | la la | la

After (one block)
Intro:
-[Notes] ...
-[Chords] Dm F | G7 | C || Am | F [2x]
> la la la | la la | la || sing it＠1.1 now
> (V2) second verse | words | here
```

## Why
0012 let one block feed both the staff and the chart so the chords are written once, but it left the chart without words: a block with lyrics needed a second same-name chart section, which warns and duplicates the chords. The chart's lyric grammar already says everything needed, and chart rows are the only place lyrics are drawn, so the block only has to say which row each segment belongs to.

## Alternatives considered
- Attach each `>` line to the `-` line above it: a chords line is often several rows, so one line could not reach row 2, and `>` lines above or below the `-[Chords]` line would mean different things.
- Draw the lyrics under the staff: a second renderer for words, with its own alignment, for text the chart already shows.
- Error instead of warn for `>` lines without `-[Chords]`: the song still renders, and the lyrics are the only thing lost, so a warning is enough.

## Evidence
- Parser: `songs.js` (`parseSongSections`, `chordsFeedingChart`, `parseSectionLines`).
- Tests: `test/songs.test.js` ("ADR 0016" block). Tutorial: `songs-data.txt` Intro and Notes entry.

## Consequences
- Update to 0012's Consequences (dated 2026-11-30): "lyrics (`>` lines) cannot sit inside a notation block" no longer holds, for blocks that have a `-[Chords]` line.
- Segments count chart rows after repeat cuts, so adding `|: :|xN` over part of a chords line's row can shift later segments to a different row.
- A `>` line must start at column 0: an indented line directly under a `-` line is a continuation of it (0010).
