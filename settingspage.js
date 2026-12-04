// The Settings page (ADR 0037): edits the shared `Settings:` block and the per-device blocks of
// the songs file. Edits are held in memory and written by one Save through songstore.js.
// Needs settings.js, songs.js, drive.js, localfile.js, songsource.js, songstore.js first.

const $ = (id) => document.getElementById(id);
const clone = (o) => JSON.parse(JSON.stringify(o));

let original = { shared: {}, devices: [] }; // as read from the file
let work = { shared: {}, devices: [] };     // what the page holds now
let shownKey = "shared";                     // "shared" or a device's lower-cased name
let fileRead = false, fileHasSettings = false, fileWarnings = [];

const deviceName = () => getDeviceName();
const findDevice = (m, name) => m.devices.find(d => d.name.toLowerCase() === (name || "").toLowerCase());
const viewDevice = () => shownKey === "shared" ? null : findDevice(work, shownKey);
const viewValues = () => shownKey === "shared" ? work.shared : (viewDevice() || { values: {} }).values;
const viewLabel = () => shownKey === "shared" ? "Shared" : (viewDevice() ? viewDevice().name : "");

function modelFromTexts(texts) {
  const s = readSettingsBlocks(texts);
  return {
    shared: clone(s.shared || {}),
    devices: Object.values(s.devices).map(d => ({ name: d.name, from: d.name, values: clone(d.values) })),
    _warnings: s.warnings,
  };
}

// ---------- Loading ----------
async function load() {
  paintSourceChip();
  let texts = [];
  try {
    texts = await fetchSongTexts();
    fileRead = true;
  } catch (e) {
    console.error("Failed to read the songs file:", e);
    fileRead = false;
  }
  paintSourceChip();
  const m = modelFromTexts(texts);
  fileWarnings = m._warnings; delete m._warnings;
  fileHasSettings = texts.some(t => isSettingsBlock(t));
  original = m;
  work = clone(m);
  const me = deviceName();
  if (shownKey === "shared" && me && findDevice(work, me)) shownKey = me.toLowerCase();
  if (shownKey !== "shared" && !findDevice(work, shownKey)) shownKey = "shared";
  paintAll();
}

// ---------- Painting ----------
function paintAll() {
  paintPicker();
  paintNotices();
  paintRows();
  paintOutline();
  paintSaveBar();
  paintFooter();
}

function paintPicker() {
  const sel = $("stView"), me = deviceName();
  sel.textContent = "";
  sel.appendChild(new Option("Shared (every device)", "shared"));
  const names = work.devices.map(d => d.name);
  if (me && !findDevice(work, me)) names.push(me);
  names.sort((a, b) => a.localeCompare(b));
  for (const n of names) sel.appendChild(new Option(n + (me && n.toLowerCase() === me.toLowerCase() ? " (this device)" : ""), n.toLowerCase()));
  sel.appendChild(new Option("+ New device…", "__new"));
  // This device may have no block yet: editing it creates one.
  if (shownKey !== "shared" && !findDevice(work, shownKey) && me && shownKey === me.toLowerCase()) work.devices.push({ name: me, from: null, values: {} });
  sel.value = shownKey;
  const isDevice = shownKey !== "shared";
  $("stRename").classList.toggle("hidden", !isDevice);
  $("stDelete").classList.toggle("hidden", !isDevice);
}

function paintNotices() {
  const me = deviceName();
  $("stName").classList.toggle("hidden", !!me);
  const list = $("stNameList");
  list.textContent = "";
  work.devices.forEach(d => list.appendChild(new Option(d.name)));

  const mig = $("stMigrate");
  const askMigrate = fileRead && !fileHasSettings && canWriteNow().ok;
  mig.classList.toggle("hidden", !askMigrate);
  if (askMigrate) {
    $("stMigrateText").textContent = `No settings are saved in ${sourceFileName()} yet. Until you save, each device keeps using its own browser's preferences.`;
    $("stMigDevice").disabled = !me;
    $("stMigDevice").title = me ? "" : "Name this device first";
  }
  const w = $("stWarn");
  w.classList.toggle("hidden", fileWarnings.length === 0);
  w.textContent = fileWarnings.join(" ");
}

function optionsFor(def) {
  if (def.name === "Sound") return [["auto", "Auto (follows instrument)"], ...TIMBRE_ORDER.map(n => [n, TIMBRES[n].label])];
  if (def.name === "Voicing") return VOICINGS.map(v => [v.key, v.label]);
  if (def.type === "theme") return [["light", "Light"], ["dark", "Dark"]];
  if (def.type === "view") return [["rehearsal", "Rehearsal"], ["live", "Live"]];
  return null;
}

function effective(def) {
  const own = viewValues()[def.name];
  if (own !== undefined) return { value: own, source: shownKey === "shared" ? "shared" : viewLabel() };
  if (shownKey !== "shared" && work.shared[def.name] !== undefined) return { value: work.shared[def.name], source: "shared" };
  return { value: def.builtin, source: "built-in" };
}

function segmented(options, value, onPick, label) {
  const el = document.createElement("span");
  el.className = "st-seg"; el.setAttribute("role", "group"); el.setAttribute("aria-label", label);
  for (const [v, text] of options) {
    const b = document.createElement("button");
    b.type = "button"; b.textContent = text; b.dataset.v = String(v);
    b.setAttribute("aria-pressed", String(v === value));
    b.addEventListener("click", () => onPick(v));
    el.appendChild(b);
  }
  return el;
}

function controlFor(def, value) {
  const opts = optionsFor(def);
  let el;
  if (def.type === "onoff") {
    el = segmented([[true, "On"], [false, "Off"]], !!value, (v) => edit(def, v), def.label);
    return el;
  } else if (def.type === "theme" || def.type === "view") {
    el = segmented(opts, value, (v) => edit(def, v), def.label);
    return el;
  } else if (opts) {
    el = document.createElement("select");
    const known = opts.some(o => o[0] === value);
    if (!known) el.appendChild(new Option(String(value), String(value)));
    opts.forEach(o => el.appendChild(new Option(o[1], o[0])));
    el.value = String(value);
    el.addEventListener("change", () => edit(def, el.value));
  } else {
    el = document.createElement("input");
    el.type = def.type === "int" ? "number" : "text";
    if (def.type === "int") { el.min = def.min; el.max = def.max; el.inputMode = "numeric"; }
    el.value = String(value);
    el.addEventListener("change", () => {
      const r = parseSettingValue(def, el.value);
      if (r.error) { el.setCustomValidity(r.error); el.reportValidity(); el.value = String(effective(def).value); el.setCustomValidity(""); return; }
      edit(def, r.value);
    });
  }
  el.setAttribute("aria-label", def.label);
  return el;
}

// Which groups are folded away, kept for this page visit only (ADR 0037 lists the browser's keys exhaustively).
const collapsed = new Set();
const GROUPS = ["Playback", "Song display", "Look and feel", "Editor"];
const groupId = (g) => "st-sec-" + g.toLowerCase().replace(/[^a-z]+/g, "-");

function openGroup(g, open) {
  if (open) collapsed.delete(g); else collapsed.add(g);
  const sec = $(groupId(g));
  sec.classList.toggle("collapsed", !open);
  sec.querySelector(".st-head").setAttribute("aria-expanded", String(open));
}

// The outline rail beside the scrollbar: one pill per group; a click opens the group and scrolls to it.
function paintOutline() {
  const nav = $("stOutline");
  nav.textContent = "";
  for (const g of GROUPS) {
    const b = document.createElement("button");
    b.type = "button"; b.dataset.group = g; b.title = g; b.setAttribute("aria-label", g);
    b.innerHTML = '<span class="st-ol-full"></span><span class="st-ol-short" aria-hidden="true"></span>';
    b.firstChild.textContent = g; b.lastChild.textContent = g[0]; // full name on wide screens, the initial on narrow ones
    b.addEventListener("click", () => { openGroup(g, true); $(groupId(g)).scrollIntoView({ behavior: "smooth", block: "start" }); });
    nav.appendChild(b);
  }
  markCurrentGroup();
}
// The pill of the group at the top of the page is highlighted.
function markCurrentGroup() {
  let cur = GROUPS[0];
  for (const g of GROUPS) { const el = $(groupId(g)); if (el && el.getBoundingClientRect().top <= 90) cur = g; }
  if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2) cur = GROUPS[GROUPS.length - 1]; // at the bottom, the last group
  $("stOutline").querySelectorAll("button").forEach(b => b.classList.toggle("current", b.dataset.group === cur));
}
window.addEventListener("scroll", markCurrentGroup, { passive: true });

function paintRows() {
  const host = $("stRows");
  host.textContent = "";
  const cantEdit = shownKey !== "shared" && !viewDevice();
  for (const group of GROUPS) {
    const sec = document.createElement("section");
    sec.className = "st-group" + (collapsed.has(group) ? " collapsed" : "");
    sec.id = groupId(group);
    const list = document.createElement("div"); list.className = "st-list"; list.id = sec.id + "-list";
    const h = document.createElement("h2");
    const head = document.createElement("button");
    head.type = "button"; head.className = "st-head";
    head.setAttribute("aria-expanded", String(!collapsed.has(group))); head.setAttribute("aria-controls", sec.id + "-list");
    head.innerHTML = '<span class="st-caret" aria-hidden="true">\u25BE</span>';
    head.append(group);
    head.addEventListener("click", () => openGroup(group, collapsed.has(group)));
    h.appendChild(head); sec.appendChild(h);
    for (const def of SETTING_DEFS.filter(d => d.group === group)) {
      const eff = effective(def);
      const row = document.createElement("div");
      row.className = "st-row"; row.dataset.setting = def.name;
      const label = document.createElement("span"); label.className = "st-label"; label.textContent = def.label;
      const ctl = document.createElement("span"); ctl.className = "st-ctl";
      const control = controlFor(def, eff.value);
      if (control.tagName === "SPAN") control.querySelectorAll("button").forEach(b => { b.disabled = cantEdit; }); else control.disabled = cantEdit;
      const reset = document.createElement("button");
      reset.type = "button"; reset.className = "st-reset"; reset.title = "Remove this line so the next layer applies"; reset.textContent = "Reset";
      reset.disabled = viewValues()[def.name] === undefined;
      reset.addEventListener("click", () => { delete viewValues()[def.name]; paintAll(); });
      ctl.append(control, reset);
      const sub = document.createElement("span"); sub.className = "st-sub";
      const tag = document.createElement("span");
      tag.className = "st-tag" + (eff.source !== "built-in" && eff.source !== "shared" ? " mine" : "");
      tag.textContent = eff.source === "built-in" ? "default" : eff.source;
      if (eff.source === "built-in") tag.title = "Nothing saved; the app's own default applies.";
      sub.appendChild(tag);
      // A device value that differs from the shared one shows the shared one beside it.
      if (shownKey !== "shared" && viewValues()[def.name] !== undefined && work.shared[def.name] !== undefined
        && work.shared[def.name] !== viewValues()[def.name]) {
        const sh = document.createElement("span"); sh.textContent = `shared: ${formatSettingValue(def, work.shared[def.name])}`; sub.appendChild(sh);
      }
      row.append(label, ctl, sub);
      list.appendChild(row);
    }
    sec.appendChild(list);
    host.appendChild(sec);
  }
}

// Whether a Save could be written right now, with the reason in words when not.
function canWriteNow() {
  if (viewingPublic) return { ok: false, why: "Viewing the public songs, which cannot be changed." };
  const src = activeSource();
  if (src === "drive" && !driveAccessToken) return { ok: false, why: "Sign in to save to My Drive.", reconnect: true };
  if (src === "local" && !localFilePermissionGranted) return { ok: false, why: "Allow access to the local file to save.", reconnect: true };
  if (src === "public" && !localApiAvailable) return { ok: false, why: "Connect a songs file to keep settings." };
  return { ok: true };
}

function paintSaveBar() {
  const { count } = settingsModelChanges(original, work);
  const can = canWriteNow();
  $("stSave").disabled = !can.ok || count === 0 || !fileRead;
  $("stSave").textContent = can.ok || !can.reconnect ? `Save to ${sourceFileName()}` : "Save";
  $("stCount").textContent = count ? `${count} change${count === 1 ? "" : "s"}` : "";
  const why = $("stWhy");
  why.textContent = can.ok ? "" : can.why;
  if (!can.ok && can.reconnect) {
    const b = document.createElement("button");
    b.type = "button"; b.className = "btn-secondary"; b.textContent = "Sign in";
    b.addEventListener("click", async () => {
      try { if (activeSource() === "drive") await ensureDriveConnected(); else await ensureLocalFileConnected(); await load(); }
      catch (e) { why.textContent = e.message; }
    });
    why.append(" ", b);
  }
  $("stResetAll").disabled = Object.keys(viewValues()).length === 0;
}

function paintFooter() {
  const me = deviceName();
  $("stFootDevice").textContent = me ? `Named "${me}".` : "Not named yet.";
  $("stFootFile").textContent = `${sourceFileName()} (${{ drive: "Google Drive", local: "local file", public: "songs-data.txt" }[activeSource()]})`;
}

// ---------- Edits ----------
function edit(def, value) {
  let vals = viewValues();
  if (shownKey !== "shared" && !viewDevice()) return;
  vals = viewValues();
  vals[def.name] = value;
  paintAll();
}

$("stView").addEventListener("change", () => {
  const v = $("stView").value;
  if (v === "__new") {
    const name = (prompt("Name for the new device (1–30 characters, no colon):") || "").trim();
    if (!validDeviceName(name)) { if (name) alert("That is not a usable device name."); $("stView").value = shownKey; return; }
    if (!findDevice(work, name)) work.devices.push({ name, from: null, values: {} });
    shownKey = name.toLowerCase();
  } else shownKey = v;
  paintAll();
});

$("stNameSet").addEventListener("click", () => {
  const name = $("stNameInput").value.trim();
  if (!validDeviceName(name)) { alert("A device name is 1–30 characters, with no colon."); return; }
  setDeviceName(name);
  if (shownKey === "shared") shownKey = name.toLowerCase();
  paintAll();
});

$("stRename").addEventListener("click", () => {
  const d = viewDevice();
  if (!d) return;
  const name = (prompt("New name for this device:", d.name) || "").trim();
  if (!name || name === d.name) return;
  if (!validDeviceName(name)) { alert("That is not a usable device name."); return; }
  if (findDevice(work, name) && name.toLowerCase() !== d.name.toLowerCase()) { alert("A device with that name already exists."); return; }
  const wasMine = deviceName() && deviceName().toLowerCase() === d.name.toLowerCase();
  d.name = name;
  if (wasMine) setDeviceName(name);
  shownKey = name.toLowerCase();
  paintAll();
});

$("stDelete").addEventListener("click", () => {
  const d = viewDevice();
  if (!d || !confirm(`Delete the settings block for "${d.name}"? Other devices are not changed.`)) return;
  work.devices = work.devices.filter(x => x !== d);
  shownKey = "shared";
  paintAll();
});

$("stResetAll").addEventListener("click", () => {
  const n = Object.keys(viewValues()).length;
  if (!n || !confirm(`Remove all ${n} saved setting${n === 1 ? "" : "s"} from ${shownKey === "shared" ? "the shared block" : `"${viewLabel()}"`}? Nothing changes in the file until you Save.`)) return;
  if (shownKey === "shared") work.shared = {}; else viewDevice().values = {};
  paintAll();
});

// ---------- Saving ----------
async function saveChanges(changes, okText) {
  const why = $("stWhy");
  $("stSave").disabled = true;
  why.textContent = "Saving…";
  try {
    await storeSaveSettings(changes);
    // Saved values are what the next start uses: the session memory and old preference keys go.
    if (changes.some(c => c.device === null || (deviceName() && c.device.toLowerCase() === deviceName().toLowerCase()))) clearSessionSettings();
    await load();
    $("stWhy").textContent = okText || "Saved.";
  } catch (e) {
    console.error("Settings save failed:", e);
    why.textContent = /read-only|changed while saving/.test(e.message) ? e.message : `Couldn't save: ${e.message}`;
    paintSaveBar();
  }
}

$("stSave").addEventListener("click", () => saveChanges(settingsModelChanges(original, work).changes));

// A block with no lines would be removed and the page would keep asking; a comment line keeps it.
function withComment(change) {
  return Object.keys(change.values).length ? change : { ...change, text: (change.device ? `Settings: ${change.device}` : "Settings:") + "\n# nothing set here yet" };
}

// First-time choices; nothing is written until one is clicked (ADR 0037 section 6).
$("stMigDevice").addEventListener("click", () => {
  const me = deviceName();
  if (!me) return;
  saveChanges([withComment({ device: me, values: legacyDeviceValues() })]);
});
$("stMigShared").addEventListener("click", () => saveChanges([withComment({ device: null, values: legacyDeviceValues() })]));
$("stMigDefaults").addEventListener("click", () => saveChanges([{ device: null, values: {}, text: "Settings:\n# no defaults saved yet; the built-in ones apply" }]));

restoreLocalSource().then(load);
