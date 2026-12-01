# 0027: `[Rhythm]` lines read the sticky `:N` note length

- **Status:** proposed
- **Date:** 2026-11-30
- **Supersedes:** 0015, in part: only its statement that `:N` is not read in `[Rhythm]` lines. The rest of 0015 stands (`:N` in notes lines, still not read in `[Perc]` or `[Chords]`, and a line holding its own `:N` is never taken for a flat pitch line). 0015 is accepted and is not edited.
- **Review by:** (optional)

## Decision
A pin token on a `-[Rhythm]` line can carry a note length, written in the same place and with the same values as on a notes line (0015): the `:N` goes before the `@` pin.

```
-[Rhythm] (:8@1.1 @1.3 @2.1) | :4@1 @2 @3
-[Notes]  C4 D4 E4 G4 A4 B4
```

- **Values and stickiness.** `:1 :2 :4 :8 :16`, with `.` for dotted. A length is sticky along the rhythm line, across `|` bars, until another `:N` replaces it; a pin with no `:N` keeps the length in force. Before the first `:N` the line behaves as today. No new token kinds: a pin is still required on every token, so a rhythm line says where each note starts and, optionally, how long it is.
- **How it is applied.** The rhythm line is spliced onto the pitch line as it is today, only now each pin carries its length: `C4` with the slot `:8@1.1` becomes `C4:8@1.1`, which the existing note parser (`parseMelodyChainLink`, `parseMelodyVoiceLine`) already reads. So lengths, stickiness, the "runs past the barline" error and the allowed values are exactly 0015's, by construction. Each pitch line below a `[Rhythm]` line is spliced afresh, so the sticky length starts empty on every pitch line.
- **What a pitch line may contain.** A pitch line to be paired still holds no `:N`, `@`, `|` or `(`. It may hold:
  - notes: `C4` takes slot `:8@1.1` and becomes `C4:8@1.1`;
  - rests: `R` takes a slot like a note, `R:4@2`; gaps between slots are still filled with rests automatically, as today;
  - chords and chord symbols: `[C4,E4]` becomes `[C4,E4]:8@1.1`, `[Dm7]` becomes `[Dm7]:8@1.1`;
  - tied chains (0006): `C4-C4` is one token, so the length and pin are appended to its last link only (`C4-C4:8@1.1`); the earlier links get their length from the sticky value already in force and their position from the running position, as a pin on the last link does today. This is unchanged behaviour with a length added to the last link; to hold a note across pins write it once with a longer `:N` instead of a tie.
- **A pitch line that has its own `:N` meets a rhythm line with lengths.** That line is not pitch-only (0015), so it is not paired: it is self-timed and keeps its own `:N`, and the rhythm line does not touch it. Two sources of timing for one note are never mixed. Today this happens silently for every `[Rhythm]` line; this ADR adds a warning on the pitch line (`this line has its own :N, so the [Rhythm] line above is not applied to it`).
  - `-[Rhythm] :8@1 @1.3 | :4@1` over `-[Notes] C4 D4 E4` pairs, giving `C4:8@1 D4@1.3 | E4:4@1`.
  - `-[Rhythm] :8@1 @1.3` over `-[Notes] C4:4 D4` does not pair; the notes line plays as `C4:4 D4` and a warning names it.
- **Legato groups.** In `(...)` groups the notes still stretch to meet the next note (a group's last note uses its length); the `:N` length of a non-final note in a group has no audible effect, exactly as on a notes line.
- **Counts and errors.** The count check (a pin per pitch) and every message stay as they are, and a length that does not fit the bar is the same error as on a notes line.
- **Copy rhythm.** The editor's Copy rhythm button (0024) writes these lengths: it emits `@pin` for each note and adds `:N` where the length differs from the one in force, so the copied line plays back with the original durations when pasted over another pitch line.

## Why
A `[Rhythm]` line exists so one pattern can sit over several pitch lines. Without lengths a reused rhythm can only say where notes start; how long each lasts comes from the precision of its pin and from gap-filling, so a pattern of eighths cannot be copied and reused as written. Reading `:N` here lets a copied rhythm keep what it sounds like, and it costs nothing in the parser because the rhythm line is already spliced into the fused note form.

## Alternatives considered
- **Length after the pin (`@1.1:8`).** Reads naturally ("at 1.1, an eighth"), but it is the opposite of notes lines (`C4:8@1.1`) and the splice would have to reorder; one order everywhere is simpler to teach.
- **Bare length slots with no pin (`-[Rhythm] :8 :8 :8 :8`).** Shorter for runs, but a second kind of rhythm token, and a pin per note is what Copy rhythm already produces. Deferred.
- **The pitch line's `:N` overrides the rhythm line's** (or the reverse) when both are present: two writers of one length is hard to read and debug; self-timed lines stay self-timed.
- **A separate `-[Length]` line:** another line type for what the existing token already says.

## Evidence
- Parser: `songs.js` `isRhythmOnlyLine` (rejects `:` today), `mergeRhythmAndPitchLines` (splices pitch before the pin), `isPitchOnlyLine`, `parseMelodyChainLink` (reads `:N` before `@`), the `[Rhythm]` handling in the notation block loop (`stickyRhythm`).
- Related: 0006 (melody lines, rhythm pairing), 0015 (`:N`), 0024 (Copy rhythm).

## Consequences
- `isRhythmOnlyLine` and `mergeRhythmAndPitchLines` change; the error text for a `[Rhythm]` line ("only position pins") should mention lengths.
- An untagged line such as `:8@1.1 @1.3` is now a rhythm-only line and pairs with a following pitch-only line, as the pin-only form does.
- Tests to add: sticky across bars; a pin with no `:N` after one with; a pitch line holding `:N` is not paired and warns; rests, chords, chord symbols and a tied chain splice as above; a length that overruns the bar is an error; legato group; a `[Rhythm]` line without lengths behaves as before.
- The tutorial that owns rhythm gains a demo, and the tutorial feature map a row.
