# lyre-public

A static HTML/JS chord/theory app (no build step). Sessions working here are
often `/worker` sessions in their own git worktree, with no memory of past
lyre-public conversations — the norms below exist to make up for that.

Prefer working on this repo from the pantheon `software` profile (`~/pantheon/software`),
which loads the shared rules (`~/pantheon/CLAUDE.md`) and the lyre memory
(`~/pantheon/software/memory/project_lyre_app.md`). If this session was started here
instead, read those two files first.

## Before implementing

Alex's idea, as first described, is often not quite what he means. Don't
start editing right after he outlines something — first restate, in a few
sentences: what you understand the goal to be, and the specific approach
you're about to take (which files, what changes). Wait for him to confirm or
correct before writing code. This replaces guessing, building the wrong
thing, and redoing it after he clarifies.

## While working

- **Ask before big changes.** A big change is anything touching more than a
  couple of files, changing a data format/schema, or altering behavior
  beyond what was asked. Small, obviously-scoped edits (a typo, a style
  tweak, the exact thing just confirmed above) don't need a check-in.
- **When something breaks or the original approach doesn't work**, stop and
  bring it to Alex rather than picking a new approach yourself. Explain what
  broke and what the options are — he wants to be part of that decision, not
  just told the outcome.
- **Explain briefly after each turn** — what you changed and why, a couple
  of sentences, not a full report.

## Git / merge flow

Feature work never goes straight to `main`. The flow (see the comment in
`.github/workflows/test.yml`) is:

1. Branch off `dev`, commit locally, push the branch to origin.
2. Open a PR into **`dev`** (not `main`) and let CI (Tests) finish.
3. Merge into `dev` only once CI has passed — check the actual run
   (`gh run list` / `gh pr checks`), don't assume. Ask Alex before merging.
4. `main` is then **fast-forwarded from `dev`** (same SHAs), so the check
   that ran on `dev` satisfies `main`'s branch protection. Don't squash or
   merge-commit into `main` — that makes `dev` diverge from it.

**Exception: ADR/SDR-only changes.** A commit that touches only
`project-tracker/decisions/` and `project-tracker/WHAT-IS-AN-ADR.md` (no code,
tests, `songs-data.txt` or HTML) is committed and pushed straight to `dev`: no
branch, no PR, no merge check. `git fetch` first and push as a fast-forward,
never forced. Anything else in the commit means the normal flow above.

Run the tests locally before opening the PR: `node --test` (plain
`npm test` can fail on very new local Node versions; CI uses Node 20).

## Cutting a release

Releasing = tagging the `dev` state as a version and fast-forwarding `main`
to it. Before tagging, in order:

1. **Green dev.** CI passed on the `dev` head; `node --test` passes with
   nothing skipped; skim the test list against the PRs merged since the last
   tag and add tests for anything user-visible that has none.
2. **Public songs file.** `songs-data.txt` parses with no warnings (the
   "parses cleanly" test enforces this) on the newest grammar (`-[Notes]`,
   `-[Chords]`, `-[Key]`, `-[Perc]`...), and every feature is mapped to one
   tutorial song (the four themed `Tutorial N:` songs after `Start here`;
   `test/tutorials.test.js` fails if a feature is demoed in none or in more
   than one). List the features merged since the last tag with
   `gh pr list --state merged --search "merged:>YYYY-MM-DD"`; add a demo to the
   song that owns its theme and a row in the test's feature map, or a line in the release notes if it's UI-only (the tutorials keep `Notes:` out of the way).
3. **Release notes.** Draft them from those PRs and show Alex before publishing.
4. **Tag and publish** on the `dev` commit (`gh release create vX.Y.Z --target <sha>`),
   then fast-forward `main` to the same SHA. `main` protection rejects the
   push until push-CI for that `dev` commit has finished, so wait for it.
5. `git pull` `dev` locally afterwards.

## Verification

After a batch of frontend changes, start a local static server (e.g.
`python3 -m http.server <port>` from the repo/worktree root) and give Alex
the `http://localhost:<port>/<page>.html` link unprompted — don't wait for
him to ask. Reuse a consistent port across the session; restart the server
if it died earlier.
