# 0035: Defaults live in one `Settings:` block in the songs file, edited on a Settings page; a device can override a value, and a few settings stay on the device

- **Status:** superseded by 0037
- **Date:** 2026-12-03
- **Supersedes:** (none). Extends 0024 and 0025: their precedence sentence ("a header sets the starting value; a live change on this device overrides it") gains a global layer between the song header and the built-in default, and 0024's four-step Wrap rule becomes one case of the general order below. 0028's block rules and 0034's shared save code are used as they are. Those ADRs are not edited.
- **Review by:** (optional)

## Decision
The app's defaults (tempo, sound, voicing, song display, look and feel) are stored in **one `Settings:` block inside the songs file**, so they follow Alex to every device that opens the same file. They are edited on a new page, **`settings.html`**, and nowhere else. A few preferences are tied to a screen or a connection and stay on the device; the page shows the two groups separately.

### 1. File format
- **A block like `Setlist:` (0028).** Separated from songs by `---`; its header block starts with `Settings:` instead of `Title:`; never listed as a song and never drawn. A file holds at most one. A second `Settings:` block gives a warning and the first one wins. Written where it already is; when absent it is added as the **first** block so a reader finds it without scanning the file.
- **Body: `Name: value` lines, in the style of song headers.** Where a song header of the same meaning exists the name is the same, so a value reads the same in a song and in the settings. Blank lines and lines starting with `#` are ignored. Names are case-insensitive; the app writes them as below.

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

- **A mistake costs one line, never the file.** An unknown name, or a value that does not read, gives a warning naming the line and is ignored; the other lines still apply and the built-in default fills the gap. A `Settings:` problem is a warning, never an error that refuses a save or hides songs. This is deliberately softer than 0031, where a glued bar line in a song is an error: a song body is music that would otherwise be misread, a setting is a default with a safe fallback. 0031's rule does not apply here (the block has no bar lines or repeat signs; a `|` in a value is ordinary text). The reverse also holds: a song with a 0031 error does not stop `Settings:` loading, since the block is parsed on its own.
- **Older copies of the app** would list the block as an "Untitled" song, as they would a `Setlist:` block (0028). The file may be shared with an old copy only until it is updated.

### 2. Precedence
For any value the first of these that exists wins:
1. **The live control this session** (the BPM slider, the Wrap control, and so on). Unchanged from 0024: it is not written anywhere by moving it.
2. **This device's saved value for this song**, where one exists today (Wrap in 0024, the Rehearsal/Live mode in 0025).
3. **The song's header** (`BPM:`, `BeatWidth:`, `LyricSize:`, `Wrap:`, `DefaultView:`).
4. **This device's override** of the setting (below).
5. **The file's `Settings:` value.**
6. **The built-in default** (today's values: 100 BPM, 56 px per beat, 17 px lyrics, metronome on, Rehearsal, and so on).

0024's Wrap rule (saved per song, header, old global `lyre-wrap-bars`, off) is this order with step 5 added and the old global value used only to seed (section 5). Where a song has no header, rows 3 and 2 are simply absent.

- **A live control never changes the file's settings.** It stays a session or per-song-per-device choice, as 0024 and 0025 say, so playing with a slider on stage cannot change what every other device starts with. Only the Settings page's Save writes the block (0024's "write to file" for a single song stays what it is).
- **A device override is an explicit choice made on the Settings page.** Each shared row has a "This device only" switch. Turning it on stores the value in this browser's `localStorage` (row 4) and leaves the file value alone; turning it off removes the override. The page marks any row where the device value differs from the file ("This device: Close, file: Rootless") with a "Use the shared value" button, and has one "Make this device follow the file" button.
- **Why row 4 sits below the header.** A header says something about one song; a device override says something about every song, so the song-specific line stays more specific.

### 3. Writing it back
- **One path.** The Settings page saves through `songstore.js` (0034), the same Drive / local file / dev-server `/api/songs` code the song and setlist editors use, as an upsert of the single `Settings:` block (matched by block kind, since there is no name; `blockSaveKey`, `driveBlockMatches`, `splitDriveBlocks` learn a settings kind). It reads the file fresh, replaces only that block, and writes the whole file.
- **Save is one button, not a write per change.** Edits on the page are held in memory, with a "Save to <source name>" bar that counts the changes. One Save is one write, which keeps the race window and the number of Drive calls small.
- **Concurrent edits.** Today's read-then-write has no check: a settings Save and a song Save from two devices a few seconds apart can drop one of them. Settings writes make this slightly more likely (a page left open with unsaved edits), so `songstore.js` gains one shared guard for every save: read the Drive file's `modifiedTime` with the content, check it again just before writing, and if it moved, re-read and re-apply the block once; a second miss stops with "The file changed while saving; try again." (Drive's own API offers no stronger condition on a plain file update.) A local file or the dev server is a single writer on one machine, so it only gets the re-read. This guard is a change to code 0034 introduced; it is part of this decision and not a separate feature.
- **Offline, signed out, read-only, or no file.** The page still opens and shows the last settings it knows. Its Save is disabled with the reason in words ("Sign in to save to My Drive", "The dev server is read-only", "Viewing the public songs, which cannot be changed") and each row still offers "This device only". **The last settings read from the file are cached** in `localStorage` (`lyre-settings-cache`), so the app starts with them at once, before Drive answers, and works offline; the theme in particular must be known before the first paint, as `lyre-theme` is today. The cache is replaced by every successful read of the file and is never written back to it.
- **Public songs (no file connected).** There is no `Settings:` block in `songs-data.txt`; the built-in defaults and device overrides apply. Connecting a file is what makes settings shared.

### 4. What stays on the device
The page lists these in a second group, **"This device only"**, with a line explaining that they are not shared. Everything else is shared, with the optional device override above.

| localStorage key | What it is | Kind |
|---|---|---|
| `lyre-drive-file-id`, `lyre-drive-file-name`, `lyre-drive-folder-id`, `lyre-drive-folder-name` | Which Drive file the app opens | Connection. Must stay on the device: it is how the file, and so the settings, are found. Shown read-only on the page, changed in the source chip (0007). |
| `lyre-drive-token` (`sessionStorage`), the local file handle (IndexedDB `lyre-local-file`) | Sign-in and the local file | Connection; not shown. |
| `lyre-editor-plain`, `lyre-editor-softwrap` | Plain editor, Soft-wrap | Device setting, as 0024 already says: never written to the file. On the page, "This device only" group. |
| `lyre-notation-zoom` | Notation size | Device setting: depends on the screen. On the page, "This device only" group. |
| `lyre-theme`, `lyre-sound`, `lyre-voicing`, `lyre-voicing-smooth`, `lyre-lyric-size`, `lyre-expand-structure`, `lyre-setlist-view` (level) | Today's per-device preferences | **Become shared settings** (`Theme`, `Sound`, `Voicing`, `SmoothVoicing`, `LyricSize`, `ExpandStructure`, `SetlistLevel`). The existing keys keep their names and become the device-override layer (row 4); the live controls that write them today (voicing, sound, lyric size, theme toggle, level pill) keep writing them, so nothing about how they feel changes. |
| `lyre-wrap-bars` | Old global Wrap | Legacy, read only (0024). |
| `lyre-wrap-song:<song>`, `lyre-view-song:<song>`, `lyre-notes:<song>` | Per-song Wrap, mode, and personal notes | State, not settings. Not on the page. |
| `lyre-setlist-last` | Last open setlist | State. Not on the page. |
| `lyre-scale-root`, `-scale`, `-mode`, `-overlay*`, `-view`, `lyre-chord-sets`, `lyre-chord-set-active` | What the Scales page was last showing, and the saved chord sets (0019) | State and browser data. Not on the page; chord sets stay in the browser as 0019 says. |
| *(new)* `lyre-settings-cache` | Last `Settings:` block read from the file | Cache, section 3. |
| *(new)* the `lyre-settings-*` override keys, if a setting has no key today (`BPM`, `Metronome`, `BeatWidth`, `DefaultView`) | Device overrides | Override layer. |

The split is shown, not hidden: two headed groups, an "On this device" tag on each device-only row, and a note under the page title saying which file the shared settings are saved in.

### 5. Migration
- **Nothing is written without a click.** On first load with a file connected and no `Settings:` block, the app uses the built-in defaults plus whatever each device already has in `localStorage`, exactly as today. The Settings page shows "No settings are saved in <file name> yet" with two buttons: **"Save this device's values"** (builds the block from the keys this device has set, leaving the others at their defaults) and **"Start from defaults"** (writes an empty block with a comment line, so the page stops asking). Either writes through the path above; the first device Alex opens the page on writes the first block.
- **Old values become overrides, with a way out.** On the other devices, existing `localStorage` values are read as device overrides (row 4), so no device changes behaviour on the day the feature ships. The page flags every row where a device value differs from the file, and "Make this device follow the file" clears them in one tap. The cost of this choice is that settings reach another device only after that device's old override is cleared; the alternative (ignore old values, so the file wins at once) was weighed below.
- **No build step, no data move.** Existing songs, setlists and per-song keys are untouched.

### 6. The page
- **`settings.html`**, a page and not a dialog: it is linked from the other pages' nav, can be opened by URL, and holds some twenty rows, which a dialog would crowd on a phone. 0034's dialogs stay for editing one block of text.
- **Phone first**, 375 px, dark mode, one column, rows at least 44 px tall; checked at about 1366 × 1024 for the iPad as well.
- **Groups**: *Playback* (BPM, Metronome, Sound, Voicing, Smooth), *Song display* (px per beat, px per lyric, Wrap, default Rehearsal | Live, Expand structure), *Look and feel* (Theme, Setlist detail level), *This device only* (Plain editor, Soft-wrap, Notation zoom, the connected file).
- **Each shared row**: label, control, a "file" or "this device" tag, a "This device only" switch, and **Reset**. Reset on a shared row removes that line from the block (the built-in default applies again) and, if there is a device override, removes it too; Reset on a device-only row removes the key.
- **Page-level buttons**: Save, **Reset all** (removes every line from the block, and asks first with a count), and "Make this device follow the file". Reset all never touches the connection keys or per-song state.
- **A source line** at the top using the source chip (0007) so the file being edited is always named.

## Why
Alex wants the same defaults on the laptop, the phone and the iPad, and the songs file is already the one thing every device opens (0001, 0028). Putting the defaults in it needs no second file or connection and no new sign-in, and the format is the one Alex already reads: header lines, a block like a setlist. Keeping live controls out of the file means a slider tapped on stage never changes another device's start. Per-device overrides keep real differences (a dark phone, a light laptop) possible, and surfacing every difference stops a forgotten override from silently defeating the sharing.

## Alternatives considered
- **Settings per device only, in `localStorage` (the status quo with a page on top):** no file format or write risk, but the same values must be set again on every device, which is what was asked to avoid.
- **A second settings file or a Drive app-data file:** keeps the songs file free of non-song content, but adds a second connection to every device. Rejected for the reason 0028 gave for a separate setlists file.
- **Header lines at the top of the songs file instead of a block:** the file's first block is a song, whose header block ends at the first blank line, so global lines would be read as part of that song. A block with its own marker avoids touching song parsing.
- **A JSON block:** easier to validate, but unlike every other thing in the file (0001) and unfriendly to edit in Drive.
- **Live controls write the shared value:** one fewer concept, but a stage tweak changes every device, and Rehearsal/Live, BPM and the like are meant to vary by moment.
- **Old `localStorage` values ignored on the first load (the file wins at once):** sharing works immediately, but a device that was set up carefully changes silently the day the feature ships.
- **Seed the first block automatically from the device that happens to open first:** saves a click, but writes to Alex's Drive file unasked and may pick a half-set-up device. A click is cheap.
- **A write on every change:** fewer lost edits, but many Drive round trips on a phone and a wider race with song saves.
- **A settings dialog on every page:** the same rows would have to be reachable from three pages; one page with a nav link does the job.

## Evidence
- Current storage: `theme.js`, `progressions.html` (voicing and Smooth near line 1736, lyric size, wrap, editor prefs, Drive ids), `chart.js` (`lyre-wrap-bars`, `lyre-wrap-song:`, `lyre-expand-structure`, `lyre-notation-zoom`), `views.js` (`lyre-sound`, per-field chord-builder keys), `setlist.html` (`lyre-setlist-view`, `lyre-setlist-last`), `theory.html` (`lyre-scale-*`, `lyre-chord-set*`), `songs.js` (`lyre-view-song:`), `songsource.js` (Drive file id), `drive.js` (token in `sessionStorage`), `localfile.js` (IndexedDB handle).
- Shared save path and the lack of any conflict check: `songstore.js` (`storeSave`), `drive.js` (`saveSongToDrive`, `splitDriveBlocks`, `blockSaveKey`), `localfile.js`, `devserver.py` (`LYRE_READONLY`).
- Related: 0001 (plain-text files), 0007 (source chip), 0019 (chord sets stay in the browser), 0024 (header vs live control, editor prefs per device), 0025 (`DefaultView`), 0028 (block kinds), 0031 (error rule), 0034 (shared save code).
- Mockup: none yet.

## Consequences
- **New code**: a `Settings:` block parser with per-line warnings, a settings layer the pages read at start (cache first, file next), `settings.html`, a settings kind in the block-matching code, and the `modifiedTime` guard in `songstore.js`. Every page's start-up must read the layered value instead of its own `localStorage` key; the theme is read before first paint.
- **Tests to add**: parse of every name and value (good, bad, unknown, duplicate block); a bad line never blocks songs or a save; a song error never blocks `Settings:`; precedence order, including a header beating a device override and a device override beating the file; the upsert replaces only the settings block and adds it first when absent; a Drive file that changed during a save is re-applied once, then stops with the message; read-only and signed-out Save disabled with a reason; first-load migration writes nothing until a click; Reset and Reset all; the page at 375 px and in dark mode.
- **Risks**: a bad hand edit of the block in Drive is contained to one line (above). A settings Save racing a song Save is reduced by the guard, not removed; a Drive revision history is the backstop. A device with old overrides looks unchanged by a shared setting until cleared; the "differs from the file" marks exist for this. Not testable here: a real Drive write from two devices, and the iPad in landscape.
- **Check if it breaks**: if a device ignores the file's value, look for a device override (row 4) or a per-song value (row 2) before suspecting the parse; the Settings page marks both.
- 0024's "write to file" for one song and the per-song Wrap and mode keys are unchanged, so both mechanisms remain: a song's header says what that song wants, the Settings block says what everything wants.
- Suggested follow-ups, not part of this ADR: dated notes on 0024 and 0025 pointing here; editing the `Settings:` block as raw text from the page (as the setlist dialog does).
