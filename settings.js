// Settings that live in the songs file (ADR 0037): a shared `Settings:` block and one
// `Settings: <device name>` block per device. The first half is pure (parse, serialize,
// upsert into a list of blocks, precedence); the second half reads and writes the browser
// side (device name, cache, session memory). No DOM, so tests load it in a vm.

// ---------- What can be set ----------
// type: how a value reads. legacy: the localStorage key a device kept this in before 0037,
// with how to read / write its raw string. group/label are for settings.html.
const _onOff = { read: (r) => r === "1" ? true : r === "0" ? false : undefined, write: (v) => v ? "1" : "0" };
const _num = { read: (r) => { const n = Number(r); return r !== null && r !== "" && Number.isFinite(n) ? n : undefined; }, write: (v) => String(v) };
const _str = { read: (r) => r || undefined, write: (v) => String(v) };
const SETTING_DEFS = [
  { name: "BPM", type: "int", min: 20, max: 300, builtin: 100, group: "Playback", label: "Tempo (BPM)" },
  { name: "Metronome", type: "onoff", builtin: true, group: "Playback", label: "Metronome" },
  { name: "Sound", type: "word", builtin: "auto", group: "Playback", label: "Sound", legacy: ["lyre-sound", _str] },
  { name: "Voicing", type: "word", builtin: "root", group: "Playback", label: "Voicing", legacy: ["lyre-voicing", _str] },
  { name: "SmoothVoicing", type: "onoff", builtin: false, group: "Playback", label: "Smooth voicing", legacy: ["lyre-voicing-smooth", _onOff] },
  { name: "BeatWidth", type: "int", min: 20, max: 160, builtin: 56, group: "Song display", label: "px per beat" },
  { name: "LyricSize", type: "int", min: 10, max: 40, builtin: 17, group: "Song display", label: "px per lyric", legacy: ["lyre-lyric-size", _num] },
  { name: "Wrap", type: "wrap", builtin: "off", group: "Song display", label: "Bars per row" },
  { name: "DefaultView", type: "view", builtin: "rehearsal", group: "Song display", label: "Opens in" },
  { name: "ExpandStructure", type: "onoff", builtin: false, group: "Song display", label: "Expand structure", legacy: ["lyre-expand-structure", _onOff] },
  { name: "NotationZoom", type: "int", min: 40, max: 160, builtin: 80, group: "Song display", label: "Notation zoom (%)", legacy: ["lyre-notation-zoom", _num] },
  { name: "Theme", type: "theme", builtin: "dark", group: "Look and feel", label: "Theme", legacy: ["lyre-theme", _str] },
  { name: "SetlistLevel", type: "int", min: 1, max: 5, builtin: 3, group: "Look and feel", label: "Setlist detail level",
    legacy: ["lyre-setlist-view", { read: (r) => { try { const l = JSON.parse(r).level; return l >= 1 && l <= 5 ? l : undefined; } catch (e) { return undefined; } }, write: (v) => JSON.stringify({ level: v }) }] },
  { name: "EditorPlain", type: "onoff", builtin: false, group: "Editor", label: "Plain editor", legacy: ["lyre-editor-plain", _onOff] },
  { name: "EditorSoftWrap", type: "onoff", builtin: true, group: "Editor", label: "Soft-wrap", legacy: ["lyre-editor-softwrap", _onOff] },
];
const SETTING_BY_LOWER = Object.fromEntries(SETTING_DEFS.map(d => [d.name.toLowerCase(), d]));

// Reads the text of one value; returns { value } or { error } (the reason, for a warning).
function parseSettingValue(def, text) {
  const t = text.trim();
  switch (def.type) {
    case "int": {
      if (!/^\d+$/.test(t)) return { error: `expected a whole number from ${def.min} to ${def.max}` };
      const n = Number(t);
      return n >= def.min && n <= def.max ? { value: n } : { error: `expected a whole number from ${def.min} to ${def.max}` };
    }
    case "onoff": return /^on$/i.test(t) ? { value: true } : /^off$/i.test(t) ? { value: false } : { error: "expected on or off" };
    case "wrap":
      if (/^off$/i.test(t)) return { value: "off" };
      return /^\d+$/.test(t) && Number(t) >= 1 ? { value: Number(t) } : { error: "expected a whole number from 1, or off" };
    case "view": return /^(rehearsal|live)$/i.test(t) ? { value: t.toLowerCase() } : { error: "expected Rehearsal or Live" };
    case "theme": return /^(light|dark)$/i.test(t) ? { value: t.toLowerCase() } : { error: "expected light or dark" };
    case "word": return t !== "" ? { value: t } : { error: "expected a name" };
  }
  return { error: "unknown type" };
}

function formatSettingValue(def, value) {
  switch (def.type) {
    case "onoff": return value ? "on" : "off";
    case "view": return value === "live" ? "Live" : "Rehearsal";
    default: return String(value);
  }
}

// ---------- The blocks ----------
const MAX_DEVICE_NAME = 30;
function validDeviceName(name) {
  const n = (name || "").trim();
  return n.length >= 1 && n.length <= MAX_DEVICE_NAME && !/[:\r\n]/.test(n);
}

function isSettingsBlock(text) {
  const first = text.split("\n").find(l => l.trim() !== "");
  return !!first && /^Settings:/i.test(first.trim());
}

// The device a settings block is for: null for the shared block, else the name as written.
function settingsBlockDevice(text) {
  const first = text.split("\n").find(l => l.trim() !== "") || "";
  const m = /^Settings:\s*(.*)$/i.exec(first.trim());
  return m && m[1].trim() !== "" ? m[1].trim() : null;
}

// Parses one block into { settings: true, device, values: { Name: value }, warnings }.
// A mistake costs one line, never the block (a warning, never an error).
function parseSettingsText(text) {
  const device = settingsBlockDevice(text);
  const label = device === null ? "Settings" : `Settings: ${device}`;
  const values = {}, warnings = [];
  const lines = text.trim().split("\n");
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i].trim();
    if (line === "" || line.startsWith("#")) continue;
    const m = /^([A-Za-z]+):\s*(.*)$/.exec(line);
    const def = m && SETTING_BY_LOWER[m[1].toLowerCase()];
    if (!def) { warnings.push(`${label}: "${line}" is not a setting, so it is ignored.`); continue; }
    const r = parseSettingValue(def, m[2]);
    if (r.error) warnings.push(`${label}: ${def.name} couldn't read "${m[2].trim()}" (${r.error}), so the line is ignored.`);
    else values[def.name] = r.value;
  }
  return { settings: true, device, values, warnings };
}

// The block as text; "" when there is nothing to write (an empty block is removed).
function serializeSettings(device, values) {
  const lines = SETTING_DEFS.filter(d => values[d.name] !== undefined).map(d => `${d.name}: ${formatSettingValue(d, values[d.name])}`);
  if (!lines.length) return "";
  return [device ? `Settings: ${device}` : "Settings:", "# written by the Settings page", ...lines].join("\n");
}

// The settings in a file's blocks: { shared: values|null, devices: { lower: { name, values } }, warnings }.
// A repeated block warns and the first one wins.
function readSettingsBlocks(texts) {
  const out = { shared: null, devices: {}, warnings: [] };
  for (const text of texts) {
    if (!isSettingsBlock(text)) continue;
    const p = parseSettingsText(text);
    const bad = !(p.device === null || validDeviceName(p.device));
    if (bad) { out.warnings.push(`Settings: "${p.device}" is not a usable device name, so the block is ignored.`); continue; }
    out.warnings.push(...p.warnings);
    if (p.device === null) {
      if (out.shared) out.warnings.push("The file has more than one Settings: block; the first is used.");
      else out.shared = p.values;
    } else {
      const k = p.device.toLowerCase();
      if (out.devices[k]) out.warnings.push(`The file has more than one "Settings: ${p.device}" block; the first is used.`);
      else out.devices[k] = { name: p.device, values: p.values };
    }
  }
  return out;
}

// Applies changes to a list of blocks. A change is { device (null = shared), from (the name the
// block had before a rename; default = device), values }. Empty values remove the block. The
// shared block is added first when absent, device blocks right after the last settings block.
function applySettingsChanges(blocks, changes) {
  const out = blocks.slice();
  const same = (b, name) => isSettingsBlock(b) && ((settingsBlockDevice(b) || "").toLowerCase() === (name || "").toLowerCase())
    && (settingsBlockDevice(b) === null) === (name === null);
  for (const ch of changes) {
    const from = ch.from !== undefined ? ch.from : ch.device;
    const text = ch.text !== undefined ? ch.text : serializeSettings(ch.device, ch.values);
    const idx = out.findIndex(b => same(b, from));
    if (idx !== -1) {
      if (text) out[idx] = text; else out.splice(idx, 1);
    } else if (text) {
      if (ch.device === null) out.unshift(text);
      else {
        let last = -1;
        out.forEach((b, i) => { if (isSettingsBlock(b)) last = i; });
        if (last === -1) out.push(text); else out.splice(last + 1, 0, text);
      }
    }
  }
  return out;
}

// ---------- What a Save would write (ADR 0037 section 4) ----------
// A model is { shared: values, devices: [{ name, from, values }] }; `from` is the name the block
// has in the file (null for a device added on the page). Returns { changes, count }: the
// changes for applySettingsChanges, and how many lines (plus renames and removals) differ.
function settingsModelChanges(original, work) {
  const changes = [];
  let count = 0;
  const diff = (a, b) => SETTING_DEFS.filter(d => JSON.stringify(a[d.name]) !== JSON.stringify(b[d.name])).length;
  const sd = diff(original.shared, work.shared);
  if (sd) { changes.push({ device: null, values: work.shared }); count += sd; }
  const kept = new Set();
  for (const w of work.devices) {
    const o = w.from === null ? null : original.devices.find(x => x.name.toLowerCase() === w.from.toLowerCase());
    if (o) kept.add(o);
    const dd = diff(o ? o.values : {}, w.values);
    const renamed = !!o && o.name !== w.name;
    if (!o && !dd) continue; // a new device with nothing set writes nothing
    if (dd || renamed) { changes.push({ device: w.name, from: o ? o.name : w.name, values: w.values }); count += dd + (renamed ? 1 : 0); }
  }
  for (const o of original.devices) if (!kept.has(o)) { changes.push({ device: o.name, values: {} }); count += 1; }
  return { changes, count };
}

// ---------- Precedence (ADR 0037 section 3) ----------
// layers: { live, device, song, deviceBlock, shared } values or undefined; the first that
// exists wins, then the built-in default. Returns { value, source }. "device" (row 2) is this
// device's saved value for this song.
function resolveSetting(name, layers) {
  const def = SETTING_BY_LOWER[name.toLowerCase()];
  for (const [src, label] of [["live", "live"], ["deviceSong", "device-song"], ["song", "song"], ["deviceBlock", "device"], ["shared", "shared"]]) {
    if (layers[src] !== undefined && layers[src] !== null) return { value: layers[src], source: label };
  }
  return { value: def.builtin, source: "built-in" };
}

// ---------- The browser side ----------
const DEVICE_NAME_KEY = "lyre-device-name", SETTINGS_CACHE_KEY = "lyre-settings-cache", SESSION_PREFIX = "lyre-session:";
function _ls(op, k, v) { try { return op === "get" ? localStorage.getItem(k) : op === "set" ? localStorage.setItem(k, v) : localStorage.removeItem(k); } catch (e) { return null; } }
function _ss(op, k, v) { try { return op === "get" ? sessionStorage.getItem(k) : op === "set" ? sessionStorage.setItem(k, v) : sessionStorage.removeItem(k); } catch (e) { return null; } }

function getDeviceName() { const n = _ls("get", DEVICE_NAME_KEY); return validDeviceName(n) ? n.trim() : null; }
function setDeviceName(name) { if (name === null) _ls("remove", DEVICE_NAME_KEY); else if (validDeviceName(name)) _ls("set", DEVICE_NAME_KEY, name.trim()); }

// The cache holds the shared block and this device's block as text, so a page starts with them
// at once. null when nothing has ever been read from a file.
function readSettingsCache() {
  try {
    const c = JSON.parse(_ls("get", SETTINGS_CACHE_KEY));
    return c && typeof c === "object" ? c : null;
  } catch (e) { return null; }
}

// Called with every successful read of the file's blocks: refreshes the cache. Never writes the file.
function cacheSettingsFromBlocks(texts) {
  const s = readSettingsBlocks(texts);
  const name = getDeviceName();
  const dev = name && s.devices[name.toLowerCase()];
  _ls("set", SETTINGS_CACHE_KEY, JSON.stringify({
    shared: s.shared ? serializeSettings(null, s.shared) : null,
    device: dev ? serializeSettings(dev.name, dev.values) : null,
    deviceName: name,
    active: texts.some(t => isSettingsBlock(t)), // any settings block, even a comment-only one
  }));
  return s;
}

// The saved layers this device starts with: { shared, device } as value maps, or null when no
// settings were ever read from a file (then today's localStorage preferences apply, ADR 0037 s6).
function savedSettingLayers() {
  const c = readSettingsCache();
  if (!c || !c.active) return null;
  return {
    shared: c.shared ? parseSettingsText(c.shared).values : {},
    device: c.device && c.deviceName === getDeviceName() ? parseSettingsText(c.device).values : {},
  };
}

// The value to start with for a setting, or undefined (the caller uses its built-in default).
// With settings in the file: this session's memory, else the device block, else the shared block.
// Without: the browser's own saved preference, as before.
function prefGet(name) {
  const def = SETTING_BY_LOWER[name.toLowerCase()];
  const layers = savedSettingLayers();
  if (!layers) {
    if (!def || !def.legacy) return undefined;
    const raw = _ls("get", def.legacy[0]);
    return raw === null ? undefined : def.legacy[1].read(raw);
  }
  const mem = _ss("get", SESSION_PREFIX + def.name);
  if (mem !== null) { const r = parseSettingValue(def, mem); if (!r.error) return r.value; }
  const r = resolveSetting(def.name, { deviceBlock: layers.device[def.name], shared: layers.shared[def.name] });
  return r.source === "built-in" ? undefined : r.value;
}

// A live control changed: remembered for this session when the file has settings, else in
// the browser as before. Never writes the file.
function prefSet(name, value) {
  const def = SETTING_BY_LOWER[name.toLowerCase()];
  if (savedSettingLayers()) _ss("set", SESSION_PREFIX + def.name, formatSettingValue(def, value));
  else if (def.legacy) _ls("set", def.legacy[0], def.legacy[1].write(value));
}

// The page's Save ran: the saved values are what the next start uses, so the session memory
// and this device's old preference keys are cleared.
function clearSessionSettings() {
  for (const d of SETTING_DEFS) { _ss("remove", SESSION_PREFIX + d.name); if (d.legacy) _ls("remove", d.legacy[0]); }
}

// This device's current preference keys as values, for the first-time "Save this device's values".
function legacyDeviceValues() {
  const v = {};
  for (const d of SETTING_DEFS) {
    if (!d.legacy) continue;
    const raw = _ls("get", d.legacy[0]);
    const val = raw === null ? undefined : d.legacy[1].read(raw);
    if (val !== undefined && !parseSettingValue(d, formatSettingValue(d, val)).error) v[d.name] = val;
  }
  return v;
}
