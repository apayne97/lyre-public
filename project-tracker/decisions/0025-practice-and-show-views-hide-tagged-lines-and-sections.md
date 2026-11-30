# 0025: Practice and Show views: a line or section tagged `(practice)` or `(show)` is hidden in the other mode

- **Status:** proposed
- **Date:** 2026-11-30
- **Supersedes:** (none)
- **Review by:** (optional)

## Decision
A song has two viewing modes, **Practice** (everything) and **Show** (a reduced layout for the stage). A toolbar switch on the Progressions page picks the mode.

- **Tags.** A line or a whole section can carry one view tag, `(practice)` or `(show)`, in the same style as the `(V1)` lyric tags (0016). A `(practice)` line is shown only in Practice; a `(show)` line only in Show; an untagged line is always shown. A line can carry a view tag and an occurrence tag together: `> (V1) (show) words`.
  - Lyric (`>`) and chord/notation (`-`) lines: the tag is the first thing after the marker, `> (show) ...`, `-[Notes] (practice) ...`.
  - Chart rows (the plain `| Dm7 | G7 |` lines) and sections: the tag is written on the section heading, `Drill (practice):`, and hides the whole section, its chips, its staff and its lyrics. Hiding a single chart row is not supported; split it into its own section.
  - `practice` and `show` become reserved words: they are never read as a `(V1)`-style occurrence label or a section abbreviation.
- **Whole kinds stay as they are.** The toolbar checkboxes Instrument / Notes (the personal notes box) / Notation / Lyrics / Chords still hide a whole kind of content, on top of the tags. A line is shown only when its view tag matches and its kind is ticked.
- **Where the mode is chosen.** The song may start in a mode with a header `DefaultView: Show` (default: Practice). Changing the switch is a live override for this device until the song is reloaded, and does not edit the file; the editor's view strip (0024) can write the current mode to the header with the same "write to file" action as BPM. Same precedence as 0024: the header sets the starting value, the live control wins afterwards.
- **Setlist and Structure.** The mode is one value for the page, not per song: a setlist page uses the same switch, and each song starts from its own `DefaultView:` when it is opened. Structure playback follows the mode: sections hidden in the current mode are skipped, as if absent from the `Structure:` list. Playback of the lines that remain is unchanged.
- **Hidden means not drawn, still parsed.** Tagged lines are always parsed, so a tagged line with an error still warns in Practice and Show alike. Hiding is done when the song is drawn (a filter), not by dropping lines from the parse, so a line never changes meaning with the mode.

```
Verse:
| Dm7 | G7 | Cmaj7 | A7
> (V1) walking down the road
-[Notes] (practice) D4 F A C5 | B4 G F D     <- Practice only
> (show) spoken: thank you, we are Lyre      <- Show only

Drill (practice):                              <- whole section, Practice only
-[Notes] ...

DefaultView: Show                              <- header: song opens in Show
```

## Why
The goal is to keep every aid while learning a song and drop them on stage. Tagging the specific lines is the smallest change that does that: no new header with its own rules beyond one default, it reuses a tag style already in the songs, and the same line can be read in either mode with no copy of the song. Whole-kind checkboxes already exist and stay for the coarse cases.

## Alternatives considered
- **Named views in the file** (`View Show: hide Notation, Notes; Sections: ...` and a picker): flexible, and the likely route if a setlist needs a different layout per song, but a new header with its own grammar that overlaps 0024's view settings. Not needed yet; this ADR leaves room by keeping `DefaultView:` a single value.
- **Per-device only** (the checkboxes plus a locally saved "view"): no grammar, but it does not travel with the song or a setlist, and the checkboxes are not even remembered today.
- **Remember the mode per device without a header:** one fewer header, but a song cannot say how it should open, and a fresh browser always opens in Practice.
- **Mode per setlist entry:** deferred until the setlist page is designed; it would need a stored per-entry choice or named views.

## Evidence
- Current toggles: `progressions.html` (`#showPiano`, `#showNotes`, `#showNotation`, `#showLyrics`, `#showChords`, handlers near the end of the script); they hide a kind for the whole song and are not stored anywhere. "Notes" hides the personal notes box (`#notesBlock`), not note lines.
- Tag grammar: `songs.js` (`LYRIC_VARIANT_RE`, `splitLineTag`, `parseSectionLines`); 0016 (`(V1)`), 0018 (lyric grammar).
- Related: 0024 (editor view settings in the file; precedence rule reused here).
- Mockups: `mockups-0054/views.html?v=1` (tag and switch) and `?v=2` (named views, not chosen); not committed.

## Consequences
- `practice` and `show` can no longer be `(abbr)` section labels or `(V1)`-style tags; a song that uses them gets a warning naming the line.
- A section hidden in Show changes which chips and which Structure entries exist, so section chips and the structure nav must be built from the visible sections.
- Lines hidden in a mode still count for bar-matching warnings (0022), so a warning can name a line the viewer cannot currently see.
- If the setlist page later needs a different layout per song, add named views then; `DefaultView:` would name one of them.
