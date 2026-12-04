# 0036: The songs view lists no setlists and has no Prev/Next, and the Rehearsal | Live pills can be turned off

- **Status:** accepted
- **Date:** 2026-12-04
- **Supersedes:** (none). Narrows 0028 (the strip, drawer, Prev/Next and swipe on Progressions), 0032 (the `progressions.html#set=` link), 0007 (the song picker's Setlists group) and 0025 (one of two modes always active). None of them is edited.
- **Review by:** (optional)

## Decision
After using v2.6.0, three changes to the songs view (the Progressions page):

1. **No setlists in the song picker.** The picker lists songs only. A setlist is opened from the Setlist page (0032/0033), which plays a song from a set in its own level-5 chart.
2. **No set strip on Progressions.** Prev/Next, the `n / N` strip, the set drawer, the swipe between set songs, and the `progressions.html#set=<name>&i=<n>` entry are removed with the picker group, since nothing opens a set there any more. Kept: the `Setlist:` block and its grammar (0028), the Setlist page with its own Prev/Next, swipe and chart, the shared `swipeDecision` and `stepSetlist` helpers in `songs.js` (the Setlist page uses `swipeDecision`), and the message "Setlists are edited on the Setlist page" if one is pasted into the song editor. A row's title on the Setlist page now links to `setlist.html#set=<name>` (middle-click or new tab opens that set there).
3. **Rehearsal | Live can be turned off.** Clicking the pressed pill un-presses it. With neither pressed the mode is **All**: nothing is hidden, so lines and sections tagged `(rehearsal)`, `(live)` or `-[Tag]` all show, as in a song with no tags.
   - **Default.** Unchanged: a song opens in its saved mode, else the set's `DefaultView:`, else the song's `DefaultView:`, else Rehearsal. All is reached only by turning a pill off; `DefaultView:` stays `Rehearsal` or `Live`.
   - **Storage.** The per-song key of 0025 (`lyre-view-song:<song>`) may now also hold `all`, so a reload keeps it. Clicking a pill from All selects that pill.
   - **View strip.** It shows `All`. `→ file` is disabled in All, because the header cannot say it; the saved device value is untouched.
   - **Structure, warnings, playback.** All skips nothing in `Structure:`, adds no "hidden in …" notes, and plays every section. The `LIVE` badge shows in Live only.
   - **Setlist page.** Same behaviour, so the two pages agree: its pills are pressed when every song in the set is in that mode; clicking a pressed pill saves `all` for every song in the set, clicking an unpressed one saves that mode for all. With a mix of modes, or all in All, no pill is pressed, and a click picks that mode.

## Why
An accidental tap on the Rehearsal | Live pills is hard to undo while one is always active. A third state costs the smallest change: one more stored value and one early return in `songForView`, no new header and no new control. The set strip duplicated what the Setlist page now does better (a list, a chart per song, its own Prev/Next and swipe), and two ways in to a set meant two behaviours to keep alike.

## Alternatives considered
- **A third "All" pill:** an extra control for a state reached by un-pressing; the pills alone are enough.
- **Keep the strip but hide it unless opened from the Setlist page:** keeps code only one path used, and Alex asked to remove it.
- **Allow `DefaultView: All`:** lets the file carry the state, but a shared file would then show tagged lines for everyone; it is a device choice for now.
- **Keep an `All` view as the default for a song with no tags:** an untagged song looks the same in every mode, so it needs nothing.

## Evidence
- `progressions.html` (picker, `setViewMode`, view strip), `songs.js` (`songForView`, `warningsForView`, `storedViewMode`), `setlist.html` (its pills, row links), tests in `test/views.test.js`, `test/setlist.test.js`, `test/setlistpage.test.js`.
- Alex's screenshot of the picker with the red SETLISTS group, 2026-12-04.

## Consequences
- A `#set=` link into `progressions.html` (an old bookmark) now opens the page on its normal song and ignores the hash.
- `stepSetlist` in `songs.js` is no longer called by a page (the Setlist page uses `cycleSetlist`); its tests remain.
- 0028's text about the strip, drawer and Prev/Next, 0032's sentence on opening a song in the strip, 0007's picker groups and 0025's "one segment always active" should get a dated note pointing here once this is accepted.
