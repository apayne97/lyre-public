# 0007: Which song set is active and how it is connected live in one source chip + popover, apart from the song picker and the editor

- **Status:** accepted
- **Date:** 2026-11-29
- **Supersedes:** (none)
- **Review by:** (optional)

## Decision
The Progressions header has three separate pieces: the song picker (title, list icon), a source chip beside it
(Public songs / My Drive / Local file, file name, dot that turns amber when the remembered file can't be read),
and the ✎ Edit button. The chip opens a "Song source" popover with one row per source; Connect, Sign in, Change file,
Change folder and Forget file live only there. The editor panel holds only the text box, New/Load/Preview/Save and a
"More" menu (Import MusicXML, Delete), plus a "Saves to ..." line. A remembered file that can't be read shows
"No songs loaded — Sign in to open <file>" and a sign-in notice instead of a blank title. View pills follow the
on-page order of their content (Instrument, Notes, Notation, Lyrics, Chords).

## Why
One panel mixed source choice, connection state, picking and editing; one button was both "Public songs" and "Reconnect";
the title went blank when a remembered Drive file was signed out; the song picker and Edit button shared a pencil.

## Alternatives considered
- B, always-visible Public | My Drive | Local switch with a status line: clearest, but a permanent extra row, busy on phones.
- C, one Library sheet holding source and song list: fewest header items, but merges picker and source and hides state behind a tap.
- Chevron on all three pickers (song, key, instrument): more consistent, but changes pickers that were not the problem.

## Evidence
- PR for worker 0019 (progressions.html, style.css, test/pages.test.js)
- Related: ADR 0005 (five pills; order is not pinned there), ADR 0001 (songs files are plain .txt)

## Consequences
- test/pages.test.js pins pill order = content order and that connection buttons stay out of the editor.
- The key and instrument pickers still use ✎ for "change this value".
- "Disconnect" is now "Forget file"; switching to Public keeps the connection remembered.
