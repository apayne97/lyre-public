# 0028: A setlist is a `Setlist:` block in the songs file, played through on the Progressions page with swipe and Prev/Next

- **Status:** proposed
- **Date:** 2026-11-30
- **Supersedes:** (none)
- **Review by:** (optional)

## Decision
A setlist is an ordered list of songs from the loaded songs file, with an optional key and a short note per entry. It is stored in the songs file itself and viewed on the Progressions page; there is no new HTML page and no second file.

- **Where it lives.** A `Setlist:` block, separated from songs by `---` like any song. Its header block starts with `Setlist: <name>` instead of `Title:`. It travels with the songs through Drive, the local file and the public file, and uses the same source chip (0007) and load/save path. Setlist blocks are never listed as songs and never drawn as a chart.
- **Entry lines.** After the header block, one song per line: `Title | Key | Note`.
  - `Title` is matched against loaded songs, case-insensitive; `Title - Artist` disambiguates two songs with the same title. A title that matches no song keeps its line, shows greyed with a warning, and is skipped by Next/Prev.
  - `Key` is optional (`-` or empty = the song's own key). A key plays the song transposed to it, using the existing transpose; it does not edit the song. It must be a note name (`Gm`, `Eb`); anything else gives a warning and is ignored.
  - `Note` is optional free text shown under the title in the set list and under the song title in Live (`capo 2`, `cut 2nd verse`). It is plain text, never parsed.
  - Blank lines and lines starting with `#` are ignored. Reordering a set means moving lines in the text box.
- **One header besides the name:** `DefaultView: Rehearsal|Live` (0025) is where the set opens. Playing a set uses the page's single Rehearsal/Live switch from 0025; a set never stores a mode per entry. A song's own `DefaultView:` applies only when it is opened outside a set.
- **No tempo or layout overrides.** A song's `BPM:`, `BeatWidth:`, `Wrap:`, `Structure:` and tags apply as written, and the live controls of 0024 still override them per device. A set only chooses songs, order, key and note.
- **Navigation.** Choosing a set in the song picker shows a set strip: `n / N`, a drawer with the set list (tap a song to jump to it), and big `Prev` / `Next` buttons at the bottom (at least 56 px tall, away from the transport). A horizontal swipe on the song also goes to the next or previous song, with limits so it is not accidental: it needs a mostly horizontal drag of at least about a third of the width, it is ignored when it starts on a horizontally scrolling area (the staff, a wide chart) or while the editor or a popover is open, and the buttons always work too. There is no auto-advance. The first song of a set opens in the set's `DefaultView:`.
- **Editing a set** is done as text in the Edit box (a block like any song) on desktop. Viewing a set works on phone and tablet; editing on a phone is not a goal (0024).
- **Offline.** Not part of this decision. A set works once the songs file is loaded; there is no service worker, so the file should be loaded before the gig.

```
Setlist: Friday gig
DefaultView: Live

Autumn Leaves | Gm | capo 2
Blue Bossa | Cm
So What | Dm | cut 2nd verse
Fly Me to the Moon - Frank Sinatra | Am | segue into next
Misty | Eb
```

## Why
A set is a short, ordered list, and the songs file already is the one portable plain-text file that follows Alex between devices (0001). Keeping the set in it means no second file to connect on every device, and a set is as editable and as readable in Drive as a song. Reusing the existing Rehearsal/Live switch (0025) and the song-picker (0007) keeps the first version small, and Prev/Next plus swipe are what a player with hands full needs on stage.

## Alternatives considered
- **A separate setlists `.txt` file:** cleaner separation, but a second Drive/local connection and chip to manage on every device.
- **Browser-only sets:** simplest, but a set made on a laptop would not be on the phone used on stage.
- **Per-entry tempo override:** deferred; set-level tempo would add a second place where BPM lives next to `BPM:` and the live control.
- **Per-entry mode (Rehearsal or Live per song):** deferred by 0025; needs named views.
- **Swipe only, or buttons only:** swipe is the fastest on stage but accidental swipes are likely, so buttons stay as the dependable path.
- **A new `setlist.html` page:** a second copy of loading, source chip and chart drawing. A set is a way of choosing songs on the Progressions page, so it stays there.
- **Auto-advance when playback ends:** risky live; not chosen.
- **Drag-to-reorder:** more script than the text box; may follow later.

## Evidence
- Songs file and separators: `songs.js` (`parseSongText`, header block before the first blank line), `devserver.py` and `drive.js` (blocks joined by `\n---\n`, saved as an upsert keyed on Title+Artist).
- The page has no service worker or manifest, so offline use is not available today.
- Related: 0001 (plain-text files), 0007 (source chip and song picker), 0024 (desktop editing, view strip, header-vs-device precedence), 0025 (Rehearsal/Live; a setlist uses the one global switch).
- Mockups (set list with the text block; Live view at 375 px, dark): `mockups-0059/setlist.html?v=list` and `?v=live`; not committed.

## Consequences
- `parseSongText` and everything that lists songs must route a `Setlist:` block out of the song list; the Drive and local-file upsert and delete (keyed on Title+Artist) need a separate key for sets, and the editor's New/Delete must cope with both kinds. Older copies of the app would show a set as an "Untitled" song.
- A song renamed in the file silently breaks the set line that names it until the line is fixed (a warning marks it); entries are matched by title, not by an id.
- The set strip, swipe limits and 56 px buttons need checks at 375 px width, in dark mode, and on a real phone before they are relied on live.
- Tempo, layout and mode per entry can be added later as extra fields without changing this grammar, since fields are positional and optional.
