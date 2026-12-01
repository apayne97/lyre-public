# 0026: In the expanded view, a section's first-line pickup hangs on the last bar of the previous section in `Structure:` order

- **Status:** proposed
- **Date:** 2026-11-30
- **Supersedes:** the gutter half of 0023's "Where a pickup is drawn" bullet, only for the first lyric line of a section in the expanded view when the section has a predecessor. 0023's other rules stand: a leading `|` means no pickup, a pickup is the words before the first `|`, a later line or pass hangs on the previous one, the gutter is the fallback. Accepted ADR text is not edited; this ADR says so.
- **Review by:** (optional)

## Decision
A pickup is sung in the bar played just before the line's first bar (0023). For the first line of a section that bar belongs to the section played before it, so in the **expanded view** (one block per `Structure:` entry, in played order) the pickup is drawn right-aligned at the end of the **last bar of the previous section occurrence**, instead of in the gutter.

- **Predecessor.** The occurrence just before it in `structureOccurrences(song)` (the same list the expanded view draws, so labels and `resolveStructureEntry` resolution are shared; an unknown entry is already dropped with a warning, so it is never a predecessor). The target is the **last bar of the last row** of that occurrence, as it is drawn: the last pass of a repeated row (0021), the last drawn row.
- **Normal view is unchanged.** A section drawn once may follow different sections, or open the song, so there is no one predecessor. Its first-line pickup stays in the gutter, as in 0023. (Alex chose this over first/last/agree rules, 2026-11-30.)
- **Which caption line of the predecessor.** In order:
  1. the line with the **same tag** as the pickup line (`(V1)` on both), as 0023 already does inside one section;
  2. otherwise the first caption line of that bar that holds no hung pickup yet;
  3. if the bar has no caption line at all (an instrumental chorus), a caption line holding only the pickup is added to that bar.
  Two pickup lines of one section (stacked `(V1)`, `(V2)`) therefore land on two different lines when the predecessor has two, and on the pickup-only line otherwise. Only the lines kept for that occurrence count, after the tag filter for the occurrence and 0025's view filter.
- **No predecessor.** The first occurrence in the (visible) sequence has none, so its pickup goes in the gutter, unchanged. The same holds when every earlier occurrence is hidden in the current view (0025: hidden sections are skipped, so the predecessor is the previous *visible* occurrence).
- **A pickup moved out of the gutter takes no gutter space.** A section whose pickups all hang elsewhere draws with no gutter; the gutter width rule of 0023 sizes only over gutter pickups left in the section.
- **Passes (0021).** Pass 1 of the first row hangs on the predecessor; passes 2, 3, ... of that row still hang on the previous pass's last bar in the same row, as in 0023. If the predecessor's last row is repeated `xN`, the pickup hangs on the last pass's line only (the words sung just before the verse).
- **Fit.** The words are right-aligned at the barline and shrink to 0.6 under 0018's fit rule against the predecessor's own last-bar words; below that they get the same `lyric-crowded` underline.
- **Warning.** If the predecessor has no bar to hang on (a lyrics-only `[...]` section, an empty row), the pickup falls back to the gutter and the parse warns once: `Section "Verse": the pickup "Very super-" has no bar to hang on in the section before it ("Intro" in Structure); it is drawn in the gutter.` A song without `Structure:`, or any pickup under a normal view, never warns here.
- **Playback and glow.** Nothing changes. Row and bar order, looping and the lit-chord glow follow the chord elements (`leadsheetRowChordEls`/`leadsheetRowBarEls`), and the hung words are caption text inside the predecessor's last bar, outside both arrays. During playback of that bar the next verse's first words show under the chord, which is when they are sung. Each drawn copy of the predecessor holds its own pickup, so the chorus before verse 2 and the chorus before verse 3 each show their own next verse's words (the last chorus shows none if nothing follows).
- **Implementation note (not binding).** The expanded view draws occurrences in order, so the predecessor's DOM exists when the next one is drawn: keep each occurrence's drawn rows, and run the hang for the first row's pickup lines against the previous record, where `drawSection` now calls `addGutterPickup`.

```
Structure: V1, C, V2, C, V3, C
Verse:   | D7 | D7 | ...      > (V1) Very super- | stitious, writing's on the wall
Chorus:  | ... | A7           > When you believe in things that you don't understand ...

Expanded view
  V1   gutter "Very super-"  | D7 | ...                       no predecessor -> gutter
  C1   ...                       | A7  "Very super-"           V2's pickup, tag (V2)
  V2   (no gutter)           | D7 | ...
  C2   ...                       | A7  "Very super-"           V3's pickup
  V3   (no gutter)           | D7 | ...
  C3   ...                       | A7                          nothing follows

Normal view: Verse once, gutter "Very super-" (as today); Chorus once, nothing hung.
```

## Why
Where the pickup is sung is the last bar of what came before, and the song already says what came before in `Structure:`. The gutter was a stand-in for "no bar before", which stops being true once the expanded view shows the sections in order. In a song like Superstitious the first words of verse 2 are sung over the chorus's last A7, and now the chart shows it there.

## Alternatives considered
- **A pin-like marker** on the line (`> (V1) <<Very super- | stitious ...`, or `@-1` on the words): explicit and works in the normal view, but it is new syntax for what `Structure:` already says, and the same pickup would be marked wrong when the order changes.
- **A per-section header** (`PickupInto: Chorus`): names one predecessor for the section, so it cannot be right for a verse that follows both the intro and a chorus, and it duplicates `Structure:`.
- **Apply it in the normal view too** (first, last, or only-if-all-agree predecessor): the normal view draws a section once, so it would show a pickup under a predecessor that is true for only some occurrences. Left out until it is wanted; the rule above does not rule it out.
- **Keep the gutter everywhere:** the chart is right for a verse after an intro, and wrong where the pickup is on the chorus's last bar.

## Evidence
- `progressions.html`: the pickup block after the row loop in `drawSection` (`addHungPickup`, `addGutterPickup`), which places pickups inside one section only; the expanded loop over `structureOccurrences(song)`.
- `songs.js`: `structureOccurrences`, `resolveStructureEntry`, `occurrenceIndexForTag`; 0016 (tags), 0018 (fit), 0021 (passes), 0022 (gutter and crowding), 0023 (pickup), 0025 (hidden sections and lines).
- Tests to add: `test/songs.test.js`, an "ADR 0026" block: predecessor lookup from `Structure:` (first occurrence has none, a repeated section, an unknown entry skipped, a hidden section skipped), the no-bar warning, and a pure helper that returns the target for each pickup line. Tutorial: a line in the song that owns pickups (0023's), with an expanded-view note.

## Consequences
- A song whose verse pickups start in the gutter now shows them on the chorus in the expanded view: the chorus row reads words that belong to the verse. The normal view still shows the gutter.
- In the expanded view an author cannot ask for the gutter on a first-line pickup that has a predecessor; if that is wanted, a per-line opt-out can be added later.
- Relates to 0023's last consequence: a section now depends on its neighbour in `Structure:` order, so reordering `Structure:` re-draws which bar holds the words.
- Relates to 0025: filtering sections changes the predecessor; the pickup moves with the view.
- The chorus's last bar can be crowded (a pickup and the chorus's own last words share a bar); 0018's shrink-to-fit and `lyric-crowded` already cover it.
