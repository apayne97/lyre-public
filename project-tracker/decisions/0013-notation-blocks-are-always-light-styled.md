# 0013: Notation blocks are always light-styled

- **Status:** proposed
- **Date:** 2026-11-30
- **Supersedes:** (none)
- **Review by:** (optional)

## Decision
A notation block (container, header, staff, noteheads, chord labels, repeat signs, captions, playback glow) looks the same in light and dark mode, and both look like light mode. The rest of the page follows the theme. The block re-declares the light palette's custom properties on `.notation-block`, sharing one rule with `:root`, so no colour is duplicated.

## Why
Notation reads like printed music: dark ink on a pale page. The light palette was tuned for that, and the glow and interval markers stay legible on it.

## Alternatives considered
- Keep following the theme: the dark variant was never tuned for staff drawing.
- Copy the light colours into a separate `.notation-block` rule: a later light-palette change would need a second edit.

## Evidence
- `style.css` (`:root, .notation-block`), `views.js` (`buildNotationBlockEl` reads only `var(--...)` colours).

## Consequences
A bright block sits on a dark page. A new variable added to the light palette reaches notation blocks automatically; a colour hard-coded in the notation drawing would not follow, so keep using variables.
