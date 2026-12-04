# 0039: A `Structure:` entry can carry a note, written in square brackets after the entry

- **Status:** proposed
- **Date:** 2026-12-04
- **Supersedes:** (none). It extends the `Structure:` header (see the earlier ADRs on structure) and does not change how an entry resolves to a section.
- **Review by:** (optional)

## Decision
Each entry of the `Structure:` header may be followed by a note in square brackets:

```
Structure: Intro [just the bass], Verse [fingerpicked, light], Chorus [full band], Verse, Chorus [last time: key change]
```

- The note is the text between `[` and the next `]`, trimmed. It cannot contain `]`. Commas inside the brackets do not split entries.
- An entry without brackets has no note, and files written before this change read exactly as before.
- The note belongs to the entry (one pass through the section), not to the section: the same section listed twice can carry two different notes.
- A `[` with no closing `]`, or text after the `]`, stays part of the entry, so the usual "unknown section" error points at it.
- This does not use the `Notes` word: `-[Notes]` stays deprecated (0038) and the header `Notes:` is unchanged.

### Where it shows
- In the Expanded view (one block per entry), the note sits beside that block's chart title (after the title, before the occurrence badge).
- In the normal view a section is drawn once however often it is listed, so it shows the notes of the entries that name it, joined with " / " in played order.
- The Structure nav chips carry the note as their tooltip.
- The setlist page shows it wherever it draws the chart (its chart level); the setlist's own structure strip stays labels only.

### Where it is edited
- In the song editor, a **Section notes…** button opens a dialog with one row per `Structure:` entry (its label and a text field). Saving rewrites the `Structure:` line with the same save code the other header options use (0034). Editing the text by hand works too.
- Transposing, view modes and the Live/Rehearsal hiding of sections keep each note with its entry; a hidden section's entry (and its note) is dropped with it.

## Why
The structure already lists the passes in order, so a note per pass is a note per entry. Writing it on the same line keeps the order and the notes together, so reordering or deleting an entry cannot leave a note pointing at the wrong pass. Square brackets already mean "tag" in this format and cannot occur in a section name.

## Alternatives considered
- A separate `StructureNotes:` header, one value per entry by position: breaks when an entry is added, removed or moved.
- A note line inside the section body: belongs to the section, not to one pass of it.
- Parentheses: already used for abbreviation markers and lyric tags.

## Consequences
- The `Structure:` parser splits on commas outside brackets.
- Section names containing `[` or `]` are no longer allowed in a `Structure:` entry (they are rare, and the parser warns).
- Tests: parse with and without notes, comma inside a note, unterminated bracket, hiding a section, editor round trip.
