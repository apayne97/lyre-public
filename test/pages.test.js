// Static checks on the page HTML (there's no browser in CI): the merged
// Theory page must reference only element ids that exist, and nothing may
// still link to the removed Chords page.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");
const read = (f) => fs.readFileSync(path.join(root, f), "utf8");

test("chords.html is gone and no page links to it", () => {
  assert.equal(fs.existsSync(path.join(root, "chords.html")), false);
  for (const f of ["theory.html", "progressions.html", "index.html"]) {
    assert.ok(!read(f).includes("chords.html"), `${f} still links to chords.html`);
  }
});

test("theory.html only looks up ids that exist in the page", () => {
  const html = read("theory.html");
  const ids = new Set([...html.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]));
  const script = html.slice(html.indexOf("<script>", html.indexOf("views.js")));
  const wanted = new Set();
  for (const m of script.matchAll(/getElementById\(\s*"([^"]+)"/g)) wanted.add(m[1]);
  // ids listed in the arrays (share ids, change listeners)
  for (const m of script.matchAll(/"([A-Za-z][\w-]*)"/g)) {
    if (/^(root|scale|instrument|show[A-Z]\w*|viewMode|chord[A-Z]\w*|cat-\w+)$/.test(m[1])) wanted.add(m[1]);
  }
  // The chord builder derives ids from its "chord" prefix.
  for (const n of ["Root", "Quality", "Size", "Seventh", "Alt5", "Alt9", "Alt11", "Alt13", "SeventhWrap", "Alt9Wrap", "Alt11Wrap", "Alt13Wrap"]) wanted.add("chord" + n);
  const missing = [...wanted].filter(i => !ids.has(i));
  assert.deepEqual(missing, []);
});

test("theory.html offers the chord controls the old Chords page had", () => {
  const html = read("theory.html");
  for (const id of ["viewMode", "chordRoot", "subWheels", "playChordBtn"]) {
    assert.ok(html.includes(`id="${id}"`), id);
  }
});

test("progressions.html only looks up ids that exist, with the decluttered toolbar", () => {
  const html = read("progressions.html");
  const ids = new Set([...html.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]));
  const wanted = new Set();
  for (const m of html.matchAll(/getElementById\(\s*"([^"]+)"/g)) wanted.add(m[1]);
  // ids built at runtime by renderStructureNav
  ids.add("expandStructureBtn");
  assert.deepEqual([...wanted].filter(i => !ids.has(i)), []);
  // Five view pills; the retired toggles must not come back as pills.
  const pills = html.slice(html.indexOf('class="filter-panel"'), html.indexOf("</div>", html.indexOf('class="filter-panel"')));
  assert.deepEqual([...pills.matchAll(/type="checkbox" id="(\w+)"/g)].map(m => m[1]),
    ["showPiano", "showNotes", "showNotation", "showLyrics", "showChords"]);
  for (const id of ["editSongBtn", "pianoPanel", "pianoModeTabs"]) assert.ok(ids.has(id), id);
});

test("progressions.html: view pills follow the on-page order of their content", () => {
  const html = read("progressions.html");
  const at = (id) => html.indexOf(`id="${id}"`);
  const pill = (id) => at(id);
  const content = ["pianoPanel", "notesBlock", "notationBlocksRow", "lyricsBlocksRow", "leadsheet"];
  const pills = ["showPiano", "showNotes", "showNotation", "showLyrics", "showChords"];
  for (let i = 1; i < content.length; i++) {
    assert.ok(at(content[i - 1]) < at(content[i]), `${content[i - 1]} comes before ${content[i]}`);
    assert.ok(pill(pills[i - 1]) < pill(pills[i]), `${pills[i - 1]} pill comes before ${pills[i]}`);
  }
});

test("progressions.html: song source, song picker and editor are separate pieces", () => {
  const html = read("progressions.html");
  const ids = new Set([...html.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]));
  // The source chip + popover own the Public/Drive/Local choice and connection actions...
  const pop = html.slice(html.indexOf('id="sourcePopover"'), html.indexOf('id="songWarning"'));
  const editor = html.slice(html.indexOf('id="addSongRow"'), html.indexOf('id="songWarning"'));
  for (const id of ["sourceChipBtn", "usePublicSongsBtn", "connectDriveBtn", "signInDriveBtn", "changeDriveFileBtn",
    "disconnectDriveBtn", "changeDriveFolderBtn", "connectLocalFileBtn", "reconnectLocalFileBtn", "sourceNotice"]) {
    assert.ok(ids.has(id), id);
  }
  // ...and none of them live in the editor panel any more.
  for (const id of ["connectDriveBtn", "changeDriveFileBtn", "disconnectDriveBtn", "changeDriveFolderBtn", "connectLocalFileBtn"]) {
    assert.ok(!editor.includes(`id="${id}"`), `${id} is not in the editor panel`);
  }
  assert.ok(pop.includes('id="sourcePopover"'));
  // Import MusicXML and Delete are tucked under the editor's More menu.
  const more = editor.slice(editor.indexOf('id="editorMore"'));
  assert.ok(more.includes('id="importMusicXmlBtn"') && more.includes('id="deleteSongBtn"'));
  // The retired toolbar buttons must not come back.
  assert.ok(!ids.has("connectDriveToolbarBtn"));
  // The song picker's icon is not the pencil that means Edit.
  const picker = html.slice(html.indexOf('id="songPickerBtn"'), html.indexOf('id="keyPickerBtn"'));
  assert.ok(!picker.includes("&#9998;"), "song picker does not use the pencil");
});

test("scale and chord roots use the shared circle picker; progressions reuses the same helpers", () => {
  const scales = read("theory.html"), prog = read("progressions.html"), views = read("views.js");
  assert.match(scales, /mountRootPicker\(rootSel/);
  assert.match(scales, /mountRootPicker\(document\.getElementById\("chordRoot"\)/);
  for (const fn of ["mountPopup", "closePickerPopup", "buildKeyCircleSvg", "openKeyCirclePopup", "mountRootPicker"]) {
    assert.ok(views.includes(`function ${fn}(`), `views.js defines ${fn}`);
    assert.ok(!prog.includes(`function ${fn}(`), `progressions.html no longer redefines ${fn}`);
  }
  assert.ok(prog.includes("openKeyCirclePopup({"));
});

test("wheel pickers share one wheel icon; the pencil stays for Edit", () => {
  const prog = read("progressions.html"), views = read("views.js");
  const key = prog.slice(prog.indexOf('id="keyPickerBtn"'), prog.indexOf('id="transposeKey"'));
  assert.ok(!key.includes("&#9998;"), "key picker does not use the pencil");
  assert.ok(key.includes("keyPickerWheel"), "key picker shows the wheel");
  assert.ok(views.includes("function wheelSvg(") && !/icon\.innerHTML = "&#9998;"/.test(views), "root pickers use the wheel glyph");
  assert.ok(prog.includes('id="editSongBtn"') && prog.slice(prog.indexOf('id="editSongBtn"')).includes("&#9998; Edit"));
});

test("theory.html has the chord set tray and loads the scripts it needs", () => {
  const html = read("theory.html");
  for (const id of ["chordSetTray", "chordSetSelect", "chordSetChips", "chordSetAdd", "chordSetPrev", "chordSetNext", "chordSetPlay", "chordSetCopy", "chordSetEdit"]) {
    assert.ok(html.includes(`id="${id}"`), id);
  }
  const order = ["theory.js", "views.js", "songs.js", "chordsets.js"].map(f => html.indexOf(`<script src="${f}">`));
  assert.ok(order.every((i, n) => i > 0 && (n === 0 || i > order[n - 1])), "script order " + order);
});

test("progressions.html has the voicing dropdown and Smooth switch next to the instrument picker (ADR 0029)", () => {
  const html = read("progressions.html");
  for (const id of ["voicing", "smoothVoicing", "voicingControls"]) assert.ok(html.includes(`id="${id}"`), id);
  const ids = new Set([...html.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]));
  for (const m of html.matchAll(/getElementById\(\s*"(voicing\w*|smoothVoicing)"/g)) assert.ok(ids.has(m[1]), m[1]);
});

test("the Scales page is now Theory: nav on every page, old scales.html redirects", () => {
  for (const f of ["theory.html", "progressions.html", "setlist.html"]) {
    assert.ok(read(f).includes('<a href="theory.html"'), `${f} nav links to theory.html`);
    assert.ok(!read(f).includes('href="scales.html"'), `${f} still links to scales.html`);
  }
  assert.match(read("theory.html"), /<title>Theory<\/title>/);
  assert.match(read("theory.html"), /<h1>Theory<\/h1>/);
  const stub = read("scales.html");
  assert.match(stub, /location\.replace\("theory\.html" \+ location\.search \+ location\.hash\)/);
  assert.match(stub, /http-equiv="refresh"/);
});

// Progressions' song editor is a fixed dialog (z-index 95) over a backdrop (90). The sticky
// toolbar holds #sourcePopover, so it must not be raised above the dialog while the editor is
// open (that painted the whole toolbar over the dialog); it goes static so the popover's own
// z-index (300) applies against the page instead of inside the toolbar.
test("Progressions: the toolbar is never stacked above the open song editor", () => {
  const css = read("style.css");
  const dialogZ = Number(/body\.editor-open #addSongRow \{[^}]*z-index:\s*(\d+)/.exec(css)[1]);
  for (const m of css.matchAll(/body\.editor-open \.prog-toolbar \{([^}]*)\}/g)) {
    const z = /z-index:\s*(\d+)/.exec(m[1]);
    assert.ok(!z || Number(z[1]) < dialogZ, `toolbar z-index ${z && z[1]} would sit above the dialog (${dialogZ})`);
    assert.match(m[1], /position:\s*static/, "the toolbar must leave its sticky stacking context while the editor is open");
  }
  assert.match(css, /body\.editor-open \.prog-toolbar \{/);
});

test("all three pages share one app-header: brand, h1, theme toggle, nav pills; no absolute header buttons", () => {
  const css = read("style.css");
  for (const f of ["theory.html", "progressions.html", "setlist.html"]) {
    const html = read(f);
    const hdr = html.slice(html.indexOf('<div class="app-header"'), html.indexOf('<nav class="page-switch">'));
    for (const piece of ['class="brand"', "<h1>", 'id="themeToggle"', 'class="ah-actions"']) assert.ok(hdr.includes(piece), `${f} header has ${piece}`);
    assert.equal(html.split('id="themeToggle"').length - 1, 1, `${f} has exactly one theme toggle`);
  }
  assert.match(css, /--ctl-h: 44px/);
  assert.doesNotMatch(css, /\.(theme-toggle|back-btn|share-icon|brand) \{[^}]*position: absolute/);
});
