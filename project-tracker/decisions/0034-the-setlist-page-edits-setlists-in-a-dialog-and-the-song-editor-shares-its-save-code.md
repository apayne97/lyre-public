# 0034: Setlists and songs are each edited in a dialog; the two editors share one save/delete script

- **Status:** accepted
- **Date:** 2026-12-03
- **Supersedes:** (none). Reverses two sentences: 0032's "the page is read-only, so no file-write paths are touched" and 0028's editing of a `Setlist:` block through the Progressions editor panel ("New Setlist", "Edit set text", "Delete set"). The 0028 grammar is unchanged.
- **Review by:** (optional)

## Decision
- **An Edit button beside the setlist title** on `setlist.html` opens a dialog (an in-page modal over a dimmed page, closed by Cancel or Escape) holding the `Setlist:` block as text: name, `DefaultView:`, one `Title | Key | Note` per line. It has Save, Cancel and (for a saved set) Delete. A **New setlist** button in the setlist picker opens the same dialog empty, with the 0028 template.
- **Live feedback:** the dialog shows the parse warnings and unmatched titles from `parseSetlistText` / `resolveSetlist` as the text changes; Save is refused only for the errors 0028 already refuses (no name).
- **Removed from Progressions:** the "New Setlist" button and the set strip's "Edit set text" and "Delete set". Progressions keeps the set strip, drawer, Prev / Next and swipe, and the link into the Setlist page.
- **The song editor is a dialog too.** On Progressions the Editor panel (0024) opens as the same kind of in-page modal (dimmed page, Cancel / Escape) instead of a panel between the toolbar and the chart. Its contents and behaviour do not change.
- **Two editors, one write layer.** The setlist editor and the song editor stay separate components. What they share moves into one script, `songstore.js`: saving a block and deleting a block to whichever source is active (Drive file, local file, or the dev server's `/api/songs`), the "needs sign-in" handling, and the messages for each. Neither page keeps its own copy. The source chip's popover (choose or change the source) stays on Progressions (0032).
- **A sticky header on the Setlist page (amends 0033).** The setlist picker and the controls row (Prev, Rehearsal | Live, 1–5, Next) stay at the top while the list scrolls, on screens at least 700 px wide, so they are always one tap away.
- **Save updates the page in place** from the source, so what the page shows after a save is what was written.

## Why
A set is read and arranged on the Setlist page, so editing it there avoids a trip to another page and keeps Progressions about songs. A dialog keeps the page's layout and works the same on a phone and an iPad. The write code was already used by two flows on one page; a third caller on a second page is the point to give it one home.

## Alternatives considered
- **One popup editing both songs and setlists, opened from both pages:** one component, but the song editor (highlighted textarea, outline, section tools) is large and its needs differ; two editors with a shared write layer share what is actually common.
- **Keep setlist editing on Progressions:** no change, but a set cannot be edited where it is read.
- **A separate browser window:** awkward on an iPad and for sharing state with the page.

## Evidence
- 0028 (`Setlist:` block, "Edit set text", "New Setlist"); 0032 (read-only page, shared loading in `songsource.js`); 0033 (levels, Prev / Next); `progressions.html` save / delete paths for `saveSongToDrive`, `saveSongToLocalFile` and `/api/songs`; `drive.js`, `localfile.js`.
- Mockup: none yet.

## Consequences
- The setlist page now writes to the file: it needs the same sign-in and error handling as Progressions, and a test that Save writes under the set's name (not Title + Artist) and Delete removes only that block.
- Moving the write code out of `progressions.html` needs the song editor re-tested for Save and Delete on all three sources.
- Existing tests that look for `setEditBtn`, `newSetlistBtn` and `setDeleteBtn` on Progressions change.
- Not testable here: saving to a real Drive file or local file on a device.
