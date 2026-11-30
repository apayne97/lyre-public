# 0011: A notation block's key signature is the accidentals of a spelled scale

- **Status:** proposed
- **Date:** 2026-11-30
- **Supersedes:** (none; extends 0006, `-[Key]` keeps its names)
- **Review by:** (optional)

## Decision
`-[Key]` and `Key:` accept a tonic plus any scale name from the scale table (`-[Key] E byzantine`, `-[Key] D dorian`), as well as the names that work today (`Ab`, `F#`, `Cm`, `C minor`, `C aeolian`), which are unchanged. The scale is spelled with its own letter steps (one letter per note for 7-note scales) and the signature is the accidental each letter carries, so it is stored as a per-letter set (`{E: -1, A: -1}`) with the tonic and scale, not as a count of sharps/flats. A letter that the scale uses with two different accidentals (a blues or diminished scale) gets no signature accidental, and a tonic that would need a double accidental gets no signature and a warning. Transposing a block re-spells the signature for the new tonic.

## Why
The circle-of-fifths count cannot express a scale like E byzantine (only G♯ and D♯) or D dorian written as C major. The scale table already holds the intervals and letter steps, so the signature can be derived instead of tabulated. The result for every existing major and minor key is identical to the old table (checked for all 30).

## Alternatives considered
- Keep a sharps/flats count and map scales to the nearest circle key: wrong for exotic scales (E byzantine has no such key).
- Let the author list accidentals by hand (`-[Key] G# D#`): works, but duplicates what the scale name already says and does not transpose.
- Draw a signature for non-7-note scales by always using the first accidental of a conflicting letter: hides which form of the note is the exception.

## Evidence
- Spelling data: `theory.js` (`SCALES`, `spellDegree`, `findScaleKey`).
- Today's parser and drawing: `songs.js` (`parseKeySignature`, `transposeNotationBlock`), `views.js` (`renderKeySignature`, `keySignatureAccFor`).
- Design write-up, results table and mockup: `project-tracker/decisions/0011-assets/`.

## Consequences
`block.keySignature` changes from a number to an object, so the renderer, transposition, the MusicXML importer (still writes `Ab`/`Cm` names, unaffected) and their tests move to the new shape. Sharp signatures are drawn on their traditional lines (F5 C5 G5 D5 A4 E5 B4); today they reuse the flat-order table, so keys with sharps shift slightly. Mixed signatures draw flats first, then sharps. Check transposing exotic scales: some tonics (e.g. E♯, F♯ Hungarian major) cannot be spelled and fall back to no signature.
