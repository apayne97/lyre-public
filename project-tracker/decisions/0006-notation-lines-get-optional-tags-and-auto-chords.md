# 0006: Notation lines get optional tags, a shared rhythm line, and auto-named chords

- **Status:** proposed
- **Date:** 2026-11-28
- **Supersedes:** (none; extends 0003, the text grammar stays canonical)
- **Review by:** (optional)

## Decision
A notation voice line (`-` line) may start with a tag: `[Notes]`, `[Chords]`, `[Rhythm]` or `[Key]`. `-[Key] Ab` sets the block's key signature (same names as before) and is another spelling of the standalone `Key: Ab` line, which keeps working. `[Chords]` is required for a
chord line written as bare names (`-[Chords] C | G@3 | Am7`), which removes the per-chord brackets. `[Notes]` and
`[Rhythm]` are optional; untagged lines parse exactly as before. A `[Rhythm]` line applies to every pitch-only line
below it until the next `[Rhythm]` line, so one rhythm serves several voices. `-[Chords] auto` names the chords from
the notes of the other voices: at each note onset the sounding pitches are matched to a triad or 7th (any inversion,
bass breaks ties) and a label is emitted when the chord changes; unmatched moments get no label.

## Why
The bracketed chord line (`[C] | [G]`) was awkward, and a bare `C` would be read as a pitch, so chord lines had no
clean form. A rhythm could only be shared with the one pitch line directly below it. Tags make intent explicit and keep
the parser a thin layer: a tagged chord line is rewritten to the bracketed form, `[Rhythm]` reuses the existing
rhythm/pitch merge, and auto chords produce ordinary chord-symbol events, so rendering, playback and transposition
need no change.

## Alternatives considered
- Infer chord lines without a tag: ambiguous with pitches (`C`, `A`, `G` are both), so needs a tag.
- Spell chord names out as notes on the staff (`[Chords+]`): needs a renderer change; deferred.
- Make `[Rhythm]` sticky without a tag: would change the meaning of existing blocks that follow a rhythm line.
- Auto chord once per bar: loses chord changes inside a bar.

## Evidence
- Parser: `songs.js` (`splitLineTag`, `bracketChordTokens`, `autoChordVoice`, `parseSongSections`).
- Tests: `test/songs.test.js` ("Notation line tags" block).
- Tutorial: `songs-data.md` (Ode to Joy, Auto Chords).

## Consequences
Auto chords only recognise triads and 7ths (no 9ths/11ths/13ths, no slash chords), and a melody over a bass rarely
spells a clean chord at every onset, so labels are sparse for tunes. Review if users expect richer names. A chord name
inside brackets can now contain `-` (`[C-7]`); the dash-chain split ignores dashes inside brackets.
