# 0021: Under a repeated chart row, each `>` lyric line is one pass of the repeat

- **Status:** proposed
- **Date:** 2026-11-30
- **Supersedes:** the "Lyrics" bullet of 0017 only (the rule that a `>` line under a chord line cut by repeat signs is split on `||`, one segment per row). The rest of 0017, and 0016 and 0018, stand. (0017 is not edited; this ADR says so.)
- **Review by:** (optional)

## Decision
When a chord line is cut into several rows by repeat signs (0017), the `>` lines under it fill **slots**, not rows. A row with no repeat has one slot. A row repeated `xN` has N slots, one per pass. A lyric line takes the next free slot, in source order, and is drawn on that row marked with its pass number.

```
|: G7 | G7 | Dm7 | Dm7 :|x3 | G7 | G7 | Dm7 Bbmaj7＠3 | Am7
> (V1) It's＠3.3 close＠4 to | midnight And＠4.3 | something evil's lurking in the | dark     -> row 1, pass 1
> (V1) <words for the second time through>                                                  -> row 1, pass 2
> (V1) <words for the third time through>                                                   -> row 1, pass 3
> (V1) <words for the four rest bars>                                                       -> row 2
```

- **Slots per tag:** a `(V1)`, `(V2)` tag, or no tag, counts its own slots, so each verse fills the row's passes separately. The tag still means "which verse" and not "which pass".
- **`||` still works:** a line is split on `||` into row segments as in 0016. The first segment takes the next free slot of the first row that still has one, the second segment the next row, and so on. A line of one segment, with no `||`, goes to the first row that still has a free slot. A line that wants to start on a later row writes the earlier rows as empty segments (`> || words for row 2`).
- **Each segment is a lyric line** for 0018's rules (`|` bar split, `＠beat` pins, fit to the bar), unchanged.
- **Fewer lines than slots:** the later slots are empty (a verse that is sung the same each pass can be one line; it is drawn on pass 1 only).
- **More lines than slots:** a warning, and the extra lines are ignored: `Section "Verse": a ">" lyric line has no free pass to go on (the chord line makes 4 slots for (V1): row 1 x3, row 2 x1); the extra line is ignored.`
- **New warning:** when a chord line was cut into several rows and a lyric line has fewer `|` bar segments than its row has bars, and no `||`, the warning names the row and its bar count, so a line meant to span two rows (`| a | b | c | d | e | f | g | h`) is told it fills only the first: `Section "Verse": a ">" lyric line has 8 bar segments; row 1 has 4 bars. Split a line into rows with "||", or write one line per pass.`
- **Drawing:** a repeated row shows its lyric lines stacked under it in pass order, each prefixed `1.`, `2.`, `3.`. A row with one lyric line and no repeat looks as before. A repeated row with a single line shows it with no number. Playback, looping and the lit-chord glow do not change.
- **Unchanged:** a chord line that is not cut by repeat signs, notation blocks without a repeat sign, and a `[...]` section. Rows that are one slot behave as before: stacked stanzas under a single row for different verses still work, through the tag rule above.

## Why
A repeat of `xN` is the same bars sung N times, usually with different words each time, so a pass is the natural unit of lyrics; a row is only a drawing detail made by cutting the line. With 0017 a lyric line had to say which row it was on using `||`, which is invisible when the cut came from a repeat sign: four plain lines all landed under row 1 and row 2 stayed blank. Filling slots in order makes the common case (one line per pass, then the rest) work with no marker, and `||` remains for the case where one line spans rows.

## Alternatives considered
- Keep 0017 and only add the warning: the surprise becomes visible, but a per-pass song still needs hand-placed `||` lines and has no way to show the same row sung three times.
- Flow a line's `|` bars across the cut rows with no `||`: right for one continuous verse, wrong for per-pass words; and a line that ends exactly at a row edge is ambiguous.
- Explicit pass tags (`(P1)`): clear, but more syntax for what line order already says; can be added later if a pass needs to be left blank.

## Evidence
- `songs.js`: `parseSectionLines` (`cutLine`), `attachBlockLyrics`, `splitRowsAtRepeats`; `progressions.html`: chart row drawing and `buildBarCaptionEl`.
- Tests to add: `test/songs.test.js`, an "ADR 0021" block (slots per tag, `||` start row, extra-line warning, short-line warning).

## Consequences
- A cut chord line with several untagged or same-tag `>` lines no longer stacks them all under row 1; they spread over the passes and the next rows. A song written against 0017 that wanted stacked stanzas under a repeated row must tag the verses `(V1)`, `(V2)`.
- Row lyric data gains a pass index; the drawing and the row-lyric tests change with it.
- A repeated row can show up to N lyric lines per verse, so the chart may grow taller under it.
