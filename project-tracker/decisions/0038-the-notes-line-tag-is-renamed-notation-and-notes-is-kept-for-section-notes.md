# 0038: The `-[Notes]` line tag is renamed `-[Notation]`; `-[Notes]` is deprecated and kept free for section notes

- **Status:** accepted
- **Date:** 2026-12-04
- **Supersedes:** (none). It renames the tag named in 0006, 0010, 0024, 0027 and later ADRs; their rules stand under the new name.
- **Review by:** when section notes (issue 110) land, to decide when `-[Notes]` stops reading.

## Decision
The line tag for a written melody is `-[Notation]` (as in `-[Notation] C4 D4 E4 F4 | G4 F4 E4 D4`), matching the name the app uses elsewhere (the Notation toggle, notation blocks). `-[Notes]` still reads exactly as before but gives a warning on each block that uses it: `"-[Notes]" is the old name of this line; write "-[Notation]"`. `-[Notes]` will later mean the note attached to a section's entry (issue 110), so after a deprecation period it stops being a pitch-line tag.

- The editor writes `-[Notation]` everywhere: the Add dialog, Copy rhythm's messages, the MusicXML import and the warning text for an untagged line.
- A **Notes → Notation** button in the editor renames every `-[Notes]` line of the open song at once (the `Notes:` header is a different thing and is untouched).
- `songs-data.txt` and the tutorials use `-[Notation]`. Untagged `-` lines still behave as before.

## Why
`Notes` is the better word for the section notes the editor is about to get, and "notation" is already what the page calls this content. A reading alias with a warning moves songs saved in Drive or local files without breaking any of them.

## Alternatives considered
- Keeping `-[Notes]` as a permanent alias: blocks reusing it for section notes.
- Renaming with no alias: would break every saved song at once.
- Changing only the editor's wording: leaves the file syntax and the planned section notes in conflict.

## Consequences
- Every saved song with `-[Notes]` shows a warning until converted; the public file and the tutorials are converted in the same change.
- The section-notes work must not give `-[Notes]` a second meaning until the deprecation period ends (a decision for the Review by date).
- Tests use `-[Notation]`, with one test pinning the deprecated name and its warning.
