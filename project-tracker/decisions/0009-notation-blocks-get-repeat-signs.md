# 0009: Notation blocks get repeat signs (`|:` … `:|`), one repeat structure per block

- **Status:** accepted
- **Date:** 2026-11-29
- **Supersedes:** (none; extends 0006, the tagged text grammar)
- **Review by:** (optional)

## Decision
**Option A** (chosen over B). A notation block may contain repeat signs inside its `-` lines: `|:` opens a repeat, `:|` closes it
(`:|x3` = 3 plays in total, default 2, same meaning as a chart row's `[3x]`), and `:|:` closes one and opens the next. A
`:|` with no opener repeats from the first bar. The repeat structure belongs to the **block**, not to a voice: every voice
shares the same bar numbers, so signs written on any line apply to all voices; a line may omit them, but two lines that
carry different signs are an error. Notes are listed once per **written** bar (a `[Rhythm]` line carries the signs and the
pitch lines below it list their notes once). The parser keeps the voices as written and adds `block.repeats =
[{from, to, times}]` (bar indexes); the renderer draws repeat barlines with dots (and `×N` when N is not 2); Play expands
the repeats. Errors: an unclosed `|:`, nested repeats, an empty repeat, a count below 2, signs that disagree between
lines, and signs on a pitch-only line (those carry no bars). Endings (volta) are not part of this decision.

## Why
A repeated bar currently has to be written out again in every voice and, with the rhythm/pitch split, the pitch list too.
The chart side already has `%` and `[Nx]`, so lead-sheet readers expect a repeat sign in the notation. Keeping the written
events untouched and recording the repeat as block metadata means the staff draws exactly what was written (plus the
signs), transposition (`transposeNotationBlock` spreads the block) and `[Chords] auto` keep working, and only playback needs
an expansion step. The tokens `|:` / `:|` contain a colon, which no pitch, pin, chord or percussion token uses, so they
cannot be confused with notes. A pre-pass turns them into plain `|` before `isRhythmOnlyLine`, `isPitchOnlyLine` and
`mergeRhythmAndPitchLines` run, so those functions and the two-line rhythm/pitch form need no change.

Where the signs live (rhythm vs pitch line): the rhythm line owns the bars, so it owns the signs; a pitch-only line has no
`|` today and stays flat. Notes once per written bar is the only reading under which a repeat means "play the same bars
again", and it is what makes a one-line pitch list reusable.

Playback today is per block (its own Play button, not synced to the main chart Play), so expanding the repeats inside
`playNotationBlock` (shift each event's `pos` by one span length per pass, extend `endPos`, metronome included) is enough.
The main chord/loop engine already expands `[Nx]` itself and is not touched.

MusicXML import (`musicxml.js`) currently warns "Repeat signs or endings are present … not expanded". With this in place
the importer can emit `|:`/`:|` for plain forward/backward repeats and keep warning only for endings and jumps; that
importer change is a follow-up, not part of this decision.

## Alternatives considered
- **Option B, a `-[Repeat] 1-2 x3` directive line** (bar numbers, voices untouched, bracket "3×" drawn above the staff): zero
  interaction with the line-shape tests and a ready lane for later volta brackets, but the repeat is far from the bars it
  affects, bar numbers go stale when a bar is inserted, and it is not the sign people recognise. Same stored model, so it
  can be added later as a second spelling.
- Repeat per voice (voices repeat independently): would need separate staves or a different bar count per voice to draw,
  and playback of out-of-phase voices is rarely what is meant. Rejected; a block is one staff.
- List pitches once per **played** bar: breaks "a repeat plays the same bars again" and makes the pitch line depend on the
  count.
- Expand at parse time (copy the events N times): the staff would show N copies, defeating the sign.
- Allow unclosed `|:` with a warning: ambiguous intent; an error is clearer.

## Evidence
- Implementation: `songs.js` (`extractRepeatMarks`, `buildRepeatSpans`, `expandNotationRepeats`), `views.js` (`drawBarline`, `playNotationBlock`); tests in `test/songs.test.js` ("Repeat signs" block); demo in the Feature Tutorial (`Repeat Signs:`).
- Mockups (drawn result for each option): `project-tracker/decisions/0009-assets/mockup-a.html`, `mockup-b.html`.
- Parser touch points: `songs.js` `parseMelodyVoiceLine` / `parsePercussionVoiceLine` (`split("|")`), `isRhythmOnlyLine`,
  `isPitchOnlyLine`, `mergeRhythmAndPitchLines`, `parseSongSections` (notation branch), `transposeNotationBlock`.
- Renderer: `views.js` `renderCombinedStaff`, `renderPercussionVoice` (barlines), `playNotationBlock` (playback).
- Chart precedent: `songs.js` `REPEAT_SUFFIX_RE` (`[Nx]`) and `%` / `%N` bars.
- Import: `musicxml.js` `barline` handling (the "not expanded" warning).

## Consequences
Adds a `repeats` field to notation blocks and a new pre-pass in the notation branch of `parseSongSections`; every voice line
in a block must agree on signs, which is one more error message. Playback length grows with the count. Volta endings can
later be added as `|1` / `:|2` markers recorded on the same `repeats` entries; nothing here prevents that, but the layout
has to leave room above the staff for the bracket. Check the `×N` label against chord labels when a block has both, and
that the extra dots/thick lines at a barline fit in the minimum bar gap.
