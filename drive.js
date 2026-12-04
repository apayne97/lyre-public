// Optional Google Drive-backed storage for Progressions, as an alternative
// to the local devserver's /api/songs — meant for a public deployment with
// no server of its own, where each visitor points the app at their OWN
// Drive file instead of everyone sharing one server-side songs-data.txt.
// Uses the `drive.file` OAuth scope (deliberately narrow: the app can only
// see files the user explicitly picked through the Google Picker below,
// never their whole Drive) plus the Drive REST API directly — no backend
// involved, everything runs in the browser.
//
// Fill these in from the Google Cloud Console (APIs & Services >
// Credentials): an OAuth 2.0 Client ID of type "Web application" (with
// this app's origin under Authorized JavaScript origins), and an API key
// (used by the Picker only). Neither is secret — they're meant to be
// visible in client-side code — but the API key should still be
// "restricted" in the console (to the Picker/Drive APIs, and to this
// app's actual domains) so it can't be reused elsewhere if copied out of
// the page source.
const DRIVE_CLIENT_ID = "646803858670-8r7k3h8mfgri92cqalhc8b70l3g62grd.apps.googleusercontent.com";
const DRIVE_API_KEY = "AIzaSyAcogjzidhCeWPLJhUlUV0oT5xM1i1Jxx8";
const DRIVE_SCOPE = "https://www.googleapis.com/auth/drive.file";
// The numeric prefix of the OAuth client ID above IS the Cloud project
// number — required on the Picker (setAppId below) so a picked file
// actually gets granted to this app under drive.file's narrow scope.
// Without it, the picker still lets you select a file, but the API
// never grants access to it — every read after "picking" 404s.
const DRIVE_APP_ID = "646803858670";

// New Drive files are created as plain text, NOT text/markdown. Our chart
// format reuses markdown-looking syntax for other things (`>` lyric lines,
// `---` song separators, `-` notation bullets, one `Field:` per line), and
// Drive treats .md files as markdown: opening/editing one in Drive's own
// viewer re-serializes it as real markdown — escaping `|`, `-`, `#`,
// `[2x]`, collapsing single newlines (so Title/Artist/Beats end up on one
// line) and turning `---` into a rule. That silently broke a songs file on
// 2026-10-28. Plain text gets none of that treatment.
const DRIVE_MIME = "text/plain";

// Same block format as devserver.py's songs-data.txt: chart texts joined by
// a "\n---\n" separator, so a Drive file and a local songs-data.txt are
// interchangeable (you could literally upload one as the other).
const DRIVE_SEP = "\n---\n";

let driveAccessToken = null; // set once connectDrive() resolves; short-lived (~1hr), re-requested on 401
let driveTokenClient = null;

// The token itself is otherwise memory-only, so a plain page navigation
// (progressions.html <-> theory.html are separate documents,
// not an SPA) would wipe it and force a fresh OAuth popup every time —
// even though the underlying grant is still good for up to an hour.
// sessionStorage survives navigation within the same tab (and only that
// tab), so stash the token plus its expiry there and restore it below
// instead of starting every page load fully disconnected.
const DRIVE_TOKEN_STORAGE_KEY = "lyre-drive-token";

function saveDriveToken(token, expiresInSeconds) {
  try {
    sessionStorage.setItem(DRIVE_TOKEN_STORAGE_KEY, JSON.stringify({
      token,
      expiresAt: Date.now() + expiresInSeconds * 1000,
    }));
  } catch (err) {} // private-browsing / storage-disabled — token just won't survive navigation
}

function clearDriveToken() {
  try { sessionStorage.removeItem(DRIVE_TOKEN_STORAGE_KEY); } catch (err) {}
}

// Called once, synchronously, below — not on every ensureDriveConnected()
// check, since a real 401 (revoked/actually-expired grant) still needs to
// fall through to a fresh connectDrive() the normal way.
function restoreDriveToken() {
  let saved;
  try { saved = JSON.parse(sessionStorage.getItem(DRIVE_TOKEN_STORAGE_KEY)); } catch (err) { return; }
  if (!saved) return;
  // A minute of slack so a token that's about to expire anyway doesn't
  // get used for one last request right as the page finishes loading.
  if (Date.now() > saved.expiresAt - 60_000) { clearDriveToken(); return; }
  driveAccessToken = saved.token;
}
restoreDriveToken();

function loadScriptOnce(src) {
  return new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src="${src}"]`);
    if (existing) {
      if (existing.dataset.loaded) resolve();
      else existing.addEventListener("load", () => resolve());
      return;
    }
    const script = document.createElement("script");
    script.src = src;
    script.onload = () => { script.dataset.loaded = "1"; resolve(); };
    script.onerror = () => reject(new Error(`Failed to load ${src}`));
    document.head.appendChild(script);
  });
}

async function ensureGisLoaded() {
  if (window.google && window.google.accounts && window.google.accounts.oauth2) return;
  await loadScriptOnce("https://accounts.google.com/gsi/client");
}

async function ensurePickerLoaded() {
  if (window.google && window.google.picker) return;
  await loadScriptOnce("https://apis.google.com/js/api.js");
  await new Promise((resolve, reject) => {
    gapi.load("picker", { callback: resolve, onerror: () => reject(new Error("Failed to load Google Picker")) });
  });
}

// Opens the Google sign-in/consent popup and resolves with an access
// token. Safe to call again later (e.g. after the token expires) — each
// call re-prompts unless the browser still has a live grant to reuse.
async function connectDrive() {
  await ensureGisLoaded();
  return new Promise((resolve, reject) => {
    driveTokenClient = google.accounts.oauth2.initTokenClient({
      client_id: DRIVE_CLIENT_ID,
      scope: DRIVE_SCOPE,
      callback: (resp) => {
        if (resp.error) { reject(new Error(resp.error)); return; }
        driveAccessToken = resp.access_token;
        saveDriveToken(resp.access_token, resp.expires_in);
        resolve(driveAccessToken);
      },
    });
    driveTokenClient.requestAccessToken();
  });
}

// Lets the user pick any existing file (picking it is what grants this
// app access to it, under the drive.file scope) — resolves to
// {id, name}, or null if they cancelled. `parentId`, when given, scopes
// the picker to that folder's contents instead of the whole Drive —
// pass the current driveFolderId so this stays consistent with where
// new files actually get created.
async function pickDriveFile(parentId) {
  await ensurePickerLoaded();
  return new Promise((resolve, reject) => {
    if (!driveAccessToken) { reject(new Error("Not connected to Google Drive yet.")); return; }
    const view = new google.picker.DocsView(google.picker.ViewId.DOCS)
      .setIncludeFolders(false)
      .setSelectFolderEnabled(false);
    if (parentId) view.setParent(parentId);
    const picker = new google.picker.PickerBuilder()
      .addView(view)
      .setOAuthToken(driveAccessToken)
      .setDeveloperKey(DRIVE_API_KEY)
      .setAppId(DRIVE_APP_ID)
      .setCallback((data) => {
        if (data.action === google.picker.Action.PICKED) {
          const doc = data.docs[0];
          resolve({ id: doc.id, name: doc.name });
        } else if (data.action === google.picker.Action.CANCEL) {
          resolve(null);
        }
      })
      .build();
    picker.setVisible(true);
  });
}

// Same grant mechanics as pickDriveFile, but for choosing a folder to
// create new Lyre files inside — lets a second device point at the same
// "Lyre Songs" folder an earlier device already created, instead of
// ensureDriveFolder() (below) silently making a duplicate one (it can't
// find that folder on its own — see the drive.file scope note above).
async function pickDriveFolder() {
  await ensurePickerLoaded();
  return new Promise((resolve, reject) => {
    if (!driveAccessToken) { reject(new Error("Not connected to Google Drive yet.")); return; }
    const view = new google.picker.DocsView(google.picker.ViewId.FOLDERS)
      .setSelectFolderEnabled(true);
    const picker = new google.picker.PickerBuilder()
      .addView(view)
      .setOAuthToken(driveAccessToken)
      .setDeveloperKey(DRIVE_API_KEY)
      .setAppId(DRIVE_APP_ID)
      .setCallback((data) => {
        if (data.action === google.picker.Action.PICKED) {
          const doc = data.docs[0];
          resolve({ id: doc.id, name: doc.name });
        } else if (data.action === google.picker.Action.CANCEL) {
          resolve(null);
        }
      })
      .build();
    picker.setVisible(true);
  });
}

async function createDriveFolder(name, parentId) {
  if (!driveAccessToken) throw new Error("Not connected to Google Drive yet.");
  const metadata = { name, mimeType: "application/vnd.google-apps.folder" };
  if (parentId) metadata.parents = [parentId];
  const res = await fetch("https://www.googleapis.com/drive/v3/files?fields=id,name", {
    method: "POST",
    headers: { Authorization: `Bearer ${driveAccessToken}`, "Content-Type": "application/json" },
    body: JSON.stringify(metadata),
  });
  if (!res.ok) throw new Error(`Couldn't create the Drive folder (${res.status}).`);
  return res.json();
}

// For "start a brand new file" instead of picking an existing one —
// creates it (empty, or pre-filled via `content` — used by the "upload a
// local file" path so a chosen songs-data.txt's real content lands in the
// new Drive file directly, no separate save step) and returns {id, name}.
// An app-created file needs no picker grant at all: drive.file scope
// always covers files the app itself creates, unlike a pre-existing file
// picked via pickDriveFile (see setAppId note above) — so this path has
// none of that failure mode.
async function createDriveFile(name, content = "", parentId = null) {
  if (!driveAccessToken) throw new Error("Not connected to Google Drive yet.");
  const boundary = "lyre-boundary-" + Math.random().toString(36).slice(2);
  const metadata = { name, mimeType: DRIVE_MIME };
  if (parentId) metadata.parents = [parentId];
  const body =
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(metadata)}\r\n` +
    `--${boundary}\r\nContent-Type: ${DRIVE_MIME}\r\n\r\n${content}\r\n` +
    `--${boundary}--`;
  const res = await fetch("https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name", {
    method: "POST",
    headers: { Authorization: `Bearer ${driveAccessToken}`, "Content-Type": `multipart/related; boundary=${boundary}` },
    body,
  });
  if (!res.ok) throw new Error(`Couldn't create the Drive file (${res.status}).`);
  return res.json();
}

// The one name Lyre expects a songs file to have. A stored file with any
// other name still works, but is surfaced (driveNameNotice) because it's
// usually a sign of a stale/duplicate/renamed file.
const DRIVE_CANONICAL_NAME = "songs-data.txt";

// Thrown instead of reading/writing when the stored file is in the Trash or
// no longer reachable. Incident 2026-11-30: the Drive API happily accepts
// writes to a trashed file, so saves looked "Saved" while going to the Trash.
// `code` is "trashed" or "gone"; `name` is the file's name when known.
class DriveFileUnavailableError extends Error {
  constructor(code, name, message) {
    super(message);
    this.name = "DriveFileUnavailableError";
    this.code = code;
    this.fileName = name;
  }
}

// Pure: decides from a files.get response (HTTP status + parsed metadata)
// whether the file is safe to use. Returns null if OK, else
// { code: "trashed"|"gone", message }.
function driveFileProblem(status, meta) {
  if (status === 404 || status === 403) {
    return { code: "gone", message: "Your Drive file is no longer available (deleted, or no longer shared with Lyre). Pick another file." };
  }
  if (meta && meta.trashed === true) {
    return { code: "trashed", message: `Your Drive file "${meta.name || meta.id}" is in the Trash. Restore it in Drive or pick another file.` };
  }
  return null;
}

// Pure: one-time, non-blocking hint when the connected file isn't named the
// canonical songs-data.txt. Returns text or null.
function driveNameNotice(meta) {
  if (!meta || !meta.name || meta.name === DRIVE_CANONICAL_NAME) return null;
  return `Note: this file is named "${meta.name}", not "${DRIVE_CANONICAL_NAME}".`;
}

// Name of the most recently checked file (read by progressions.html for
// driveNameNotice).
let lastDriveFileMeta = null;

// Checked before EVERY write (and on connect/load), not cached: a file can be
// trashed mid-session. One small files.get per save. Chosen over only
// checking `trashed` in the update response because that would refuse after
// the data had already gone to the trashed file; here nothing is written.
// (writeDriveFile also verifies `trashed` on the response, closing the tiny
// window between this check and the write.)
async function assertDriveFileUsable(fileId) {
  if (!driveAccessToken) throw new Error("Not connected to Google Drive yet.");
  const res = await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}?fields=id,name,trashed,mimeType`, {
    headers: { Authorization: `Bearer ${driveAccessToken}` },
  });
  const meta = res.ok ? await res.json() : null;
  const problem = driveFileProblem(res.status, meta);
  if (problem) throw new DriveFileUnavailableError(problem.code, meta && meta.name, problem.message);
  if (!res.ok) throw new Error(`Couldn't check the Drive file (${res.status}).`);
  lastDriveFileMeta = meta;
  return meta;
}

async function readDriveFile(fileId) {
  const res = await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`, {
    headers: { Authorization: `Bearer ${driveAccessToken}` },
  });
  if (!res.ok) throw new Error(`Couldn't read the Drive file (${res.status}).`);
  return res.text();
}

async function writeDriveFile(fileId, content) {
  await assertDriveFileUsable(fileId);
  const res = await fetch(`https://www.googleapis.com/upload/drive/v3/files/${fileId}?uploadType=media&fields=id,name,trashed`, {
    method: "PATCH",
    headers: { Authorization: `Bearer ${driveAccessToken}`, "Content-Type": DRIVE_MIME },
    body: content,
  });
  if (!res.ok) throw new Error(`Couldn't save to the Drive file (${res.status}).`);
  const meta = await res.json();
  const problem = driveFileProblem(res.status, meta);
  if (problem) throw new DriveFileUnavailableError(problem.code, meta.name, problem.message);
  return meta;
}

function splitDriveBlocks(raw) {
  return raw.split(DRIVE_SEP).map(t => t.trim()).filter(Boolean);
}

function joinDriveBlocks(blocks) {
  return blocks.length ? blocks.join(DRIVE_SEP) + "\n" : "";
}

// Same "does this block belong to the same song" check devserver.py does
// by Title+Artist — via parseSongHeaderTitleArtist (songs.js), NOT the full
// parseSongText, so a block that fails to parse can still be matched and
// overwritten/deleted by Title+Artist. Using the full parser here used to
// mean Save on a fixed-up broken entry could never find its OLD (still
// unparseable) block to replace, silently appending a duplicate instead.
function driveBlockMatches(blockText, title, artist, setlist = false) {
  const { title: blockTitle, artist: blockArtist, setlist: blockIsSet } = parseSongHeaderTitleArtist(blockText);
  // ADR 0028: a setlist is keyed on its name and never matches a song, or the reverse.
  return !!blockIsSet === !!setlist
    && blockTitle.toLowerCase() === title.toLowerCase()
    && (blockArtist || "").toLowerCase() === (artist || "").toLowerCase();
}

// Returns the raw chart-text blocks in the file — same shape GET
// /api/songs returns locally, so loadSavedSongs() can treat them
// identically regardless of which backend supplied them.
async function loadSongsFromDrive(fileId) {
  await assertDriveFileUsable(fileId);
  const raw = await readDriveFile(fileId);
  return splitDriveBlocks(raw);
}

// Once a Drive file is connected, the song list comes ENTIRELY from that
// file (see resetSongList in progressions.html) — no more built-in
// SEED_PROGRESSIONS overlaid alongside it. So an empty file (freshly
// created, or an existing one with nothing in it yet) gets those written
// into it once, up front — otherwise connecting would leave you staring
// at a blank dropdown instead of somewhere to start from. A file that
// already has content is left alone.
async function ensureDriveFileSeeded(fileId) {
  const texts = await loadSongsFromDrive(fileId);
  if (texts.length > 0) return;
  await writeDriveFile(fileId, joinDriveBlocks(Object.values(SEED_PROGRESSIONS)));
}

// What a block is saved and found under: a song by Title+Artist, a setlist (ADR 0028)
// by its name. Returns { error } for text that won't parse.
function blockSaveKey(chartText) {
  if (isSettingsBlock(chartText)) return parseSongHeaderTitleArtist(chartText); // ADR 0037
  if (isSetlistBlock(chartText)) {
    const set = parseSetlistText(chartText);
    return set.error ? { error: set.error } : { title: set.name, artist: "", setlist: true };
  }
  const parsed = parseSongText(chartText);
  return parsed.error ? { error: parsed.error } : { title: parsed.title, artist: parsed.artist, setlist: false };
}

// ADR 0037: Drive offers no stronger condition on a plain file update, so every save reads
// the file with its modifiedTime, applies `change(blocks)` to the blocks, checks modifiedTime
// again just before writing, and if it moved re-reads and re-applies once. A second miss stops.
// Returns whatever `change` returns (e.g. whether a block was removed).
async function driveModifiedTime(fileId) {
  const res = await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}?fields=modifiedTime`, {
    headers: { Authorization: `Bearer ${driveAccessToken}` },
  });
  if (!res.ok) throw new Error(`Couldn't check the Drive file (${res.status}).`);
  return (await res.json()).modifiedTime;
}

async function updateDriveBlocks(fileId, change) {
  for (let attempt = 0; attempt < 2; attempt++) {
    const before = await driveModifiedTime(fileId);
    const blocks = splitDriveBlocks(await readDriveFile(fileId));
    const result = change(blocks);
    const out = Array.isArray(result.blocks) ? result.blocks : blocks;
    if (await driveModifiedTime(fileId) === before) {
      await writeDriveFile(fileId, joinDriveBlocks(out));
      return result.value;
    }
  }
  throw new Error("The file changed while saving; try again.");
}

// Upsert by Title+Artist (a setlist: by name), same semantics as the local Save button.
async function saveSongToDrive(fileId, chartText) {
  const parsed = blockSaveKey(chartText);
  if (parsed.error) throw new Error(parsed.error);
  await updateDriveBlocks(fileId, (blocks) => {
    const out = blocks.slice();
    const idx = out.findIndex(b => driveBlockMatches(b, parsed.title, parsed.artist, parsed.setlist));
    if (idx === -1) out.push(chartText.trim());
    else out[idx] = chartText.trim();
    return { blocks: out };
  });
}

// Returns true if a matching song was actually found and removed.
async function deleteSongFromDrive(fileId, title, artist, setlist = false) {
  return updateDriveBlocks(fileId, (blocks) => {
    const kept = blocks.filter(b => !driveBlockMatches(b, title, artist, setlist));
    return { blocks: kept, value: kept.length !== blocks.length };
  });
}

// ADR 0037: one write for every settings block that changed (see applySettingsChanges).
async function saveSettingsToDrive(fileId, changes) {
  await updateDriveBlocks(fileId, (blocks) => ({ blocks: applySettingsChanges(blocks, changes) }));
}
