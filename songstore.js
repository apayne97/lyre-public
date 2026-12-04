// Writing blocks to the active songs file, shared by the song editor (Progressions) and the
// setlist editor (Setlist page) (ADR 0034). The file is a Drive file, a local file or the dev
// server's /api/songs, whichever songsource.js says is active. Needs songsource.js, drive.js and
// localfile.js first. These throw on failure; the callers word the message with storeSaveErrorText.

// Redraws whatever the page shows about the source (the chip, and Progressions' popover and notices).
function repaintSource() {
  paintSourceChip();
  if (typeof updateStorageStatusUI === "function") updateStorageStatusUI();
}

async function ensureDriveConnected() {
  if (driveAccessToken) return;
  await connectDrive();
  repaintSource();
}

async function ensureLocalFileConnected() {
  if (localFilePermissionGranted) return;
  localFilePermissionGranted = await ensureLocalFilePermission(localFileHandle);
  repaintSource();
  if (!localFilePermissionGranted) throw new Error("Permission to access that file was denied.");
}

// What a save or delete writes to, in words, for confirm() texts.
function storeTargetText() {
  return localFileHandle
    ? `your local file "${localFileName}"`
    : driveFileId ? `your Google Drive file "${driveFileName || driveFileId}"` : "songs-data.txt";
}

// Saves one block (a song or a "Setlist:" block), replacing the one with the same Title+Artist
// (a setlist: the same name).
async function storeSave(rawText) {
  if (localFileHandle) {
    await ensureLocalFileConnected();
    await saveSongToLocalFile(localFileHandle, rawText);
  } else if (driveFileId) {
    await ensureDriveConnected();
    await saveSongToDrive(driveFileId, rawText);
    repaintSource();
  } else {
    const res = await fetch("/api/songs", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: rawText }) });
    if (!res.ok) {
      // 403 = devserver.py is read-only (LYRE_READONLY); surface its reason.
      const body = await res.json().catch(() => ({}));
      throw new Error(res.status === 403 && body.error ? body.error : "save failed");
    }
  }
}

// ADR 0037: saves the settings blocks that changed in one write. changes: [{ device, from?, values }]
// (device null = the shared block; empty values remove the block).
async function storeSaveSettings(changes) {
  if (localFileHandle) {
    await ensureLocalFileConnected();
    await saveSettingsToLocalFile(localFileHandle, changes);
  } else if (driveFileId) {
    await ensureDriveConnected();
    await saveSettingsToDrive(driveFileId, changes);
    repaintSource();
  } else {
    const res = await fetch("/api/settings", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ changes: changes.map(c => ({ device: c.device, from: c.from !== undefined ? c.from : c.device, text: c.text !== undefined ? c.text : serializeSettings(c.device, c.values) })) }) });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      throw new Error(res.status === 403 && body.error ? body.error : "save failed");
    }
  }
}

// Deletes one block: a song by Title+Artist, or a setlist by name ({ title: name, setlist: true }).
async function storeDelete({ title, artist = "", setlist = false }) {
  if (localFileHandle) {
    await ensureLocalFileConnected();
    await deleteSongFromLocalFile(localFileHandle, title, artist, setlist);
  } else if (driveFileId) {
    await ensureDriveConnected();
    await deleteSongFromDrive(driveFileId, title, artist, setlist);
    repaintSource();
  } else {
    const body = setlist ? { title, setlist: true } : { title, artist };
    const r = await fetch("/api/songs", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    if (!r.ok) throw new Error("delete failed");
  }
}

// The sentence for a failed save: the change is on the page, but not in the file.
function storeSaveErrorText(e) {
  return localFileHandle
    ? `Updated here, but couldn't save to "${localFileName}": ${e.message}`
    : driveFileId
      ? `Updated here, but couldn't save to Google Drive: ${e.message}`
      : localApiAvailable === false
        ? "Updated here, but not saved anywhere permanently — connect Google Drive (or a local file) to save your songs."
        : /read-only/.test(e.message)
          ? "Updated here, but not saved. " + e.message
          : "Updated here, but couldn't save to songs-data.txt — is devserver.py running?";
}
