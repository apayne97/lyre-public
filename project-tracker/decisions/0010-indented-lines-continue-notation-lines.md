# 0010: An indented line continues the notation line above it

- **Status:** accepted
- **Date:** 2026-11-29
- **Supersedes:** (none; extends 0006)
- **Review by:** (optional)

## Decision
Inside a notation block, a line that starts with whitespace continues the `-` line directly above it. The two are joined with one space before anything else looks at the line, so a tag (`[Notes]`, `[Chords]`, `[Rhythm]`, `[Perc]`) applies to the whole joined line, and a `[Rhythm]` line and its pitch line pair up as if each were written on one line. A continuation may start mid-bar; bars are still separated by `|` (a continuation that begins a new bar starts with `| `). A blank line, a heading, or a new unindented `-` line ends the continuation. An indented line with nothing to continue adds a warning and is ignored. The MusicXML importer writes each voice as `-[Notes] ...` followed by one indented `| ...` line per 4 bars.

```
-[Notes] (C4 D4) | (E4 F4) | (G4 A4) | (B4 C5-)
       | (D5 E5) | (F5 G5)

-[Chords] C | G
  | Am7 | F
```

## Why
Imported voices were one very long line, hard to read and edit in the song editor. Wrapping needs no new syntax beyond indentation, and joining text before parsing leaves rendering, playback and transposition untouched.

## Alternatives considered
- A trailing backslash or `+` marker: another symbol to learn; indentation is how the song header's `Notes:` already continues.
- Treat each line as its own bar group: breaks tags and the rhythm/pitch pairing, which work on whole lines.

## Evidence
- Parser: `songs.js` (`parseSongSections`); importer: `musicxml.js` (`MX_BARS_PER_LINE`).
- Tests: `test/songs.test.js` ("continuation"), `test/musicxml.test.js`.
- Tutorial: `songs-data.txt` Notes entry.

## Consequences
Indentation now means something inside a chart body: an indented line right after a `-` line is always a continuation, even if it starts with `-`. Orphan indented lines after a blank line in a notation block warn instead of erroring.
