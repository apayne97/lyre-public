# Key signatures from scale names: design (worker 0028)

Mockup: `project-tracker/decisions/0011-assets/key-signatures-mockup.html`. Draft ADR: `0011-key-signatures-come-from-the-scale.md` (proposed).

## 1. Matching the name after `[Key]`
`-[Key] <tonic> <rest>`: if `<tonic>` is `[A-G][#b]?` and `<rest>` is accepted by `findScaleKey` (so `dorian`, `harmonic minor`, `byzantine`, and the aliases `ionian`→major, `aeolian`→minor), use that scale. Otherwise fall back to today's parser (`Ab`, `F#`, `Cm`, `C min`, `C minor`, `C aeolian`). Both routes give the same answer for the old names: verified for all 30 circle-of-fifths keys. `Key:` lines use the same parser. `-[Key] C major` / `C ionian` newly work.

## 2. Data shape
`block.keySignature = { accidentals: { E: -1, A: -1 }, tonic: "C", scale: "minor" }` (letter -> +1/-1; natural letters omitted). `{ accidentals: {} }` means none. Replaces the signed count; `keySignatureAccFor(letter, sig)` becomes a lookup, `keySignatureWidth` counts the keys.

## 3. Spelling rule
For each degree use `spellDegree(tonic, interval, letterStep)` with the scale's own `letterSteps`. Rejected (no signature + a song warning) if any degree needs a double accidental, since spellDegree would respell it onto another letter (G# major, Altered on Bb, Whole Tone on F#). A letter used with two different accidentals (blues G♭/G, dim scales) gets none; the notes print their own accidentals.

## 4. Drawing (`views.js`)
- Ordinary signature (what the circle-of-fifths gives): same left-to-right order as today (flats B E A D G C F, sharps F C G D A E B).
- Sharps move to their traditional lines F5 C5 G5 D5 A4 E5 B4. Today sharps reuse the flat table (F# lands on F4), which is a small existing inaccuracy; this change would fix it for all sharp keys.
- Non-standard set: each accidental sits at its letter's traditional position; draw in conventional order, flats before sharps in a mixed set. The set has no gaps to fill: E byzantine = D♯ then G♯ (sharp order F C G D A E B -> D, G).
- Width = number of accidentals × 14 + 10, as now.

## 5. 5/6/8/12-note scales
Use the table's `letterSteps`, which already exist for them. 5- and 6-note scales have distinct letters: signature is their accidentals (C minor pentatonic -> B♭ E♭; whole tone -> F♯ G♯ A♯). 8-note and blues share a letter between two notes: that letter is left out (C whole-half: E♭ G♭, not A). Chromatic and circle-of-fifths are accepted but nearly always empty.

## 6. Transposition
Move the tonic with `transposeRootName(tonic, semitones, preferSharp)`, derive again. If that spelling needs a double accidental, try the enharmonic tonic (Db minor -> C# minor); if neither works, drop the signature and warn. Reproduces today's tests (C -> Db/C#/Gb/F#).

## 7. `Key:` line and MusicXML
`Key: E byzantine` works as `-[Key] E byzantine` (same parser). The importer still writes `Ab`/`Cm` from `<fifths>`/`<mode>` and is untouched (a `<mode>dorian` import still comes in as major; could be a later improvement).

## 8. Results table
Tonics C (spelling shown), B♭ and F♯. ✗ = needs a double accidental, so no signature + warning.

| Scale | n | C: spelling | C: signature | Bb: signature | F#: signature |
|---|---|---|---|---|---|
| Major (Ionian) | 7 | C D E F G A B | none | Bb Eb | F# C# G# D# A# E# |
| Dorian | 7 | C D Eb F G A Bb | Bb Eb | Bb Eb Ab Db | F# C# G# D# |
| Phrygian | 7 | C Db Eb F G Ab Bb | Bb Eb Ab Db | Bb Eb Ab Db Gb Cb | F# C# |
| Lydian | 7 | C D E F# G A B | F# | Bb | F# C# G# D# A# E# B# |
| Mixolydian | 7 | C D E F G A Bb | Bb | Bb Eb Ab | F# C# G# D# A# |
| Minor (Aeolian) | 7 | C D Eb F G Ab Bb | Bb Eb Ab | Bb Eb Ab Db Gb | F# C# G# |
| Locrian | 7 | C Db Eb F Gb Ab Bb | Bb Eb Ab Db Gb | Bb Eb Ab Db Gb Cb Fb | F# |
| Melodic Minor | 7 | C D Eb F G A B | Eb | Bb Eb Db | F# C# G# D# E# |
| Altered (Super Locrian) | 7 | C Db Eb Fb Gb Ab Bb | Bb Eb Ab Db Gb Fb | ✗ needs double accidental at degree 4 | Bb F# |
| Mixolydian ♭6 | 7 | C D E F G Ab Bb | Bb Ab | Bb Eb Ab Gb | F# C# G# A# |
| Harmonic Minor | 7 | C D Eb F G Ab B | Eb Ab | Bb Eb Db Gb | F# C# G# E# |
| Phrygian Dominant | 7 | C Db E F G Ab Bb | Bb Ab Db | Bb Eb Ab Gb Cb | F# C# A# |
| Harmonic Major | 7 | C D E F G Ab B | Ab | Bb Eb Gb | F# C# G# A# E# |
| Hungarian Major | 7 | C D# E F# G A Bb | Bb F# D# | Bb Ab C# | ✗ needs double accidental at degree 2 |
| Diminished (Gapped) | 7 | C D Eb F Gb A B | Eb Gb | Bb Eb Db Fb | F# G# D# E# |
| Byzantine Scale | 7 | C Db E F G Ab B | Ab Db | Bb Eb Gb Cb | F# C# A# E# |
| Major Pentatonic | 5 | C D E G A | none | Bb | F# C# G# D# A# |
| Minor Pentatonic | 5 | C Eb F G Bb | Bb Eb | Bb Eb Ab Db | F# C# |
| Blues | 6 | C Eb F Gb G Bb | Bb Eb | Bb Eb Ab Db | F# |
| Whole Tone | 6 | C D E F# G# A# | F# G# A# | Bb F# G# | ✗ needs double accidental at degree 5 |
| Chromatic | 12 | C C# D D# E F F# G G# A A# B | none | none | ✗ needs double accidental at degree 2 |
| Diminished (Whole-Half) | 8 | C D Eb F Gb Ab A B | Eb Gb | Bb Eb Db Fb | F# G# E# |
| Diminished (Half-Whole) | 8 | C Db Eb E F# G A Bb | Bb Db F# | Bb Ab Cb | F# C# D# B# |
| Circle of Fourths/Fifths | 12 | C G D A E B F# C# G# D# A# E# | F# | none | ✗ needs double accidental at degree 8 |
