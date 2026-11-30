# 0020: Chords get their pitches from one function that voices them low to high

- **Status:** accepted
- **Date:** 2026-11-30
- **Supersedes:** (none)

## Decision
`voiceChord(tones, rootMidi, options)` in theory.js is the only place a chord's tones become pitches. It puts each tone at root + interval (9th, 11th, 13th an octave up, never folded down), orders them low to high, and shifts the whole chord down an octave if it would pass the top key (G#6), never clipping. Chord playback on both the Progressions and Scales pages, the playback highlight and the Progressions piano all use it, with the root in A3..G#4.

## Why
Chord tones already stacked upward (a 9th is 14 semitones), but two things were loose. Add2 and add4 are appended after the 5th although they sit below it, so the Scales page played them out of pitch order (C E G then D). And the two pages used different base octaves (a B chord at B3 on Progressions, B4 on Scales). The planned voicing option (inversions, drop-2, spread) needs one seam to plug into.

## Alternatives considered
- Strict interval stacking (add2 voiced as D5, a 9th above the 5th): reads root-3-5-7-9 but makes add2 and add9 sound the same and moves overlay offsets; not chosen.
- Fixing the order only on the Scales page: leaves the two base octaves apart.

## Evidence
- theory.js `voiceChord`, `chordPlaybackSteps`; views.js `playTones`, `renderPianoStacked`
- test/theory.test.js "voiceChord: ..." (C and B across triad, 7th-13th, altered, sus, add chords)

## Consequences
Future voicings go in as `options.voicing` and still return ascending pitches (inversions then stop the root being lowest, by design). The circle, fretboard and notation labels stay pitch-class/spelling based. A B-rooted chord on the Scales page now plays an octave lower than before.
