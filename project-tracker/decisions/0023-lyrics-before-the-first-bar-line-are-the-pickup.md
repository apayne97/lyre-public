# 0023: In a bar-split lyric line, the words before the first `|` are the pickup; a leading `|` means there is none

- **Status:** accepted
- **Date:** 2026-11-30
- **Supersedes:** 0018's rule that a pickup phrase is the surplus *leading* segments when a line has more segments than bars (the "Segments to bars" bullet), and nothing else in 0018: pins, the last-beat right-align, shrink-to-fit and the `|` bar split stand. Accepted ADR text is not edited; this ADR says so.
- **Review by:** (optional)

## Decision
A bar-split lyric line (it has a `|`, 0018) says whether it has a pickup by how it starts, not by counting segments:

- **It starts with words** (after any `(V1)` tag): the words before the first `|` are the **pickup phrase**, and the segments after it are bars 1, 2, 3, and so on. Where the phrase is drawn is set by the next rules.
- **It starts with `|`:** there is no pickup. The first segment after the `|` is bar 1.
- A line with no `|` is a flowing line, unchanged. A trailing `|` with nothing after it is ignored, unchanged (0018).
- **One pickup.** There is exactly one, before the first bar. More segments than the bars cover is the 0016 warning (the extra segments are ignored); it is no longer read as a longer pickup.
- **Mid-line pickups stay as they are:** a word sung into the next bar is the end of the previous bar's segment (`midnight And | something ...`), right-aligned at the barline by 0018's last-beat rule or placed with a pin.
- **Where a pickup is drawn:** a pickup is sung in the bar played just before the line's first bar, so it is right-aligned to the end of that bar (0018's last-beat drawing). If no bar comes before (the first lyric line of a section, nothing earlier), it is drawn in the **gutter**, an empty space left of the row's first bar.
- **Under a repeated row (0021):** each lyric line is a pass, so line 2's pickup is drawn at the right end of line 1's last bar, line 3's at the end of line 2's, and so on. When the next line goes to a later row (the last pass written as its own row), its pickup is drawn at the end of the previous line's last bar, on that line. Only the first line's pickup goes in the gutter. A verse tag counts its own lines.
- **The gutter** has the same width on every row of a section that has one, sized to the widest gutter pickup (shrunk by 0018's fit rule to 0.6 of the lyric size), so all rows' bars line up. A section with no gutter pickup keeps today's margin. A pickup never clips or overlaps the section tag.
- **To sing the pickup inside a rest bar** (a leading `N.C.` bar) write it as bar 1's segment, with a leading `|`: `> | It's close to | midnight And | ...`.

```
|: N.C. | G7 | G7 | D-7 | D-7 :|x3

Before (count rule)                              After
> It's close to | midnight And | ... | dark      > | It's close to | midnight And | ... | dark
  4 segments, 5 bars: the words sit in the         leading "|": no pickup; "It's close to" is bar 1 (the N.C. bar)
  N.C. bar because they are bar 1

G7 | G7 | D-7 | D-7          (no N.C. bar; the words start before the first chord)
Before:  > It's close to | midnight And | something evil's lurking in the | dark | |
After:   > It's close to | midnight And | something evil's lurking in the | dark
  "It's close to" is the pickup, in the gutter left of bar 1; the line has 3 bars of words and matches 0022's count
```

```
|: G7 | G7 | D-7 | D-7 :|x3 | G7 | G7 | D-7 Bb△7 | A-7
> (V1) It's close to | midnight And | something evil's lurking in the | dark
> (V1) Under the | moonlight You | see a sight that almost stops your | heart
> (V1) You try to | scream But | terror takes the sound before you | make it
> (V1) You start to | freeze As | horror looks you right between the | eyes You're@3 paralyzed

 gutter | G7 | G7 | D-7 | D-7 :| x3
 It's close to  midnight And  something evil's ... dark          Under the   <- line 1, then line 2's pickup
                moonlight You see a sight ...      heart         You try to  <- line 2, then line 3's pickup
                scream But    terror takes ...     make it       You start to <- line 3, then line 4's pickup
 gutter | G7 | G7 | D-7 Bb△7 | A-7
                freeze As     horror looks ...     eyes You're paralyzed   <- line 4 on its own row
```

### Reading the old lines
A song written to 0018 has lines that start with words and mean bar 1. Under this ADR they are one bar late, and 0022's warning names it: a line that starts with words now gets the hint `If "'Cause this is" is bar 1, start the line with "|".` once per line. A line that is one segment longer than its bars (the old pickup) is unaffected. One-time conversion: add `| ` after the `>` (and any tag) of a lyric line that has a `|`, starts with words, and has as many segments as bars.

## Why
The pickup is the part of a phrase that is sung before the chord, and the words before the first barline already read that way in the text. Counting segments made the pickup an accident of how many bars the chords had, so adding or removing a chord bar changed what a lyric line meant, and nothing said so. A line's first character now says it.

## Alternatives considered
- Keep the count rule and add a `Pickup: yes` header: a pickup that depends on a song setting rather than on the line, and the count problem stays.
- A caret (`^`) or `@0.beat` pin to mark pickup words: more syntax; the first barline already marks the same boundary.
- A default word count or a pronoun list for auto-wrapping: pickups here run from one word to three, so no rule fits every line.
- Treat an N.C. lead bar as the pickup automatically: a rest bar can also hold words on its own beats.

## Evidence
- `songs.js`: `attachBlockLyrics`, `parseSectionLines`, `checkLyricLine`; `progressions.html`: `splitLyricByBar`.
- Tests to add: `test/songs.test.js`, an "ADR 0023" block (words first = pickup, leading `|` = none, one pickup only, a pickup per pass, N.C. bar 1, a flowing line unchanged). Tutorial: a `Notes:` line, and `songs-data.txt` lines rewritten to the new start.

## Consequences
- A lyric line that is split with `|` and starts with words changes meaning, including songs in Drive; 0022's warning gives the fix. In this repo only `songs-data.txt` and a few tests use such lines.
- Relates to 0022: its "more segments than bars" warning reads "more than the bars plus the pickup" once both are accepted.
- Relates to 0021: the pickup belongs to the pass (the lyric line), not to the row, and is drawn on the previous pass's line.
- Drawing a pickup on another lyric line's row makes the lyric lines of a repeated row depend on each other, so playback of one verse's line reads the next one's first words.
