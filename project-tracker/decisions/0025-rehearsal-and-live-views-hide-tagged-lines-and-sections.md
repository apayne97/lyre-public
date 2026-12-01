# 0025: Rehearsal and Live views: a line tagged `(rehearsal)` or `(live)`, or a section tagged `-[Tag]`, is hidden in the other mode

- **Status:** accepted
- **Date:** 2026-11-30
- **Supersedes:** (none)
- **Review by:** (optional)

## Decision
A song has two viewing modes, **Rehearsal** (everything) and **Live** (a reduced layout for the stage). A two-segment switch on the Progressions page picks the mode.

- **Line tags.** A lyric or notation line can carry one view tag, `(rehearsal)` or `(live)`, in the style of the `(V1)` lyric tags (0016). A `(rehearsal)` line is shown only in Rehearsal; a `(live)` line only in Live; an untagged line is always shown. A line can carry an occurrence tag and a view tag together: `> (V1) (live) words`.
  - **Exact match only.** Only the exact words `(rehearsal)` and `(live)`, case-insensitive, with nothing else inside the brackets, count as a view tag. They count only as the first token after the marker (`>` or the `-[Tag]` tag such as `-[Notes]`), or as the second token directly after an occurrence label. Anything else in brackets (`(V1)`, `(@1.1 @2.1)`, a legato group `(D4 F4)`, `(lively)`, `(live music)`) is left alone.
  - **`-[Rhythm]` groups and notation.** A `[Rhythm]` line starts its groups with `(@`, and a legato group starts with a pitch, so neither can equal `(rehearsal)` or `(live)`. `-[Rhythm] (live) (@1.1 @2.1)` is a Live-only rhythm line followed by a group. Tests: `(live) (@1.1 @2.1)` keeps its group; `-[Notes] (D4 F4)` is not tagged.
  - **Lyric text that starts with such a word.** `> (live) we are Lyre` is read as a tag. To sing the words "(live)" write a backslash before the bracket, `> \(live) we are Lyre`; the backslash is dropped and the line is untagged. The same escape works for `\(rehearsal)`. No other backslash is special.
  - `rehearsal` and `live` become reserved words: they are never read as a `(V1)`-style occurrence label or a section abbreviation. The occurrence-label pattern (`LYRIC_VARIANT_RE`) must skip them so the view tag is stripped first.
- **Section tag.** A whole section is tagged with a line tag in the section body, `-[Tag] rehearsal` or `-[Tag] live`, in the same family as `-[Key]` (it adds no voice and no staff). The tag hides the whole section: its chart rows, chips, staff and lyrics. Hiding a single chart row is not supported; split it into its own section. The value is a list of words so more tags can be added later; today only `rehearsal` and `live` are recognised, an unknown word gives a warning naming it, and `-[Tag] rehearsal live` (contradictory) or a second `-[Tag]` line in one section gives a warning and is ignored. The line is accepted in any section, including one with no notation.
- **Whole kinds stay as they are.** The toolbar checkboxes Instrument / Notes (the personal notes box) / Notation / Lyrics / Chords still hide a whole kind of content, on top of the tags. A line is shown only when its view tag matches and its kind is ticked.
- **Where the mode is chosen.** The song may start in a mode with a header `DefaultView: Live` (default: Rehearsal). The value is `Rehearsal` or `Live`, case-insensitive; anything else gives a warning and the default is used.
- **Precedence.** A header sets the starting value when the song loads; a live change on this device overrides it for that device, and only the control's "write to file" action changes the file. For the mode, the live change is also remembered on this device for that song, so a reload keeps it (see below); "write to file" writes the `DefaultView:` header and clears that remembered value. The "write to file" action relies on 0024's view strip, which also says where an absent header is inserted. The view strip is desktop-only (0024); on a phone the Rehearsal/Live control still works and is remembered, but writing the header happens from a desktop.
- **The control.** A two-segment control, `Rehearsal | Live`, the active segment filled; while in Live an always-visible `LIVE` badge sits next to it. It is placed away from the transport and chip buttons so a stray tap on stage does not flip it, and stays readable at 375 px width in dark mode. A refresh in Live stays in Live: the remembered value is read on load, so the header never overrides a mode chosen on this device. (Storage: a per-song key in `localStorage`, read before the header.)
- **Setlist and Structure.** The mode is one control for the page; on a setlist page flipping it sets the saved value for every song on the page, and a song never opened on this device starts from its own `DefaultView:`. Structure playback follows the mode: sections hidden in the current mode are skipped as if absent from the `Structure:` list. A `Structure:` entry that names a section hidden in the current mode is skipped with a warning (`Structure lists "Drill", which is hidden in Live`).
- **Switching during playback.** Changing the mode while a song plays stops playback first, then redraws. A song never changes shape under a running transport.
- **Hidden means not drawn, still parsed.** Tagged lines are always parsed, so a tagged line with an error still warns in both modes. Hiding is a filter applied when the song is drawn, not a dropped line, so a line never changes meaning with the mode. In particular, `(V1)`-style occurrence slots (0021) are assigned from all lyric lines before filtering: hiding a lyric line does not move later lines into its slot. Warnings from line-to-bar matching (0022) for hidden lines are still listed in the editor, and shown in the viewer annotated `(hidden in Live)` / `(hidden in Rehearsal)`.

```
Verse:
| Dm7 | G7 | Cmaj7 | A7
> (V1) walking down the road
-[Notes] (rehearsal) D4 F A C5 | B4 G F D     <- Rehearsal only
> (live) spoken: thank you, we are Lyre       <- Live only

Drill:
-[Tag] rehearsal                               <- whole section, Rehearsal only
-[Notes] ...

DefaultView: Live                              <- header: song opens in Live
```

## Why
Every aid is useful while learning a song and clutter on stage. Tagging the specific lines is the smallest change that does that: no new header with its own rules beyond one default, it reuses a tag style already in the songs, and the same song serves both modes with no copy. A `-[Tag]` line for sections keeps the section name untouched (no stripping of a bracketed word from the heading) and gives one place to look for section tags, with room for more tags later. Whole-kind checkboxes already exist and stay for the coarse cases.

## Alternatives considered
- **Named views in the file** (`View Live: hide Notation, Notes; Sections: ...` and a picker): flexible, and the likely route if a setlist needs a different layout per song, but a new header with its own grammar that overlaps 0024's view settings. Not needed yet; this ADR leaves room by keeping `DefaultView:` a single value.
- **Tag on the section heading** (`Drill (rehearsal):`): reads well, but a heading is currently a section name, so the tag would have to be stripped before `Structure:` and abbreviation lookup. The `-[Tag]` line avoids touching names.
- **Tag on a standalone line like the `(Int)` abbreviation line:** same effect, but it adds a second bare-bracket line form; `-[Tag]` reuses the line-tag family.
- **Per-device only** (the checkboxes plus a locally saved "view"): no grammar, but it does not travel with the song or a setlist.
- **Hide a single chart row:** deferred; split the row into its own section.
- **Mode per setlist entry:** deferred until the setlist page is designed; it would need a stored per-entry choice or named views.

## Evidence
- Current toggles: `progressions.html` (`#showPiano`, `#showNotes`, `#showNotation`, `#showLyrics`, `#showChords`, handlers near the end of the script); they hide a kind for the whole song and are not stored anywhere. "Notes" hides the personal notes box (`#notesBlock`), not note lines.
- Tag grammar: `songs.js` (`LYRIC_VARIANT_RE`, `LINE_TAG_RE`, `splitLineTag`, `parseSectionLines`); 0016 (`(V1)`), 0018 (lyric grammar), 0021 (occurrence slots), 0022 (warnings).
- Related: 0024 (the view strip, and the precedence sentence above, which is the same in both ADRs).
- Mockups: `mockups-0054/views.html?v=1` (tag and switch) and `?v=2` (named views, not chosen); not committed. They were drawn with the earlier names Practice and Show.

## Consequences
- `rehearsal` and `live` can no longer be `(abbr)` section labels or `(V1)`-style tags; a song that uses them gets a warning naming the line. `[Tag]` joins the line-tag list (`LINE_TAG_RE`), so tooling that lists tags must know it.
- A section hidden in Live changes which chips and which Structure entries exist, so section chips and the structure nav must be built from the visible sections.
- Tests to add: exact-match and case-insensitive tag, non-tags left alone (`(lively)`, `(@1.1 @2.1)`, `(D4 F4)`), the `\(` escape, tag with `(V1)`, hidden lyric does not shift `(V1)` slots, `-[Tag]` unknown word / duplicate / contradictory, `DefaultView:` values and warning, Structure skip and warning.
- If the setlist page later needs a different layout per song, add named views then; `DefaultView:` would name one of them.
