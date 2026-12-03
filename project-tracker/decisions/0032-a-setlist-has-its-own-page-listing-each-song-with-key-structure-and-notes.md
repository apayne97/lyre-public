# 0032: A setlist has its own page, `setlist.html`, listing each song with its key, structure and note, and view options

- **Status:** proposed
- **Date:** 2026-12-03
- **Supersedes:** (none). Builds on 0028 and changes none of its grammar. Where 0028 says a setlist needs "no new HTML page", this ADR reverses that one sentence and its matching alternative; 0028 is not edited.
- **Review by:** (optional)

## Decision
A setlist gets a dedicated page, `setlist.html`, linked from the other pages like Progressions and Scales. It reads the same songs file and the same `Setlist:` blocks as 0028 and uses the same source chip (0007). Choosing a setlist there shows its songs, one row each; tapping a title opens that song on the Progressions page in the set strip of 0028 (Prev/Next, swipe, drawer) at that entry, with the entry's key applied. The 0028 strip stays as it is.

- **A row per entry,** in set order:
  - **Title** (artist small when two songs share a title).
  - **Key**: the key the song is played in, with the song's own key and the shift beside it when they differ, e.g. `Gm  (Am, +3)`. The shift is in semitones with a sign (`+3`, `-2`) and is omitted when the keys are the same. With no entry key the song's own key is shown alone. The key and the shift come from the same transpose code the song uses (0028). A song with no key shows `–`.
  - **Structure**: the song's `Structure:` header (`Intro, V, C, V, C, Bridge, C`), or its section names in file order when it has none.
  - **Note**: the entry's note from the setlist line, shown as its first line. Tapping it expands the full text in place and tapping again collapses it; this does not leave the page. Editing a note stays a text edit of the setlist line (0028).
  - A title that matches no song stays greyed with its warning, as in 0028, and is not tappable.
- **Follows Rehearsal/Live (0025).** The page has the same two-segment Rehearsal | Live control, sharing the saved mode with the Progressions page (the same setting 0025 describes, so a mode chosen on one page is the mode on the other). In Live, the structure leaves out sections tagged `-[Tag] rehearsal`, as 0025 skips them in `Structure:` playback; in Rehearsal it leaves out sections tagged live. The note and the key do not change with the mode.
- **View options,** a bar at the top, kept on this device in `localStorage` and never written to the songs file:
  - Show or hide each column: **Key**, **Structure**, **Notes**. The title is always shown.
  - Optional columns, off by default: **BPM**, **Time signature** (0030), **Artist**.
  - **Compact / Roomy**: one line per song, or a card per song with the structure wrapped.
  - Defaults: Key, Structure and Notes on, Roomy.
- **Phone first.** One column that scrolls at 375 px width, in dark mode; tap targets at least 44 px tall. The page is read-only, so no file-write paths are touched.
- **Print.** A print style (one set per sheet, controls hidden, the current options applied) makes it the paper set list.
- **Shared code.** The file loading, source chip and set parsing now used by Progressions move into scripts that both pages load, rather than being copied.

```
Friday gig                  [Rehearsal | Live]   Key [x]  Structure [x]  Notes [x]  BPM [ ]

1  Autumn Leaves            Gm  (Am, +3)
   Intro, A, A, B, A, Coda
   capo 2 ...

2  Blue Bossa               Cm
   Intro, A, B, A
```

## Why
A set is something to read at a glance before and during a gig: the order, what key each song is in tonight, how it is built, what to remember. The 0028 drawer shows only title, key and note, and only after a song is open. A page of its own that shows these for every song at once gives a link that opens straight onto the set and a layout that can be printed, and needs no new data: every field already exists in the setlist line or the song's header. The mode follows 0025 because a section hidden on stage should not appear in the structure the player reads on stage. View options stay on the device because what helps on a phone on stage differs from the laptop at home, and a file shared through Drive should not change shape on the other device.

## Alternatives considered
- **A view inside `progressions.html`** (a full-page overview opened from the song picker, at `#set=<name>`): keeps one copy of loading and set state and was the smallest change, but it is not a distinct page; Alex wants a distinct page.
- **Only widening the 0028 drawer:** a narrow popover over a song, too small for structure text and not printable.
- **View options stored in the songs file** (a `SetView:` header): they would follow the file to every device, but that puts a device preference in the file and changes the 0028 grammar.
- **Ignoring the Rehearsal/Live switch:** simpler, but the structure would list sections the player never sees in Live.
- **Notes that edit in place, jump to the song's own Notes box, or link to a URL:** editing needs a write path back into the `Setlist:` block on Drive, the local file and the dev server; the song's Notes box is a different kind of note; links need a new grammar. Expand-in-place needs none of these.
- **Copying the loading code into the new page** rather than sharing it: quicker, but two copies to keep in step.

## Evidence
- 0028 (setlist block, strip, drawer): `songs.js` (`parseSetlistText`, `resolveSetlist`, `stepSetlist`) and `progressions.html` (the `// ---- ADR 0028: setlists ----` block with `paintSetStrip`, `startSet`, `gotoSetEntry`), merged in commit beac221.
- Related: 0007 (source chip and song picker), 0024 (viewing on a phone, editing on desktop), 0025 (modes, where the device remembers a choice, hidden sections in `Structure:`), 0030 (time signature).
- Mockup: none yet.

## Consequences
- Loading, the source chip and the `SONGS`/`SETLISTS` state now sit in `progressions.html`; moving them to shared scripts is the bulk of the work and needs the Progressions page re-tested.
- Opening a song from the page must pass the set and the entry to Progressions (for example `progressions.html#set=<name>&i=<n>`), and Progressions must start the set strip from it after the songs load.
- The mode is shared through the per-song saved mode of 0025, so the page needs a rule for a set's songs that have different saved modes (use the set's `DefaultView:` when none is saved, as 0028 does).
- The key and shift shown must come from the code that transposes the song; a test should compare them for each entry.
- The nav links on every page gain one entry; the page needs checks at 375 px, in dark mode and in print.
