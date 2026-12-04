# 0024: The song editor stays a plain textarea, drawn over a highlighted mirror, with an outline and a view strip

- **Status:** accepted
- **Date:** 2026-11-30
- **Supersedes:** (none)
- **Review by:** (optional)

## Decision
The song Edit box keeps a real `<textarea id="songText">` as the only thing you type into. A copy of the same text sits behind it in a `<pre>` mirror with identical font, padding and wrapping, and that mirror draws the highlighting: alternating faint shading for each bar between `|` (a wrapped line keeps its shading; a lyric line shades by its own bar split), accent-coloured bar lines, section headings, header keys, line tags (`-[Notes]`) and `:N` durations. No library is added and there is no build step.

**Desktop only.** The overlay, outline and view strip target desktop widths. Below a width breakpoint (phones) the Edit box stays the plain textarea as today, with no mirror, outline or view strip; songs reach a phone through the Drive/songs workflow and heavy editing happens on desktop. Viewing is unaffected. (Disabling the box on phones was considered and not chosen: a plain box still allows a quick fix.)

**How the overlay is built.**
- On desktop, the textarea has `color: transparent`, `-webkit-text-fill-color: transparent` and an explicit `caret-color`, so the caret and selection stay native and only the mirror's text shows. Both elements use the same `font`, `letter-spacing`, `padding`, `border`, `tab-size`, `white-space: pre-wrap` and `overflow-wrap: anywhere`; one shared CSS rule sets them.
- The mirror's text is HTML-escaped (`&`, `<`, `>`) before spans are added, ends with a trailing newline or space so the last empty line takes up height, and has `overflow: hidden`. On every textarea `scroll` event its `scrollTop` and `scrollLeft` are copied from the textarea.
- Redraw is debounced with `requestAnimationFrame`. Past about 300 lines only the lines that changed are re-highlighted.
- **Plain editor.** A "Plain editor" toggle in the view strip switches off the mirror and shows the textarea as ordinary text (the textarea's own colour restored). The same plain mode is chosen automatically when `CSS.supports('-webkit-text-fill-color', 'transparent')` is false, and below the phone breakpoint. The toggle is a per-device setting.

Around the box:
- **Outline.** Every `Name:` section line is listed; clicking one moves the cursor there and scrolls the box to it. The line's offset is measured from a hidden copy of the text that uses the same width and wrapping, since a wrapped textarea has no line positions. A sticky rail beside the box; there is no phone version.
- **View strip.** BPM, px per beat, px per lyric and Wrap controls above the box, a Soft-wrap toggle for the text box itself, and the Plain editor toggle (desktop only). BPM, px per beat, px per lyric and Wrap are written into the song's `BPM:`, `BeatWidth:`, `LyricSize:` and `Wrap:` headers (a "↳ file" mark shows a value comes from the header). Soft-wrap and Plain editor stay per-device and are never written to the file.
- **`Wrap:` header.** `Wrap: 4` sets the number of bars per line (a whole number from 1 up; `Wrap: off` or `0` means no wrapping), in the style of `BPM:` and `BeatWidth:`. It is read by `parseSongText` like those headers and a value that is not a number or `off` gives a warning and is ignored. Wrap is the number of bars per line in the drawn chart and notation, not the text box's soft-wrap.
- **Precedence.** A header sets the starting value when the song loads; a live change on this device overrides it for that device, and only the control's "write to file" action changes the file. For Wrap the live change is also remembered on this device for that song (see below); BPM, px per beat and px per lyric stay per session as today, so a reload returns to the header or the app default. The "write to file" action for `DefaultView:` (0025) relies on this view strip.
- **How `Wrap:` meets the stored Wrap value.** One rule, evaluated on load, first match wins: (1) this device's saved Wrap for this song; (2) the song's `Wrap:` header; (3) the old global saved value (`lyre-wrap-bars`, read only; it is no longer written); (4) off. A live change to the Wrap control saves a per-song key on this device, so it wins from then on. "Write to file" on the Wrap control writes the header and clears this device's saved value for the song, so the file and the device agree again. The reason: each device keeps whatever suits it for a song, and a header is what a device with no preference starts from.
- **Writing a header that is absent.** "Write to file" replaces the value of an existing header line. If the header is not there, it inserts `Key: value` on a new line directly after the last line of the leading header block (the lines before the first section heading, counting a multi-line `Notes:` header with its indented continuation as one). With no header block it inserts at the top of the file, after `Title:` if that is the first line.
- **Copy rhythm.** A button on a `-[Notes]` line produces a `-[Rhythm]` line from the notes as parsed: one slot per written token (a note, chord, chord symbol or explicit `R` rest; rests added only to fill gaps are not written), each as an `@beat.16th` pin, with `:N` added where the note length differs from the one in force (lengths are read by `[Rhythm]` lines in 0027, and the line is spliced onto pitch lines as there). Bars are kept as written, and an indented continuation (0010) is copied as a continuation. A tied chain (`C4-C4`) becomes one slot holding the whole length; a legato `( )` group becomes the same group of pins. The line is inserted below the notes line, ready to be reused for other pitch lines (a `[Rhythm]` line applies to every pitch-only line below it). If 0027 is not accepted, the button writes pins only.
- **Other buttons** (wrap long lines at N bars using the indented-continuation form from 0010, transpose, insert a section template) edit the textarea text only and are added after the above.

## Why
A plain textarea is the most reliable input, and the app promises a static site with no runtime dependencies; on phones it is kept exactly as it is. Highlighting and an outline give the "word-processor" feel without replacing the input. Mockups (overlay with bars only; with an outline rail; with outline chips and a view strip, each checked at desktop and phone width) showed shading, wrapped-line shading and outline jump working with about 100 lines of script. A `Wrap:` header makes the saved file right on the device the song is meant for, while a device can still keep its own value.

## Alternatives considered
- Vendored CodeMirror 6 (~200 KB): gives gutters, folding and commands, but breaks the no-dependency rule, needs a vendored build to be kept current, and needs separate iOS testing.
- A custom `contenteditable`: cursor, input-method and paste handling would all become ours; not worth it.
- A phone version of the overlay, outline menu and view strip: phone editing is rare, and the iOS risks (ghost text, caret, IME) are avoided by keeping the plain textarea there.
- Disabling the Edit box on phones: not chosen; the plain box stays for quick fixes.
- Header always wins on load, or the device value always wins: the first stops a device keeping its own Wrap, the second makes the header a mere suggestion.
- Copy rhythm as a durations-only `-[Notes]` line or a `-[Perc]` line: a `[Rhythm]` line already exists for exactly this reuse (Tutorial 4, Montuno), so no new line type is needed.

## Evidence
- Editor box: `progressions.html` (`#songText`); headers: `songs.js` (`BeatWidth`, `LyricSize` parse, where `Wrap` is added); the current Wrap setting: `progressions.html` (`wrapSel`, `getWrapBars`, `lyre-wrap-bars`, a single global value) and `theory.js` (`parseWrapBars`); per-device lyric size: `lyre-lyric-size`.
- Related: 0007 (editor panel holds only text, buttons and More), 0010 (continuation lines), 0015 and 0027 (`:N`, and `:N` in `[Rhythm]`), 0025 (the Rehearsal/Live control uses the same view strip).
- Mockups: `mockups-0053/editor.html?v=1|2|3` (not committed).

## Consequences
- The mirror and textarea must stay identical in font, padding, wrapping, `tab-size` and scroll; a CSS change to one must change the other, and a test should pin the shared rule.
- Risks to test on desktop browsers (Chrome, Firefox, Safari): ghost text, caret or selection showing from the mirror, including IME composition; drift between the two layers on resize, a scrollbar appearing, or font zoom; re-render cost on long songs (debounce and changed-line-only drawing past about 300 lines); outline offsets when soft-wrap is on or off; and Copy rhythm on chords, rests, ties and continued lines.
- `Wrap:` is a new header: the songs-file grammar notes and the editor's header list gain it. Existing songs without it behave as today, and the global `lyre-wrap-bars` value is only read.
- The breakpoint decides between the overlay and the plain textarea; a tablet or a resized window crossing it must swap cleanly without losing the text or cursor.
- Soft-wrap and Plain editor stay per-device, so a header cannot set them.

## Amendment (2026-12-03, issue 110): the view strip is gone; settings are saved from the page
- The editor's view strip no longer repeats BPM, px per beat, px per lyric, Wrap and View, and its "→ file" buttons and "↳ file" marks are removed. Those settings already have controls on the page, so the page owns them. Soft-wrap and Plain editor stay in the editor (they have no page control and are never written to the file).
- A **Save settings** button on the page writes BPM, BeatWidth, LyricSize, Wrap, DefaultView and Transposed Key into the song's headers and saves, writing only the ones that differ from the header (a header that is absent and a value that is the app default is not written). It refuses while the editor holds unsaved edits. Writing Wrap or DefaultView clears this device's own saved value, as "→ file" did.
- The editor's Save button is **Save & Continue**: it saves the text and leaves the editor open. It writes no settings.
- **Add… dialog** replaces the Insert section dropdown. Each row (header block, chord section, chords with lyrics, notation block, and the `-[Notation]`, `-[Chords]`, `-[Rhythm]`, `-[Perc]`, `-[Key]`, `-[Time]`, `-[BPM]`, `-[Tag]` lines) says in a sentence what goes in it and shows its syntax. The rows are the `ADD_ENTRIES` table in `songs.js`, and a test parses every example. Sections go after the cursor's section; lines go below the notation block the cursor is in, else after the section's last line, with the placeholder selected. The header block adds only the missing Title, Artist, Original Key, Beats and BPM lines.
- **Original key wheel** in the editor tools row opens the key circle and writes `Original Key:`.
- **Unsaved changes:** every 5 seconds the text is compared with what was last loaded or saved; a badge by Save and a dot on Edit show a difference, the browser warns on leaving the page, and Load and New Song ask before replacing the edits.
