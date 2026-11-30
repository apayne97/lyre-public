# 0024: The song editor stays a plain textarea, drawn over a highlighted mirror, with an outline and a view strip

- **Status:** proposed
- **Date:** 2026-11-30
- **Supersedes:** (none)
- **Review by:** (optional)

## Decision
The song Edit box keeps a real `<textarea id="songText">` as the only thing you type into. A transparent copy of the same text sits behind it in a `<pre>` with identical font, padding and wrapping, and that mirror draws the highlighting: alternating faint shading for each bar between `|` (a wrapped line keeps its shading; a lyric line shades by its own bar split), accent-coloured bar lines, section headings, header keys, line tags (`-[Notes]`) and `:N` durations. No library is added and there is no build step.

Around the box:
- **Outline.** Every `Name:` section line is listed; clicking one moves the cursor there and scrolls the box to it (the line's offset is measured from a hidden copy of the text, since a wrapped textarea has no line positions). A sticky rail beside the box on wide screens; a "§ Sections" menu on phones.
- **View strip.** BPM, px per beat, px per lyric and Wrap controls above the box, and a Soft-wrap toggle for the text box itself. BPM, px per beat and px per lyric are written into the song's `BPM:`, `BeatWidth:` and `LyricSize:` headers (a "↳ file" mark shows a value comes from the header). Wrap and soft-wrap are not saved in the file; they stay per-device settings.
- **Precedence.** A header sets the starting value when the song loads; changing a control afterwards is a live override for this device and only changes the file text when you press the control's "write to file" action. When a song has no header for a setting, the per-device value (or the app default) is used. This is how `BPM:` and `BeatWidth:` already behave; `LyricSize:` is brought in line.
- **Copy rhythm.** A button on a `-[Notes]` line produces a `-[Rhythm]` line: the start position of each note as `@beat.16th` pins, bars kept as written. It is inserted below the line, ready to be reused as a template for other pitch lines (existing behaviour: a `[Rhythm]` line applies to every pitch-only line below it). Durations (`:N`) are not carried over, because `[Rhythm]` lines do not read them (0015).
- **Other buttons** (wrap long lines at N bars using the indented-continuation form from 0010, transpose, insert a section template) edit the textarea text only and are added after the above.

## Why
A plain textarea is the one input that is reliable with the iOS keyboard, selection and autocorrect, and the app promises a static site with no runtime dependencies. Highlighting and an outline give the "word-processor" feel without replacing the input. Mockups (overlay with bars only; with an outline rail; with outline chips and a view strip, each checked at desktop and phone width) showed shading, wrapped-line shading, outline jump and the phone menu all working with about 100 lines of script.

## Alternatives considered
- Vendored CodeMirror 6 (~200 KB): gives gutters, folding and commands, but breaks the no-dependency rule, needs a vendored build to be kept current, and needs separate iOS testing.
- A custom `contenteditable`: cursor, input-method and paste handling on phones would all become ours; not worth it.
- Making Wrap a file header too: not chosen; the right value differs by device (phone vs desktop) and is not a property of the song.
- Per-device value always wins, or the file always wins: the first makes a header a mere suggestion, the second stops a reader changing the view without editing the song.
- Copy rhythm as a durations-only `-[Notes]` line or a `-[Perc]` line: a `[Rhythm]` line already exists for exactly this reuse (Tutorial 4, Montuno), so no new line type is needed.

## Evidence
- Editor box: `progressions.html` (`#songText`); headers: `songs.js` (`BeatWidth`, `LyricSize` parse); per-device Wrap and lyric size: `progressions.html` (`lyre-wrap-bars`, `lyre-lyric-size`).
- Related: 0007 (editor panel holds only text, buttons and More), 0010 (continuation lines), 0015 (`:N`, not read in `[Rhythm]`).
- Mockups: `mockups-0053/editor.html?v=1|2|3` (not committed).

## Consequences
- Font, padding, wrapping and scroll of the textarea and the mirror must stay identical; a CSS change to one must change the other, and a test should pin the shared rule. If they drift, the highlighting visibly misaligns.
- Selection and caret stay native; only a transparent text colour hides the typed text, so a browser that ignores it would show doubled text (check Safari on iOS).
- The `LyricSize:` header now overrides the device value on load only, as BPM and BeatWidth do.
- Copy rhythm loses note lengths; if that matters later, `[Rhythm]` would need to read `:N` in a new decision.
