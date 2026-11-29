# 0008: The Scales page has one left rail and a Scale / Scale + chord / Chord mode switch, not a Show chord checkbox and a chord column

- **Status:** proposed
- **Date:** 2026-11-29
- **Supersedes:** (none)
- **Review by:** (optional)

## Decision
Scales has one left rail: a split-circle toggle (click the scale half and/or the chord half; at least one stays on, default both), the Play row, the scale and chord name block with a Back button for jumps, the Scale controls (root wheel, scale select, enharmonic-scales wheel; hidden when only the chord shows), then the chord builder with its three substitution wheel pickers (hidden when only the scale shows). The three modes are Scale, Scale + chord and Chord. A one-view dropdown (Chord Circle / Instrument / Notation) replaces the show/hide pills and phone tabs. There is no right-hand column and no "Show chord" checkbox. The mode is stored in localStorage `lyre-scale-mode` and shared as `viewMode`; the old on/off flag and old `overlayChord` share links map to Scale + chord / Scale.

## Why
The chord builder in a third column (PR #31) was hidden behind a checkbox, so a chord could not be looked at without a scale, and the page was three columns wide at desktop. A mode is a single choice with three values; a checkbox plus "is there a scale" were two controls for it, and two toggleable halves say it directly. One rail keeps phones simple (rail, then views).

## Alternatives considered
- A three-button Scale / Scale + chord / Chord switch (built first, replaced by the split circle).
- A, chord left and scale right: both always visible, but three columns on tablets and two panels before the circle on phones.
- C, chord strip above the views: roomiest for the wheels, but tall on phones and the Scale rail still needs somewhere to live.
- A "Show scale" checkbox with the chord always on: simpler, but no scale-only mode without the chord controls showing.

## Evidence
- PRs #45 to #59 (worker 0021): picker, wheels, markers, mode switch (#49), layout (#50), header/rail (#51), wheel pickers (#52), Back (#53), split toggle (#54), Tension (#55), playback glow (#56)
- `scales.html`, `views.js`, `theory.js` (`viewModeFlags`, `legacyViewMode`), `test/theory.test.js`, `test/pages.test.js`
- Earlier: PR #26 (Chords merged into Scales), PR #31 (chord column)

## Consequences
- `test/pages.test.js` expects the `viewMode` id; a Show chord checkbox coming back should prompt a new ADR.
- In Scale + chord the rail is tall (both blocks); on phones the chord controls come before the circle. If that hurts, collapse the chord section by default on phones rather than adding a column again.
- The scale/chord marker colours (pink chord, teal scale, split circle for both, same in light and dark; PR #48) are a separate decision and could get their own ADR.
