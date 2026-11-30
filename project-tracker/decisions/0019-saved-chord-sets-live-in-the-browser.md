# 0019: Saved chord sets live in the browser (localStorage) in a text form that can later become a `Chord Sets:` song header

- **Status:** accepted
- **Date:** 2026-11-30
- **Supersedes:** (none)
- **Review by:** (optional)

## Decision
The Scales page gets a **Chord set** tray in the rail: a named, ordered list of chord symbols ("chips").

- **UI.** A set picker (new / rename / delete), chips, "+ current chord", × to remove, drag to reorder, Prev / Next,
  "Play set", "Copy as text" / "Paste…". Clicking a chip (or Prev/Next) loads that chord into the chord picker, so the
  circle, piano and notation follow. Mockup: `0019-assets/mockup.html`.
- **A chip is a chord only.** The standing scale is not stored per chip; it stays whatever the Scales header says now.
  (A set is "chords to look through against a scale", so you can step a ii-V-I through different scales.)
- **Stored in this browser** (localStorage key `lyre-chord-sets`, JSON `[{name, chords:["Dm7","G7",...]}]`), like
  the other Scales-page preferences. The tray does **not** write to a song file: the Scales page has no song loaded.
- **Text form** (copy/paste, and the format a future header would use): one line `Name: Dm7 G7 Cmaj7`. Symbols use
  the chart grammar (`parseChordSymbol` in `songs.js`, so `Dm7`, `D-7`, `Bb7#9`, `F#ø` all work); the name is
  everything before the first `: `; unreadable symbols are skipped with a message.
- **Back.** Stepping through a set does not push the Back history (Back stays for jumps: substitutions,
  resolutions, enharmonics). Adding the current chord does not move anything.
- **Share link.** The link also carries the *active set* as `chordset=Name: Dm7 G7 Cmaj7` (the text form), so
  the recipient sees the tray; it opens as an unsaved set (Rename saves it, or Add this chord), and is never written to their storage
  unasked.
- **Reserved for later (not built):** a `Chord Sets:` header line in a song, one set per line, same text form, written
  from the Progressions page the way `Scales:` is (ADR 0004). Nothing in this decision blocks it.

## Why
Alex wants to save a set of chords to look through on the circle/scale (issue #62). Browser storage is the smallest
thing that delivers that and keeps the diff to the Scales page. Songs are plain text files
([0001](0001-songs-files-are-plain-text.md)) and the only writer of the header is the Progressions page, so a header
line from the Scales page would need a loaded song and a save path (local file or Drive) that this page doesn't have.
Choosing the text form now means a later header line is a pure addition, and sets can already be moved by copy/paste.

## Alternatives considered
- **B: song-file header only (`Chord Sets:`).** Portable, but Scales has no song; needs a song picker on the Scales
  page and touches `songs.js` (other workers are in there) and Drive save. Deferred.
- **C: both from day one (browser by default, export to a song header).** Best end state, biggest diff; the export
  step is the B work. Recommended as the follow-up once Alex uses sets.
- **Chips remember a scale too:** more state (and URL), and unclear which scale wins on load; can be added as an
  optional `Name (C dorian): ...` later.

## Evidence
- Issue #62 (checklist). ADR 0004 (header pattern), ADR 0008 (one rail, three-way mode switch).
- `scales.html` (Back history `HISTORY_FIELDS`, share ids), `views.js` (`buildShareUrl`, `applyShareHash`),
  `songs.js` `parseChordSymbol`.

## Consequences
Sets don't travel between browsers or devices except by copy/paste or share link, and clearing site data deletes
them. `songs.js` would need to be loaded on the Scales page for `parseChordSymbol` (or the parser moved to
`theory.js`). Tests: parse/serialize round-trip, bad symbols skipped, storage load/save with corrupt JSON.

## Open questions
- Should "Play set" play each chord one bar long at the Speed setting, with the next chip highlighted as it goes?
- Cap on set size / number of sets?
