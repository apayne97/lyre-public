# 0031: Every bar line and repeat sign needs whitespace on each side; a glued one is a parse error that names the fix

- **Status:** accepted
- **Date:** 2026-12-03
- **Supersedes:** (none). Narrows 0017 (and 0009's sign list) only: what counts as a bar line and a repeat sign. What a sign means, and where a repeat may stand, is unchanged. (0017 is not edited; this ADR says so.)
- **Review by:** (optional)

## Decision
In every line that uses bar lines (chart chord lines, `-[Chords]`, `-[Notes]`, `-[Rhythm]` and the other block lines), each `|`, `||`, `|:`, `:|`, `:|xN` and `:|:` must have whitespace on both sides, or sit at the start or end of the line. A bar line or sign stuck to other text is a parse error, never a silent reinterpretation.

The error names the token, its section and line, and the fix, and every glued token is reported in one message with any other parse error so fixing them is one pass:
`Section "Verse": "C|G" has a bar line stuck to it: write "C | G".`

```
Right                         Error
C | G :|x2 | Am               C|G                 (write "C | G")
|: @1 @2 :|                   |:C | G:|x2         (write "|: C | G :|x2")
:4@1 | :8@1                   :4@1 |:8@1          (write "| :8@1")
C || G                        C||G                (write "C || G")
```

## Why
0027 gave note lengths a leading colon (`:8`). With 0017's pattern, `|:8@1` matched the `|:` repeat-open and left `8@1` behind, so a bar line followed by a length was read as a repeat. Making only repeat signs need a space (as first drafted) would leave plain `|` glued to text accepted and the rule split in two. One rule, "bar lines have spaces around them", is easy to state and to teach, matches how the tutorials and the public songs file already write them, and turns a silent misreading into an error with the replacement spelled out (the way 0017 handled `[Nx]`).

## Alternatives considered
- Space required only around repeat signs: two rules for one character, and `C|G` stays loosely parsed beside `|:8@1`, which is an error.
- Keep glued bar lines parsing, with a warning: songs would work today and break the day a new `:`-prefixed token arrives, as 0027's did.
- Reserve the colon for repeats and give lengths another prefix: undoes 0027's spelling after it shipped, and lengths are written far more often than repeats.

## Evidence
- Commit ec30c7b, PR #106: the narrower repeat-sign-only spacing in `extractRepeatMarks` (`songs.js`) and its test in `test/songs.test.js`; this ADR widens it.
- Related: 0009 (signs), 0017 (shared grammar), 0027 (lengths).

## Consequences
- The parser matches: PR #106 stopped glued repeat signs being read as repeats, and PR #108 makes any glued bar line or sign an error (chart chord lines and block lines), reporting every one at once.
- A song file with unspaced bar lines (including songs in Drive) fails to parse until edited; the error lists every occurrence. Check the public songs file and tutorials before the parser change ships.
- A future token that touches a bar line must stay compatible with this rule.
- Suggested follow-up, not part of this ADR: a dated note on 0017 pointing here.

## Update 2026-12-04
The error also names where the token is, in the editor's own numbering (ADR 0024): `Section "Verse", line 5, bar 1: "C|G" has a bar line stuck to it: write "C | G".` Lines count from the first line of the text; bars restart on every line, as the numbers above the bars do. Before the first heading there is no section name to show, so the message starts `Line 5, bar 1: ...` (never `Section ""`). The editor paints each glued token red. The rule itself is unchanged; the editor's "Fix bar spacing" button rewrites every glued token in the song.
