# 0018: One lyric grammar: bars split with `|`, pins are `word@beat[.16th]`, crowded text shrinks, a last-beat word ends at the barline

- **Status:** accepted
- **Date:** 2026-11-30
- **Supersedes:** the `@<measure>.<beat>[.<16th>]` pin form and the unsplit-pinned-line rules in the lyric text of `songs.js` (its "Lyrics:" doc comment) and 0016's "`@beat.16th` pins ... `|` to split" wording only where they describe the measure-qualified form. Accepted ADR text is not edited; this ADR says so.
- **Review by:** (optional)

## Decision
A lyric line (`>`) has one of two shapes, and pins exist in only one:

1. **No `|` and no pins:** a flowing line, spread evenly over the row's bars by word count. Unchanged.
2. **Bar-split (has `|`):** one segment per bar, and pins are `word@beat[.16th]`, scoped to the segment's own bar, the same convention a chord pin uses (`@1` is on the beat, `@3.3` is beat 3, the "&"). 

The measure-qualified pin `word@bar.beat[.16th]` is removed. A line with **no `|` that contains any pin** is a parse error. This is what makes `@2.3` unambiguous: in a bar-split line it is only ever beat 2, 16th 3, because the one place it meant bar 2, beat 3 can no longer be written.

### Rules
- **Pin:** a non-space word immediately followed by `@`, then digits (`\S@\d`). Beat is 1 to `Beats`, 16th is 1 to 4. Out of range is a warning, and the pin is clamped to the bar's last 16th.
- **Segments to bars:** segment 1 is bar 1, and so on (unchanged). Fewer segments than bars: the later bars have no words. More segments than bars: the surplus *leading* segments are one pickup phrase hung left of bar 1 (unchanged); a pin inside a pickup phrase is ignored, with a warning. A trailing `|` with nothing after it is ignored (new; it lets a one-bar row with pins be written `word@3 more |`).
- **`(V1)` tags, `||`, repeats (0016, 0017):** the tag is removed first, then the rest is read as above. In a notation block or a chord line cut by repeat signs, the line is split on `||` into row segments and **each row segment is a lyric line** for these rules (so `a | b || c@2` is an error for its second segment: no `|` there). Standalone lyrics blocks (all-`>` sections) have no pins and are unchanged.
- **The error**, one message listing every occurrence together with other parse errors, like 0017. When the old pins can be read as `@bar.beat`, the message gives the converted line:
  `Section "Verse": lyric line "w1@1.3 w2 w3@2.1" has pins but no "|": split it into bars with "|" and write pins as word@beat (was word@bar.beat), e.g. "w1@3 w2 | w3@1". Replace with: "w1@3 w2 | w3@1".`
  The conversion groups pin-to-pin fragments by bar, writes empty bars as empty segments, and moves text before a first `@1.1` pin to a pickup segment (the old rule).
- **Automatic pickup (last beat):** a fragment is a pinned word plus the unpinned words after it up to the next pin. If its pin is in the bar's **last beat** (beat == `Beats`, any 16th: `4`, `4.3` in 4/4; `3` in 3/4; `7` in 7) *and* its natural width from the pin would cross the bar's right edge, it is right-aligned: its right end sits at the bar's right edge minus a 4px pad, so it ends at the barline, leading into the next bar. If it fits, it stays where pinned. Needs no syntax. A mid-row pickup written with a pin in an earlier beat is still not supported.
- **Shrink to fit (never overprint):** per bar and per lyric line, fragments are laid out left to right (an unpinned segment is one fragment at beat 1; text before a segment's first pin is a fragment at beat 1). A fragment's room is from its start to the next fragment's start minus a 4px gap, and the last fragment's room is to the bar's right edge minus the pad. Its font scale is `room / naturalWidth`, capped at 1 and floored at **0.6**. Fragments are fitted right to left, so a right-aligned fragment's final start is known first. The scale multiplies the lyric size (`LyricSize:` header or slider), so the floor is relative to it.
- **Below the floor:** text stays at the 0.6 scale and may overprint, but is never cut or wrapped: lyric text is never hidden. The fragment gets a dotted warning underline (`lyric-crowded`) and a tooltip, "too crowded: shorten it or move the pin", so the author sees where to edit.
- **Refit:** widths are measured in the browser, so the fit re-runs on resize, Wrap on/off, `BeatWidth`, the lyric-size slider, a `(V1)` variant becoming visible, and font load. Light and dark themes do not change widths; the warning underline uses a theme color. The layout math is a pure function in `songs.js` (`fitLyricFragments`), tested in node.

```
Before                                              After
> a lyric line@1.1 with a pin@2.1 on beat@3.1       > a lyric line@1 | with a pin@1 | on beat@1
  (4-bar row, bar.beat pins)                          (bar-split, beat pins)
> w1@1.3 w2 w3@2.1 w4                               > w1@3 w2 | w3@1 w4
> words go@2.3.3 off the beat                       > words | go@3.3 off the beat      (bar 2, beat 3, "&")
> late word@1.4 | next bar                          > late word@4 | next bar   (4/4; "late word" ends at the barline
                                                       if it would cross it, instead of running into "next")
One-bar row:  > word@3 more                         > word@3 more |

Error (no "|", has a pin):   > w1@3 w2 w3@1
Fine:  > flowing words with no pins at all   (spread evenly, as before)
```

Crowded bar, same words either way: `> one two three four five six@4 | seven`. Before, "six" starts at beat 4 and runs into "seven". After, "six" is right-aligned to end at the barline; if "five" would then touch it, "five" shrinks, down to 60%, then the underline.

## Why
There were three ways to place a word (`@bar.beat`, bar-relative `@beat` in split lines, and an unpinned flow), two pin forms that look alike (`@2.3` meant bar 2 beat 3 or beat 2 16th 3 depending on whether the line had a `|`), and captions are absolutely positioned, so they overprinted the next bar. One form that matches the chord pin, plus a fit step, removes all three. Shrinking keeps every word on its beat; right-aligning the last-beat word handles the one case where a word is sung leading into the next bar without a new syntax.

## Alternatives considered
- Keep `@bar.beat` for unsplit lines: the ambiguity remains and the lyric line keeps two grammars.
- Wrap crowded text to a second line: bars would differ in height, which the caption line keeps equal on purpose (`.bar-caption`).
- Clip with an ellipsis: hides lyrics.
- A pickup marker (`^word`) for the last-beat case: more syntax for something the position already says.
- Pushing the next bar's words right instead of shrinking: words leave their beats.

## Evidence
- `songs.js`: "Lyrics:" doc comment, `parseSectionLines`, `attachBlockLyrics`; `progressions.html`: `splitLyricByBar`, `LYRIC_PIN_RE`, `buildBarCaptionEl`, `buildBarUnitEl`; `style.css`: `.bar-caption`, `.lyric-pin`.
- Tests: `test/songs.test.js`. Tutorial and migrated lines: `songs-data.txt`.

## Consequences
- A song with an unsplit pinned lyric line (including songs in Drive) fails to parse until edited; the error gives the converted line. Split lines, flowing lines and standalone blocks parse exactly as before. In this repo only `songs-data.txt` (the tutorial) and a few tests used the old form.
- A word pinned in the last beat that would have run past the barline now moves left and ends at it.
- Very long bars of text shrink; below 60% they show the underline instead of changing.
- The fit depends on rendered widths, so it must be re-run on every layout change; a missed hook shows stale sizes until the next resize.
