# 0033: The setlist page has five detail levels (1–5), is designed for an iPad in landscape, and level 5 shows the songs on the same page

- **Status:** accepted
- **Date:** 2026-12-03
- **Supersedes:** (none). Changes three things in 0032: the Compact/Roomy toggle becomes the 1–5 level, the structure is shown with abbreviations, and a title no longer has to open Progressions. Rest of 0032 (columns, Rehearsal | Live, device-local options, print, shared scripts) stands.
- **Review by:** (optional)

## Decision
- **Design target:** an iPad Pro in landscape, used on stage; the phone (375 px, dark) must still work. Tap targets stay at least 44 px. Layouts are checked at about 1366 × 1024 first.
- **A level control `1 | 2 | 3 | 4 | 5`,** a pill beside Rehearsal | Live, replacing Compact | Roomy. It is a device setting (`localStorage`, like the options bar). The View options dropdown keeps the column choices (Key, Structure, Notes, BPM, Time, Artist). Default level 3.
  1. **#, title and key**, one line each.
  2. **Level 1 plus the structure** (the table: header row, aligned columns, notes in the Notes column).
  3. **A card per song** with the structure (wrapped) and the entry's note on top.
  4. **A card per song with the structure listed vertically**, one section per line, in the order played. Per-section notes are not part of this decision (nothing in the songs file holds them yet); the column beside the sections is left for them.
  5. **The Progressions view on this page:** the open song drawn as on Progressions, following Rehearsal | Live, with Prev / Next buttons and the whole set's outline in a side panel (the 0028 strip, swipe and drawer, on this page). The key of the entry is applied. Tapping a title at levels 1–4 opens level 5 at that entry; the link to `progressions.html#set=…&i=…` stays for sharing a song.
- **The structure shows abbreviations,** the same ones the Progressions structure nav uses (`structureOccurrences`: a section's own `(XYZ)` line, else the initials; repeats numbered as there). The full names show on hover or tap.
- **Shared code.** Level 5 needs the chart renderer, which lives in `progressions.html`. It moves into a script both pages load (like `songsource.js` in 0032), rather than the page being embedded or copied.

## Why
On stage the player needs different amounts at different moments: the order and keys at a glance (1), the shape of each song (2–4), the chart itself (5). One control with five steps replaces two toggles and keeps the page the only place the set is read. An iPad in landscape is wide and short, so the page uses width (columns, a side outline) before height. Abbreviations are what the player already reads on the structure nav, and they fit a row.

## Alternatives considered
- **Keep Compact | Roomy and add a separate "open the chart" mode:** fewer states, but the steps between "title and key" and "the whole chart" are what is wanted.
- **Level 5 as an iframe of `progressions.html`:** much smaller, but two documents on one page, a message channel for Prev/Next, and the embedded page still carries its own header and strip. Rejected for the shared renderer.
- **Per-section notes in the `Setlist:` grammar:** would fill the level-4 column now, but changes 0028's grammar; left for its own decision.

## Evidence
- 0032 (the page, Compact/Roomy, options bar); 0028 (strip, Prev/Next, swipe, drawer); 0025 (Rehearsal | Live); `songs.js` `structureOccurrences` and the section abbreviations (`(XYZ)` line).
- Mockup: none yet.

## Consequences
- Level 5 is the bulk of the work: extracting the renderer (`renderLeadsheet`, notation and lyrics blocks, transposing, playback controls it needs) from the 3,700-line `progressions.html`, and re-testing Progressions. It should be its own PR after levels 1–4.
- 0032's tests for Compact/Roomy become tests for levels 1–4; the saved option `density` is replaced by `level`, and an old saved `compact`/`roomy` maps to 2 / 3.
- A tablet in landscape needs a check at its width and with the on-screen keyboard closed; a real iPad is not testable here.
