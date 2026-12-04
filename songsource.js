// Where the songs come from, shared by the Progressions and Setlist pages (ADR 0032;
// the source chip is ADR 0007). Needs songs.js, drive.js and localfile.js first.
// Holds the connection state (Drive file, local file, "viewing public"), reads the
// songs file from whichever source is active, and paints the source chip. The popover
// that changes the source stays on the Progressions page.

// Drive connection state: the file id/name persist across reloads, the OAuth token never does.
let driveFileId = localStorage.getItem("lyre-drive-file-id") || null;
let driveFileName = localStorage.getItem("lyre-drive-file-name") || null;

// Local-file (File System Access API) state: a live handle kept in IndexedDB; its
// read/write permission is re-checked each session (see restoreLocalSource).
let localFileHandle = null;
let localFileName = null;
let localFilePermissionGranted = false;

// Whether GET /api/songs answered (true on devserver.py, false on a static host); null until checked.
let localApiAvailable = null;

// True while viewing the public list despite a connected file; a per-page-load choice.
let viewingPublic = false;

function activeSource() {
  if (viewingPublic) return "public";
  if (driveFileId) return "drive";
  if (localFileHandle) return "local";
  return "public";
}
function sourceNeedsReconnect() {
  const src = activeSource();
  return (src === "drive" && !driveAccessToken) || (src === "local" && !localFilePermissionGranted);
}
function sourceFileName() {
  const src = activeSource();
  if (src === "drive") return driveFileName || driveFileId;
  if (src === "local") return localFileName || "local file";
  return "songs-data.txt";
}

// Restores a previously connected local file from IndexedDB (no permission dialog).
async function restoreLocalSource() {
  if (!localFileSupported()) return;
  try {
    const restored = await loadLocalFileHandle();
    if (restored) {
      localFileHandle = restored;
      localFileName = restored.name;
      localFilePermissionGranted = await hasLocalFilePermission(restored);
    }
  } catch (e) {
    console.error("Failed to restore the local file handle:", e);
  }
}

// The blocks of the songs file, as text, from the active source. A connected file that
// can't be read yet (signed out) gives no blocks rather than falling back to the
// public list. Sets localApiAvailable on the public path.
async function fetchSongTexts() {
  // ADR 0037: every successful read of a real file refreshes the settings cache (never the public list).
  const cached = (texts) => { if (typeof cacheSettingsFromBlocks === "function") cacheSettingsFromBlocks(texts); return texts; };
  if (localFileHandle && !viewingPublic) {
    return localFilePermissionGranted ? cached(await loadSongsFromLocalFile(localFileHandle)) : [];
  }
  if (driveFileId && !viewingPublic) return cached(await loadSongsFromDrive(driveFileId));
  const res = await fetch("/api/songs");
  localApiAvailable = res.ok;
  if (res.ok) return cached(await res.json());
  const staticRes = await fetch("songs-data.txt");
  return staticRes.ok ? splitDriveBlocks(await staticRes.text()) : [];
}

// Draws the chip beside the title: icon, label, file name, "signed out" warning.
function paintSourceChip() {
  const chip = document.getElementById("sourceChipBtn");
  if (!chip) return;
  const src = activeSource(), needsReconnect = sourceNeedsReconnect();
  chip.classList.toggle("warn", needsReconnect);
  document.getElementById("sourceChipDot").className = "source-dot" + (needsReconnect ? " warn" : "");
  document.getElementById("sourceChipIcon").textContent = { public: "\u{1F310}", drive: "☁", local: "\u{1F4BB}" }[src];
  document.getElementById("sourceChipLabel").textContent = { public: "Public songs", drive: "My Drive", local: "Local file" }[src];
  document.getElementById("sourceChipFile").textContent = `· ${sourceFileName()}${needsReconnect ? " · signed out" : ""}`;
}
