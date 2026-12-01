# 0015: A note token can carry a sticky `:N` duration

- **Status:** accepted
- **Date:** 2026-11-30
- **Supersedes:** (none; extends 0006)
- **Review by:** (optional)

## Decision
In a melody voice line, any note, chord, chord-symbol or rest token can end with `:N` (before any `@` pin) to set its duration as a note value: `:1` whole, `:2` half, `:4` quarter, `:8` eighth, `:16` sixteenth, with a trailing `.` for dotted (`:8.`, `:4.`, `:2.`). The duration is sticky: it stays in force for every later token of the same voice line (across `|` bars and indented continuation lines) until another `:N` changes it. Once a voice line has set one, a token without `@` starts where the previous token ended (previous start + its duration), and a token with `@` starts at its pin but keeps the sticky duration, so the pin's one-part/two-part resolution no longer decides the length. Before the first `:N` on a line, nothing changes. `-[Notes] C4:8 D E F G A B C5` is eight consecutive eighths from beat 1.

```
-[Notes] C4:8. D:16 E:4 F G | R:4 E4:8 G E:4 D:8 C
```

A `:N` is not read in `[Rhythm]`, `[Perc]` or `[Chords]` lines, and a line that contains one is never taken for a flat pitch line to pair with a `[Rhythm]` line. Only note values that already exist (16th through whole bar) are accepted, and a note that would run past the barline is an error.

## Why
Today an eighth can only be written as a pair of 16th pins inside a legato group, or as a dash chain. Runs of equal-length notes, the most common thing in a lead sheet, need a pin on every second note. A sticky duration reads like the music (`C4:8 D E F`), matches how the MusicXML importer sees a voice (one duration per note, mostly unchanged from the last), and keeps positions implicit.

## Alternatives considered
- `/8` or `_8` as the separator: `/` reads as a fraction and already means "slash bass" inside chord brackets; `_` is easy to miss next to a flat. `:` has no meaning inside a note token, and the repeat signs (`|:`, `:|`) need a colon touching a bar line, so the two cannot be confused.
- Duration only on the one token (not sticky): a run of eight eighths would need `:8` eight times.
- A standalone `:8` token that only sets the duration: one more token kind for the same result.
- Allowing `:N` in `[Rhythm]` and percussion lines: those lines are position-only on purpose (0006); deferred.

## Evidence
- Parser: `songs.js` (`parseMelodyChainLink`, `parseMelodyVoiceLine`, `isPitchOnlyLine`).
- Tests: `test/songs.test.js`; tutorial: `songs-data.txt` Notes entry.

## Consequences
`:` now has a meaning inside note tokens; the repeat-sign scan must keep ignoring colons that are not next to a `|`. Triplets (`:8t`) are not covered: they need a finer position grid than 16ths. The MusicXML importer can later write `:N` only when a voice's duration changes instead of a pin per note.

## Update 2026-11-30
Partly superseded by 0027: only the statement that `:N` is not read in [Rhythm] lines.
