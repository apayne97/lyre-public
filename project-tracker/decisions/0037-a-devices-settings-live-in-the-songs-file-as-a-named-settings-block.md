# 0037: A device's settings live in the songs file too, as a `Settings: <device name>` block beside the shared one

- **Status:** proposed
- **Date:** 2026-12-03
- **Supersedes:** 0035, in full: this ADR restates it with one change, device differences kept in the file instead of in `localStorage`. Everything not listed under "Changes from 0035" is carried over unchanged. Also reverses one sentence of 0024: "Soft-wrap and Plain editor stay per-device and are never written to the file"; they are still per device, but a device's values are now kept in the file. 0024 and 0025 are extended as 0035 extended them; 0028's block rules and 0034's shared save code are used as they are. Those ADRs are not edited.
- **Review by:** (optional)

## Changes from 0035
- **Device blocks.** 0035 kept a device's differences from the shared defaults in `localStorage`, as an explicit "This device only" override. Here they are `Settings: <device name>` blocks in the file, so they survive cleared browser storage and can be set up from another device.
- **A device name** (`lyre-device-name`, the one preference-like key that stays in the browser) says which block applies.
- **`NotationZoom`, `EditorPlain` and `EditorSoftWrap`** become settings in the file (0035 left them device-only in `localStorage`).
- **The Settings page** gains a device picker; the per-row "This device only" switch is gone.
- **Migration** asks for a device name and can write this device's values to the device block or to the shared one.
- **Precedence row 4** is the device's block, not a `localStorage` override.

## Decision
The app's defaults (tempo, sound, voicing, song display, look and feel, editor and notation preferences) are stored **inside the songs file**, so they follow Alex to every device that opens it. There are two kinds of `Settings:` block: **one shared block** with the defaults for every device, and **one block per named device** holding what that device does differently. They are edited on a new page, **`settings.html`**, and nowhere else. Only what the app needs to find the file, and per-song or per-page state, stays in the browser.

### 1. File format
- **Blocks like `Setlist:` (0028).** Separated from songs by `---`; the header block starts with `Settings:` (the shared block) or `Settings: <device name>` (a device block) instead of `Title:`; never listed as a song and never drawn. A file holds at most one shared block and one block per device name (names compare case-insensitively). A repeated block gives a warning and the first one wins. When absent, the shared block is added as the **first** block of the file, and device blocks right after the last settings block.
- **Body: `Name: value` lines, in the style of song headers.** Where a song header of the same meaning exists the name is the same, so a value reads the same in a song and in the settings. Blank lines and lines starting with `#` are ignored. Names are case-insensitive; the app writes them as below. Every name may appear in either kind of block; a device block overrides the shared one for that device.

```
Settings:
# written by the Settings page
BPM: 110
Metronome: off
Sound: auto
Voicing: rootless
SmoothVoicing: on
BeatWidth: 56
LyricSize: 17
Wrap: 4
DefaultView: Rehearsal
ExpandStructure: off
Theme: dark
SetlistLevel: 3

---
Settings: iPad
LyricSize: 22
Theme: light
SetlistLevel: 5
NotationZoom: 110
EditorPlain: on
```

| Name | Values | Same as song header |
|---|---|---|
| `BPM` | whole number, 20–300 | `BPM:` |
| `Metronome` | `on`, `off` | |
| `Sound` | `auto` or a timbre name from the sound list | |
| `Voicing` | a voicing name from the list | |
| `SmoothVoicing` | `on`, `off` | |
| `BeatWidth` | px per beat | `BeatWidth:` |
| `LyricSize` | px | `LyricSize:` |
| `Wrap` | whole number from 1, or `off` | `Wrap:` |
| `DefaultView` | `Rehearsal`, `Live` | `DefaultView:` |
| `ExpandStructure` | `on`, `off` | |
| `Theme` | `light`, `dark` | |
| `SetlistLevel` | 1–5 | |
| `NotationZoom` | whole number, 40–160 (percent) | |
| `EditorPlain` | `on`, `off` | |
| `EditorSoftWrap` | `on`, `off` | |

- **A mistake costs one line, never the file.** An unknown name, or a value that does not read, gives a warning naming the block and line and is ignored; the other lines still apply and the next layer fills the gap. A `Settings:` problem is a warning, never an error that refuses a save or hides songs. This is deliberately softer than 0031, where a glued bar line in a song is an error: a song body is music that would otherwise be misread, a setting is a default with a safe fallback. 0031's rule does not apply here (the blocks have no bar lines or repeat signs; a `|` in a value is ordinary text). The reverse also holds: a song with a 0031 error does not stop settings loading, since each block is parsed on its own.
- **Older copies of the app** would list these blocks as "Untitled" songs, as they would a `Setlist:` block (0028). The file may be shared with an old copy only until it is updated.

### 2. The device name
- Each browser keeps **one** key, `lyre-device-name`, the name of its block (`iPad`, `laptop`, `phone`). It is the only preference-like value that cannot be in the file, since it says which block applies here.
- **Set on the Settings page**, or offered the first time the page is opened ("What do you call this device?", with names already in the file as suggestions, so a second browser can adopt `laptop`). Two browsers with the same name share a block; that is allowed and is how a phone's Safari and its home-screen app can match.
- A device with **no name** uses the shared block and the built-in defaults only, and the page asks for a name before it lets a device value be saved. Renaming a device on the page renames its block in the file in the same save.
- A name is 1–30 characters, with no `:` or line break; it is stored as written.

### 3. Precedence
For any value the first of these that exists wins:
1. **The live control this session** (the BPM slider, the Wrap control, and so on). Unchanged from 0024: it is not written anywhere by moving it.
2. **This device's saved value for this song**, where one exists today (Wrap in 0024, the Rehearsal/Live mode in 0025). These stay in the browser.
3. **The song's header** (`BPM:`, `BeatWidth:`, `LyricSize:`, `Wrap:`, `DefaultView:`).
4. **This device's block** (`Settings: <device name>`).
5. **The shared block** (`Settings:`).
6. **The built-in default** (today's values: 100 BPM, 56 px per beat, 17 px lyrics, metronome on, Rehearsal, and so on).

0024's Wrap rule (saved per song, header, old global `lyre-wrap-bars`, off) is this order, with rows 4 and 5 added and the old global value used only to seed (section 6).

- **A live control never changes the file's settings.** It stays a session or per-song-per-device choice, as 0024 and 0025 say, so playing with a slider on stage cannot change what every device starts with. Only the Settings page's Save writes the blocks (0024's "write to file" for a single song stays what it is). The controls that write a `localStorage` key today (theme toggle, voicing and Smooth, sound, lyric size, Expand structure, the level pill, notation zoom, the editor toggles) keep doing so for the session on this device; those keys are no longer preferences but a **session memory** (row 1), cleared when the page's Save runs, so the saved value is what the next start uses.
- **The Settings page shows where each value comes from.** Each row carries a tag, `built-in`, `shared` or `<device name>`, and shows the shared value beside a device value that differs.
- **Why the device block sits below the song header.** A header says something about one song; a device block says something about every song, so the song-specific line stays more specific.

### 4. Writing it back
- **One path.** The Settings page saves through `songstore.js` (0034), the same Drive / local file / dev-server `/api/songs` code the song and setlist editors use, as an upsert of the settings blocks it changed (matched by block kind and device name, since a settings block has no title; `blockSaveKey`, `driveBlockMatches`, `splitDriveBlocks` learn a settings kind). It reads the file fresh, replaces only those blocks, and writes the whole file.
- **Save is one button, not a write per change.** Edits on the page are held in memory, with a "Save to <source name>" bar that counts the changes. One Save is one write, which keeps the race window and the number of Drive calls small. A block that ends up with no lines is removed.
- **Concurrent edits.** Today's read-then-write has no check: a settings Save and a song Save from two devices a few seconds apart can drop one of them. Settings writes make this slightly more likely (a page left open with unsaved edits), so `songstore.js` gains one shared guard for every save: read the Drive file's `modifiedTime` with the content, check it again just before writing, and if it moved, re-read and re-apply the blocks once; a second miss stops with "The file changed while saving; try again." (Drive's own API offers no stronger condition on a plain file update.) A local file or the dev server is a single writer on one machine, so it only gets the re-read. This guard is a change to code 0034 introduced; it is part of this decision and not a separate feature.
- **Offline, signed out, read-only, or no file.** The page still opens and shows the last settings it knows. Its Save is disabled with the reason in words ("Sign in to save to My Drive", "The dev server is read-only", "Viewing the public songs, which cannot be changed"). **The last settings read from the file are cached** in `localStorage` (`lyre-settings-cache`: the shared block and this device's block as text), so the app starts with them at once, before Drive answers, and works offline; the theme in particular must be known before the first paint, as `lyre-theme` is today. The cache is replaced by every successful read of the file and is never written back to it.
- **Public songs (no file connected).** There is no settings block in `songs-data.txt`; the built-in defaults apply and the page says "Connect a songs file to keep settings". Connecting a file is what makes settings persist and travel.

### 5. What stays in the browser
Only these, none of them a default for anything:

| localStorage key | What it is |
|---|---|
| `lyre-device-name` | Which device block applies here (section 2). |
| `lyre-drive-file-id`, `lyre-drive-file-name`, `lyre-drive-folder-id`, `lyre-drive-folder-name`; `lyre-drive-token` (`sessionStorage`); the local file handle (IndexedDB `lyre-local-file`) | Which file the app opens and the sign-in. Must stay local: it is how the file, and so the settings, are found. Shown read-only on the page, changed in the source chip (0007). |
| `lyre-settings-cache` | Last settings read from the file (section 4). |
| `lyre-wrap-song:<song>`, `lyre-view-song:<song>`, `lyre-notes:<song>` | Per-song Wrap, mode, and personal notes: state, not settings (0024, 0025). |
| `lyre-setlist-last` | Last open setlist: state. |
| `lyre-scale-root`, `-scale`, `-mode`, `-overlay*`, `-view`, `lyre-chord-sets`, `lyre-chord-set-active` | What the Scales page was last showing, and the saved chord sets: state and browser data (0019 keeps chord sets in the browser). |
| `lyre-wrap-bars` | Old global Wrap: legacy, read only (0024), used once to seed. |
| `lyre-theme`, `lyre-sound`, `lyre-voicing`, `lyre-voicing-smooth`, `lyre-lyric-size`, `lyre-expand-structure`, `lyre-setlist-view`, `lyre-notation-zoom`, `lyre-editor-plain`, `lyre-editor-softwrap` | **Today's preferences.** Become the settings above. Until a device's first Save they are read as that device's values (section 6); afterwards they only hold the session memory of section 3. |

The Settings page lists the browser-only items in a short "This device" footer (device name, connected file) and nothing else; every other row is a setting that lives in the file.

### 6. Migration
- **Nothing is written without a click.** On first load with a file connected and no settings block, the app uses the built-in defaults plus whatever each device already has in `localStorage`, exactly as today, so no device changes behaviour on the day the feature ships. The Settings page shows "No settings are saved in <file name> yet" and asks for a device name, then offers **"Save this device's values"** and **"Start from defaults"**.
- **"Save this device's values"** writes this device's current preference keys into a device block named for it, and only the keys it has set. It also offers "Use these for every device" as a second button, which writes them into the shared block instead (the first device Alex sets up is usually the one whose values he wants everywhere).
- **"Start from defaults"** writes an empty shared block with a comment line, so the page stops asking.
- **Another device's old values** are read as that device's own values until it names itself and saves; at that point the page offers the same two buttons, with the file's values shown beside its own so a stale preference is a visible choice, not a silent one.
- **No data move.** Existing songs, setlists and per-song keys are untouched.

### 7. The page
- **`settings.html`**, a page and not a dialog: it is linked from the other pages' nav, can be opened by URL, and holds some twenty rows, which a dialog would crowd on a phone. 0034's dialogs stay for editing one block of text.
- **A device picker at the top**: *Shared* and each device name found in the file, with the current device marked "(this device)" and preselected. Editing the *Shared* view changes the defaults for every device; editing a device view changes only that device's block, and works for another device too (set up the iPad from the laptop).
- **Phone first**, 375 px, dark mode, one column, rows at least 44 px tall; checked at about 1366 × 1024 for the iPad as well.
- **Groups**: *Playback* (BPM, Metronome, Sound, Voicing, Smooth), *Song display* (px per beat, px per lyric, Wrap, default Rehearsal | Live, Expand structure, Notation zoom), *Look and feel* (Theme, Setlist detail level), *Editor* (Plain editor, Soft-wrap).
- **Each row**: label, control, a source tag (`built-in`, `shared`, `<device name>`), and **Reset**. In the Shared view, Reset removes the line from the shared block. In a device view, Reset removes the line from that device block, so the shared value applies again.
- **Page-level buttons**: Save, **Reset all** for the view being shown (removes every line from that block, and asks first with a count), **Delete this device** (removes its block), and Rename. Reset all never touches the connection keys or per-song state.
- **A source line** at the top using the source chip (0007) so the file being edited is always named.

## Why
Alex wants the same defaults on the laptop, the phone and the iPad, and the iPad to differ where it should. The songs file is already the one thing every device opens (0001, 0028). Putting everything in it needs no second file or connection and no new sign-in, and the format is the one Alex already reads: header lines, blocks like a setlist. Named device blocks keep real differences (a dark phone, a light laptop, a bigger lyric size on the iPad) in the file with the rest, so nothing is lost when a browser's storage is cleared or a new device is added. Keeping live controls out of the file means a slider tapped on stage never changes another device's start.

## Alternatives considered
- **Settings per device only, in `localStorage` (the status quo with a page on top):** no file format or write risk, but the same values must be set again on every device, which is what was asked to avoid.
- **Shared block only, with device differences kept in `localStorage` as overrides (this ADR's first draft):** simpler (no device name), but device differences are lost when browser storage is cleared and cannot be set up from another device.
- **A second settings file or a Drive app-data file:** keeps the songs file free of non-song content, but adds a second connection to every device. Rejected for the reason 0028 gave for a separate setlists file.
- **Header lines at the top of the songs file instead of blocks:** the file's first block is a song, whose header block ends at the first blank line, so global lines would be read as part of that song. Blocks with their own marker avoid touching song parsing.
- **One block holding every device as sub-sections:** one write target, but a nested format unlike anything else in the file; one block per device matches how `Setlist:` and songs are already blocks.
- **Identify a device automatically (user agent, screen size):** no naming step, but browsers change and a name Alex chose is predictable and editable.
- **A JSON block:** easier to validate, but unlike every other thing in the file (0001) and unfriendly to edit in Drive.
- **Live controls write the saved value:** one fewer concept, but a stage tweak changes every device, and Rehearsal/Live, BPM and the like are meant to vary by moment.
- **Seed the first block automatically from the device that happens to open first:** saves a click, but writes to Alex's Drive file unasked and may pick a half-set-up device. A click is cheap.
- **A write on every change:** fewer lost edits, but many Drive round trips on a phone and a wider race with song saves.
- **A settings dialog on every page:** the same rows would have to be reachable from three pages; one page with a nav link does the job.

## Evidence
- Current storage: `theme.js`, `progressions.html` (voicing and Smooth near line 1736, lyric size, wrap, editor prefs, Drive ids), `chart.js` (`lyre-wrap-bars`, `lyre-wrap-song:`, `lyre-expand-structure`, `lyre-notation-zoom`), `views.js` (`lyre-sound`, per-field chord-builder keys), `setlist.html` (`lyre-setlist-view`, `lyre-setlist-last`), `theory.html` (`lyre-scale-*`, `lyre-chord-set*`), `songs.js` (`lyre-view-song:`), `songsource.js` (Drive file id), `drive.js` (token in `sessionStorage`), `localfile.js` (IndexedDB handle).
- Shared save path and the lack of any conflict check: `songstore.js` (`storeSave`), `drive.js` (`saveSongToDrive`, `splitDriveBlocks`, `blockSaveKey`), `localfile.js`, `devserver.py` (`LYRE_READONLY`).
- Related: 0001 (plain-text files), 0007 (source chip), 0019 (chord sets stay in the browser), 0024 (header vs live control, editor prefs), 0025 (`DefaultView`), 0028 (block kinds), 0031 (error rule), 0034 (shared save code).
- Mockup: none yet.

## Consequences
- **New code**: a settings-block parser with per-line warnings, a settings layer the pages read at start (cache first, file next), `settings.html` with its device picker, a settings kind in the block-matching code, and the `modifiedTime` guard in `songstore.js`. Every page's start-up must read the layered value instead of its own `localStorage` key; the theme is read before first paint.
- **Tests to add**: parse of every name and value (good, bad, unknown, repeated block, device names compared case-insensitively); a bad line never blocks songs or a save; a song error never blocks settings; precedence order, including a header beating a device block, a device block beating the shared block, and a live control beating all; the upsert replaces only the changed blocks and adds the shared block first when absent; an empty block is removed; rename moves a block; a Drive file that changed during a save is re-applied once, then stops with the message; read-only and signed-out Save disabled with a reason; first-load migration writes nothing until a click; Reset, Reset all and Delete this device; the page at 375 px and in dark mode.
- **Risks**: a bad hand edit of a block in Drive is contained to one line. A settings Save racing a song Save is reduced by the guard, not removed; Drive's revision history is the backstop. A typo in a device name makes a second block and the device looks unconfigured; the picker lists names so the mistake is visible and Rename fixes it. Not testable here: a real Drive write from two devices, and the iPad in landscape.
- **Check if it breaks**: if a device ignores a value, check the row's source tag (a song header or a per-song device value may be winning) before suspecting the parse.
- 0024's "write to file" for one song and the per-song Wrap and mode keys are unchanged: a song's header says what that song wants, the settings blocks say what everything wants.
- Suggested follow-ups, not part of this ADR: dated notes on 0024 and 0025 pointing here; editing a settings block as raw text from the page (as the setlist dialog does).
