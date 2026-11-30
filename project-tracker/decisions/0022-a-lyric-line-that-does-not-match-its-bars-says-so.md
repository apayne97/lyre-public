# 0022: A bar-split lyric line whose segments do not match its bars says so, in a warning and on the chart; a hung-left pickup stays on screen

- **Status:** accepted
- **Date:** 2026-11-30
- **Supersedes:** the silence in 0016 ("Fewer segments than rows leaves the later rows without lyrics") and 0018 ("Fewer segments than bars: the later bars have no words"; "the surplus *leading* segments are one pickup phrase hung left of bar 1") where they say nothing is reported. The meaning of both rules is unchanged. Accepted ADR text is not edited; this ADR says so.
- **Review by:** (optional)

## Decision
A bar-split lyric line (it has `|`, 0018) is compared with the bars it covers: the bars of the chord row it is on, or of all the rows it fills when it is split on `||` (0016). Two mismatches are reported, and only these:

1. **Fewer segments than bars** (the last bars get no words).
2. **More segments than bars** (the leading surplus is hung left of bar 1 as a pickup, 0018).

### Warning
One parse warning per mismatching line, in the same place and form as the other lyric warnings, with both counts and what the app did:
- `Section "Chorus": a ">" lyric line has 9 bar segments but its chord rows have 10 bars; bar 10 has no words. Add a "|" where a word splits across a barline, or write an empty segment ("| |") for a bar left blank on purpose.`
- `Section "Chorus": a ">" lyric line has 10 bar segments but its chord rows have 9 bars; the first segment ("'Cause this is") is hung left of bar 1 as a pickup. If that is wrong, a "|" is one too many.`

A line is silent when its count matches. A line meant to be short is written out to the full count with empty segments (`| |`), which then matches, so there is no separate mute. A trailing `|` with nothing after it is still ignored when counting (0018).

### On the chart
- A bar with no words, on a line that mismatched as in 1, is drawn with a faint dashed outline on its caption line (`lyric-missing`). A line that matched, or that wrote empty segments, shows nothing.
- A pickup phrase carries no label: it is plain text. (A small `pickup` tag was part of the first version and was dropped after seeing it on the chart; Alex, 2026-11-30.)
- The tag, the outline and the warning each show on their own: the chart marks show even where warnings are hidden.

### The pickup stays on screen
A pickup phrase is drawn inside the chart's left margin, which grows to fit it: its width (shrunk by 0018's fit rule down to 0.6 of the lyric size) is reserved to the left of the first bar, and the rest of the row shifts right by the same amount. It never clips at the container edge and never overlaps the section tag (`C1`, `V2`). Rows without a pickup keep the margin they have today.

```
Before (9 segments, 10 bars)                After (same line)
> a | b | c | d | e | f | g | h | i         warning: 9 bar segments, 10 bars; bar 10 has no words
  chart: bar 10 blank, no message             chart: bar 10 dashed outline

Before (10 segments, 9 bars)                After
> 'Cause this is | thriller, | ...          warning: first segment hung left of bar 1 as a pickup
  pickup clipped at the left edge,            chart: pickup phrase fully visible,
  over the C1 tag                             margin widened
```

## Why
Both mismatches are legitimate, and so look identical to a mistake: a short line for a verse that does not cover every bar, a pickup before bar 1. In practice the fix was found by trial: a word split across a barline (`to|night`) needs one more `|`, and nothing said that the line was one segment short. Saying what the app did, with the counts, lets the author see the missing or extra barline at once. Marking the bars on the chart shows it where the author is looking, and the warning gives the exact fix.

## Alternatives considered
- Keep silence and rely on the author counting: what happened.
- Warn only on too few segments: pickups are the other half of the same off-by-one, and they were the part that clipped.
- A special mute marker for an intentional short line: empty segments already say "blank on purpose" without new syntax.
- Fail to parse on a mismatch: many existing lines are short on purpose, and the chart still renders.
- Chart marks only: easy to miss in a large song, and gives no hint of the fix.

## Evidence
- `songs.js`: `attachBlockLyrics`, `parseSectionLines`, `checkLyricLine`; `progressions.html`: `splitLyricByBar`, `buildBarCaptionEl`, `buildBarUnitEl`; `style.css`: `.bar-caption`, `.lyric-pin`.
- Tests to add: `test/songs.test.js`, an "ADR 0022" block (fewer, more, equal, empty-segment-silenced, trailing `|`, a split-on-`||` line, a pickup under a repeated row).
- Tutorial: the blank-bars demo (empty segments) in Tutorial 2.

## Consequences
- Songs with a short or pickup lyric line now warn once per line (including songs in Drive) until the line is written to the full count; nothing else about how they draw changes.
- A row with a pickup is wider on the left; wrapped layouts re-measure with it.
- Relates to 0021: for a row repeated `xN`, the line's bars are those of the row it was given, not the passes.
