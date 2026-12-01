# 0029: The piano voicing is one option that voiceChord applies to view and audio

- **Status:** proposed
- **Date:** 2026-11-30
- **Supersedes:** (none)

## Decision
A voicing is chosen by name and applied inside `voiceChord(tones, rootMidi, options)` (ADR 0020) through `options.voicing`, so the Progressions piano, the chord playback and the playback highlight always show and sound the same notes. The first set of names is: root position (today's default), 1st/2nd/3rd inversion, shell (bass root and 7th, 3rd above), rootless A (3-5-7-9, 13 for dominants), rootless B (7-9-3-5) and bass root + full chord. Rootless, shell and bass voicings put the root as a separate bass note below the right-hand notes.

Every voicing still returns pitches in ascending order, still shifts the whole chord down whole octaves rather than clip at the top key, and is built from the already transposed chord, so the same shape is used in every key.

The choice is a "Voicing" dropdown beside the instrument picker on the Progressions page, remembered in the browser like the instrument choice. A "Smooth" switch next to it, when on, picks among the voicings that fit the chosen family (rootless A or B, inversions) the one whose right-hand notes move least from the previous chord, replacing the unused `voiceChordJazz` experiment in views.js. Smooth voicing is computed by walking a song's chords in order in a separate function that calls `voiceChord` per chord; `voiceChord` itself stays stateless.

A later, separate step adds a voicing explorer section on the Scales page chord view that lists all voicings of the shown chord on small keyboards with a play button.

## Why
Alex wants to see and hear how a chord is voiced on piano (inversions, rootless jazz voicings, shells, bass plus chord) and how a progression moves smoothly between them. ADR 0020 made `voiceChord` the single seam, so adding the option there keeps view and audio from diverging again. A dropdown on the piano is the smallest control that shows an effect immediately.

## Alternatives considered
- A `Voicing:` song header or per-chord override (`Cmaj7/E`, `Cmaj7@v2`): carries the choice with the song but adds grammar to the parser and songs-data; not chosen for the first step.
- Voicing only on the piano picture with audio left in root position: simpler, but what is shown would not match what is heard.
- The explorer section first: good for learning, but the choice would not reach the song's piano or playback.
- Smooth voice-leading inside `voiceChord`: needs the previous chord, which would make the one pure function stateful.

## Evidence
- theory.js `voiceChord`, `chordPlaybackSteps`; views.js `renderPianoStacked`, `playTones`, `voiceChordJazz` (unused), `renderPianoVoiced` (unused)
- ADR 0020 (ascending rule, `options.voicing` seam)
- Throwaway HTML mockups of the dropdown with Smooth (ii-V-I with rootless A/B) and of the explorer, reviewed with Alex

## Consequences
Inversions and bass-note voicings break "root is lowest" by design (ADR 0020 already says so). Pitch-class based views (circle, fretboard, notation labels) are unchanged. The bass note of rootless/shell voicings may sit below A3, so the piano window's lower bound and `CHORD_VOICE_MAX_MIDI` handling need checking. The Scales page chord playback uses the same function, so it must either offer the control or stay on the default.
