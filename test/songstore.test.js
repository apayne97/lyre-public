// songstore.js (ADR 0034): the write layer both editors use. Run in a vm with stubbed
// source state and storage functions, recording what each target is asked to do.
const test = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");

const SRC = fs.readFileSync(path.join(__dirname, "..", "songstore.js"), "utf8");

function makeStore(state = {}, fetchImpl) {
  const calls = [];
  const ctx = {
    calls, driveAccessToken: "t", driveFileId: null, driveFileName: "", localFileHandle: null, localFileName: "", localFilePermissionGranted: true,
    localApiAvailable: true, paintSourceChip() {}, connectDrive: async () => {}, ensureLocalFilePermission: async () => true,
    saveSongToDrive: async (...a) => calls.push(["driveSave", ...a]), deleteSongFromDrive: async (...a) => calls.push(["driveDelete", ...a]),
    saveSongToLocalFile: async (...a) => calls.push(["localSave", ...a]), deleteSongFromLocalFile: async (...a) => calls.push(["localDelete", ...a]),
    fetch: fetchImpl || (async (url, init) => { calls.push(["fetch", url, init.method, JSON.parse(init.body)]); return { ok: true }; }),
    JSON, Error,
    ...state,
  };
  vm.createContext(ctx);
  vm.runInContext(SRC + "\n;this.api = { storeSave, storeDelete, storeTargetText, storeSaveErrorText };", ctx);
  return ctx;
}

test("a save with no Drive or local file posts the raw text to /api/songs", async () => {
  const c = makeStore();
  await c.api.storeSave("Setlist: Gig\n\nA\n");
  assert.deepEqual(c.calls, [["fetch", "/api/songs", "POST", { text: "Setlist: Gig\n\nA\n" }]]);
});

test("a save goes to the local file when one is connected, and to Drive otherwise", async () => {
  const local = makeStore({ localFileHandle: { name: "x.txt" }, localFileName: "x.txt" });
  await local.api.storeSave("raw");
  assert.equal(local.calls[0][0], "localSave");
  const drive = makeStore({ driveFileId: "abc" });
  await drive.api.storeSave("raw");
  assert.deepEqual(drive.calls[0], ["driveSave", "abc", "raw"]);
});

test("deleting a setlist asks for that name only, flagged as a setlist", async () => {
  const c = makeStore();
  await c.api.storeDelete({ title: "Friday gig", setlist: true });
  assert.deepEqual(c.calls, [["fetch", "/api/songs", "DELETE", { title: "Friday gig", setlist: true }]]);
  const d = makeStore({ driveFileId: "abc" });
  await d.api.storeDelete({ title: "Friday gig", setlist: true });
  assert.deepEqual(d.calls[0], ["driveDelete", "abc", "Friday gig", "", true]);
});

test("deleting a song sends Title and Artist", async () => {
  const c = makeStore();
  await c.api.storeDelete({ title: "T", artist: "A" });
  assert.deepEqual(c.calls[0].slice(1), ["/api/songs", "DELETE", { title: "T", artist: "A" }]);
});

test("a read-only server's reason is passed on, and the error text names the target", async () => {
  const c = makeStore({}, async () => ({ ok: false, status: 403, json: async () => ({ error: "read-only server" }) }));
  await assert.rejects(c.api.storeSave("x"), /read-only server/);
  assert.match(c.api.storeSaveErrorText(new Error("read-only server")), /not saved/);
  assert.match(makeStore({ driveFileId: "abc" }).api.storeSaveErrorText(new Error("x")), /Google Drive/);
});
