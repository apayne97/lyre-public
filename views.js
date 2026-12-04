// Shared rendering for the circle / fretboard / piano / notation views.
// Every render function takes (rootName, tones, toneIdx) where `tones` is
// the {interval, letterStep}[] shape produced by buildChord() or
// buildScale(), and `toneIdx` is tones.map(t => (rootIdx + t.interval) % 12)
// — the pitch classes, used for membership checks and interval coloring.
// Used by theory.html and progressions.html so the pages stay visually
// consistent and a fix here applies everywhere at once.

// ---------- Shared chord-builder control wiring ----------
// Powers the compositional chord builder (quality -> size -> 7th type ->
// 9th/11th/13th alterations, plus an independent 5th override) — used both
// by the Chords page's own builder and the Theory page's "overlay a chord"
// builder, which are the exact same five dependent <select>s under
// different id prefixes ("" for Chords' plain ids like "quality", "chord"
// for Scales' prefixed ones like "chordQuality"). Handles: populating the
// root select, populating the 9th/11th/13th alteration options, keeping
// the 7th-type options in sync with quality, toggling the 9th/11th/13th
// rows' visibility by size, and firing `onChange` (the page's own
// render()) whenever any of these controls change — the caller still
// wires its own other controls (instrument, show/hide toggles, etc).
function wireChordBuilder(prefix, onChange, storageKey) {
  const id = (name) => prefix ? prefix + name : name.charAt(0).toLowerCase() + name.slice(1);
  const field = (name) => document.getElementById(id(name));

  // Lets the current chord selection survive navigating to another page
  // and back — theory.html and progressions.html are each their own document
  // (full page loads, not an SPA), so without this every field here would
  // silently reset to its default the moment you left and came back, the
  // same issue drive.js's token persistence fixes for the separate Drive
  // connection. One localStorage key per field (matching the existing
  // lyre-theme / lyre-lyric-size convention, not a single JSON blob) so a
  // stale/missing entry for one field can't break the others. Omitting
  // storageKey skips all of this (no caller currently does; theory.html's
  // chord-OVERLAY builder used to, but now persists under its own key).
  const storageId = (name) => storageKey && `${storageKey}-${name.toLowerCase()}`;
  function restoreField(name) {
    const key = storageId(name);
    if (!key) return;
    let saved;
    try { saved = localStorage.getItem(key); } catch (e) { return; }
    if (saved === null) return;
    const el = field(name);
    if ([...el.options].some(o => o.value === saved)) el.value = saved;
  }
  function saveField(name) {
    const key = storageId(name);
    if (!key) return;
    try { localStorage.setItem(key, field(name).value); } catch (e) {}
  }

  function setOptions(select, options) {
    select.innerHTML = "";
    for (const [value, text] of options) {
      const opt = document.createElement("option");
      opt.value = value; opt.textContent = text;
      select.appendChild(opt);
    }
  }

  function updateSeventhOptions() {
    const quality = field("Quality").value;
    const sel = field("Seventh");
    const prev = sel.value;
    setOptions(sel, SEVENTH_OPTIONS[quality].map(s => [s.key, s.qualityWord]));
    if (SEVENTH_OPTIONS[quality].some(s => s.key === prev)) sel.value = prev;
  }

  function updateVisibility() {
    const sizeVal = field("Size").value;
    const sizeIdx = SIZE_ORDER.indexOf(sizeVal);
    field("SeventhWrap").classList.toggle("hidden", sizeIdx < 1);
    field("Alt9Wrap").classList.toggle("hidden", sizeIdx < 2);
    field("Alt11Wrap").classList.toggle("hidden", sizeIdx < 3);
    field("Alt13Wrap").classList.toggle("hidden", sizeIdx < 4);
    // "Intervals" (no longer offered by any page — the overlay builder
    // never has it, hence the optional chaining: no matching wrap
    // there to hide) replaces quality/5th entirely with direct interval
    // picks, so those become meaningless too.
    field("QualityWrap")?.classList.toggle("hidden", sizeVal === "intervals");
    field("Alt5Wrap")?.classList.toggle("hidden", sizeVal === "intervals");
  }

  const rootSel = field("Root");
  for (const n of ROOT_OPTIONS) {
    const opt = document.createElement("option");
    opt.value = n; opt.textContent = n;
    rootSel.appendChild(opt);
  }
  rootSel.value = "C";
  restoreField("Root");

  for (const num of [9, 11, 13]) {
    setOptions(field(`Alt${num}`), [
      ["omit", "Omit"], ["b", `♭${num}`], ["nat", `${num}`], ["s", `♯${num}`],
    ]);
    field(`Alt${num}`).value = "nat";
    restoreField(`Alt${num}`);
  }
  // Quality and Size restore before the two calls that derive from them
  // (Seventh's options depend on Quality; the wraps' visibility depends
  // on Size), same dependency order those two already required.
  restoreField("Quality");
  restoreField("Size");
  updateSeventhOptions();
  restoreField("Seventh");
  updateVisibility();
  restoreField("Alt5");

  field("Quality").addEventListener("change", () => { updateSeventhOptions(); saveField("Quality"); onChange(); });
  field("Size").addEventListener("change", () => { updateVisibility(); saveField("Size"); onChange(); });
  ["Root", "Alt5", "Seventh", "Alt9", "Alt11", "Alt13"].forEach(name => {
    field(name).addEventListener("change", () => { saveField(name); onChange(); });
  });
}

// ---------- Shared popup + key-circle picker ----------
// The circular key picker first built for Progressions' transpose key,
// now shared: Progressions (12 single-spelling wedges, via
// openKeyCirclePopup) and the Theory page's root selectors (wedges for
// the black keys split into sharp/flat halves, via mountRootPicker).
// Only one popup is open at a time (openPopupEl / closePickerPopup).
let openPopupEl = null;
let openPopupCleanup = null;
function closePickerPopup() {
  if (!openPopupEl) return;
  openPopupCleanup();
  openPopupEl.remove();
  openPopupEl = null;
  openPopupCleanup = null;
}

// Positioning + outside-click/Escape dismissal for any popup — appends
// `popup` to <body>, anchors it under `anchorEl`, and registers it with
// the openPopupEl/closePickerPopup bookkeeping above.
function mountPopup(anchorEl, popup, { above = false } = {}) {
  // A modal <dialog> sits in the browser's top layer, above anything appended to <body>, so a
  // popup opened from inside one is mounted inside it (the dialog is its containing block).
  const host = anchorEl.closest("dialog[open]");
  (host || document.body).appendChild(popup);
  const rect = anchorEl.getBoundingClientRect();
  const hostRect = host ? host.getBoundingClientRect() : null;
  const originY = host ? host.scrollTop - hostRect.top - host.clientTop : window.scrollY;
  const originX = host ? host.scrollLeft - hostRect.left - host.clientLeft : window.scrollX;
  popup.style.top = `${originY + rect.bottom + 8}px`;
  popup.style.left = `${originX + rect.left}px`;
  // Opens above the anchor when asked, or when it would run off the bottom
  // of the window and there is more room above.
  const h = popup.offsetHeight;
  const roomBelow = window.innerHeight - rect.bottom, roomAbove = rect.top;
  if (above || (h + 16 > roomBelow && roomAbove > roomBelow)) {
    popup.style.top = `${originY + Math.max(8, rect.top - h - 8)}px`;
  }
  // Keep it on-screen if the anchor is near the right edge.
  const overflowRight = rect.left + popup.offsetWidth - window.innerWidth + 16;
  if (overflowRight > 0) popup.style.left = `${originX + rect.left - overflowRight}px`;

  function onDocMouseDown(e) {
    if (!popup.contains(e.target) && e.target !== anchorEl && !anchorEl.contains(e.target)) closePickerPopup();
  }
  function onKeyDown(e) { if (e.key === "Escape") closePickerPopup(); }
  document.addEventListener("mousedown", onDocMouseDown, true);
  document.addEventListener("keydown", onKeyDown);
  openPopupEl = popup;
  openPopupCleanup = () => {
    document.removeEventListener("mousedown", onDocMouseDown, true);
    document.removeEventListener("keydown", onKeyDown);
  };
}

// A small "current value + change button" popup picker, reused for both
// the song and instrument selectors (see songPickerBtn/instrumentPickerBtn
// below) — a floating panel anchored under whichever button opened it,
// with an optional search box (used for songs, skipped for the 3-item
// instrument list). Built with createElement/textContent throughout
// (never innerHTML with interpolated data) since song titles/artists are
// user-supplied text from the "Add your own" editor.
function openPickerPopup({ anchorEl, title, items, selectedValue, search, onSelect }) {
  closePickerPopup();

  const popup = document.createElement("div");
  popup.className = "picker-popup";

  const titleEl = document.createElement("div");
  titleEl.className = "picker-popup-title";
  titleEl.textContent = title;
  popup.appendChild(titleEl);

  let searchEl = null;
  if (search) {
    searchEl = document.createElement("input");
    searchEl.className = "picker-popup-search";
    searchEl.placeholder = "Search…";
    popup.appendChild(searchEl);
  }

  const listEl = document.createElement("div");
  listEl.className = "picker-popup-list";
  popup.appendChild(listEl);

  function renderList(filter) {
    const q = (filter || "").trim().toLowerCase();
    const filtered = q
      ? items.filter(it => it.label.toLowerCase().includes(q) || (it.sub || "").toLowerCase().includes(q))
      : items;
    listEl.textContent = "";
    if (filtered.length === 0) {
      const empty = document.createElement("div");
      empty.className = "picker-popup-empty";
      empty.textContent = "No matches.";
      listEl.appendChild(empty);
      return;
    }
    // Items can carry an optional `group` label — a new one (compared to
    // the previous item's) gets a non-clickable header row ahead of it, so
    // e.g. songs that failed to parse can show as their own section below
    // the normal list without a separate popup/list implementation. Absent
    // on every other caller's items, so this is a no-op for them.
    let lastGroup = undefined;
    filtered.forEach(it => {
      if (it.group !== lastGroup) {
        lastGroup = it.group;
        if (it.group) {
          const header = document.createElement("div");
          header.className = "picker-popup-group";
          header.textContent = it.group;
          listEl.appendChild(header);
        }
      }
      const row = document.createElement("div");
      row.className = "picker-popup-item" + (it.value === selectedValue ? " selected" : "") + (it.group ? " grouped" : "");
      row.addEventListener("click", () => { onSelect(it.value); closePickerPopup(); });

      // A grouped row (currently just "Failed to load" entries) can carry
      // a delete button alongside its title — put those two in their own
      // top line so the (often much longer) sub/error text still gets to
      // wrap on its own line below instead of squeezing the row sideways.
      const topLine = it.group ? document.createElement("div") : row;
      if (it.group) { topLine.className = "picker-popup-item-topline"; row.appendChild(topLine); }
      const main = document.createElement("span");
      main.textContent = it.icon ? `${it.icon} ${it.label}` : it.label;
      topLine.appendChild(main);
      // Optional per-item delete (currently just the "Failed to load"
      // group — a broken saved entry has no valid parsed song to select,
      // so it can't go through the normal songSel + "Delete selected song"
      // path at all otherwise) — stops propagation so it doesn't also
      // trigger onSelect, and re-renders this same list in place rather
      // than closing the popup, so deleting more than one in a row works.
      if (it.onDelete) {
        const del = document.createElement("button");
        del.type = "button";
        del.className = "picker-popup-item-delete";
        del.textContent = "✕";
        del.title = "Delete this saved entry";
        del.addEventListener("click", async (ev) => {
          ev.stopPropagation();
          // onDelete (deleteSongLoadError) is async — it confirm()s and
          // then persists the delete — so this row only comes out of the
          // popup's own list once that's actually resolved true. Splicing
          // it out immediately, before awaiting, would make the row vanish
          // even if the user hit Cancel or the request failed.
          del.disabled = true;
          const deleted = await it.onDelete();
          del.disabled = false;
          if (!deleted) return;
          const idx = items.indexOf(it);
          if (idx !== -1) items.splice(idx, 1);
          renderList(searchEl ? searchEl.value : "");
        });
        topLine.appendChild(del);
      }
      if (it.sub) {
        const sub = document.createElement("span");
        sub.className = "sub";
        sub.textContent = it.sub;
        row.appendChild(sub);
      }
      listEl.appendChild(row);
    });
  }
  renderList("");
  if (searchEl) searchEl.addEventListener("input", () => renderList(searchEl.value));

  mountPopup(anchorEl, popup);
  if (searchEl) searchEl.focus();
}

// The 12 canonical root spellings for the transpose-key circle — one per
// pitch class, no dual sharp/flat options since a 12-slice wheel has no
// room for "C#/Db" labels. Picks whichever spelling reads most naturally
// for each: sharps for C#/F#, flats for Eb/Ab/Bb.
const KEY_CIRCLE_NOTES = ["C", "C#", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"];

// Both spellings per pitch class (sharp first), for the dual-label circle.
const KEY_CIRCLE_SPELLINGS = [["C"], ["C#", "Db"], ["D"], ["D#", "Eb"], ["E"], ["F"], ["F#", "Gb"], ["G"], ["G#", "Ab"], ["A"], ["A#", "Bb"], ["B"]];

// A ring of 12 clickable pie-slice wedges (chromatic, clockwise from the
// top), each labeled with one note. By default each wedge is one
// KEY_CIRCLE_NOTES entry. With `dual`, the five black-key wedges are
// split radially into an outer sharp half and an inner flat half (so
// every ROOT_OPTIONS spelling is pickable); selectedKey then matches
// either spelling.
function buildKeyCircleSvg(selectedKey, onSelect, { dual = false, allowed = null } = {}) {
  const size = 220, cx = size / 2, cy = size / 2, rOuter = 100, rInner = 38;
  const svgNS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(svgNS, "svg");
  svg.setAttribute("viewBox", `0 0 ${size} ${size}`);
  svg.setAttribute("width", size);
  svg.setAttribute("height", size);

  // One wedge between radii r0 < r1 centered on slot i, labeled `note`.
  const addWedge = (i, r0, r1, note, small) => {
    const a0 = ((i * 30 - 90 - 15) * Math.PI) / 180;
    const a1 = ((i * 30 - 90 + 15) * Math.PI) / 180;
    const pt = (r, a) => [cx + r * Math.cos(a), cy + r * Math.sin(a)];
    const [x0o, y0o] = pt(r1, a0), [x1o, y1o] = pt(r1, a1);
    const [x0i, y0i] = pt(r0, a0), [x1i, y1i] = pt(r0, a1);
    const selected = note === selectedKey;

    const path = document.createElementNS(svgNS, "path");
    path.setAttribute("d", `M ${x0i} ${y0i} L ${x0o} ${y0o} A ${r1} ${r1} 0 0 1 ${x1o} ${y1o} L ${x1i} ${y1i} A ${r0} ${r0} 0 0 0 ${x0i} ${y0i} Z`);
    // `allowed` (a set of pitch classes) lights only valid targets and
    // freezes the rest, for pickers that offer a handful of options.
    const ok = !allowed || allowed.has(wheelPitchClass(note));
    path.setAttribute("class", "key-circle-slice" + (selected ? " selected" : "") + (allowed ? (ok ? " target" : " disabled") : ""));
    if (ok) path.addEventListener("click", () => onSelect(note));
    svg.appendChild(path);

    const [lx, ly] = pt((r0 + r1) / 2, (i * 30 - 90) * Math.PI / 180);
    const text = document.createElementNS(svgNS, "text");
    text.setAttribute("x", lx);
    text.setAttribute("y", ly);
    text.setAttribute("class", "key-circle-label" + (selected ? " selected" : "") + (small ? " small" : "") + (ok ? "" : " disabled"));
    text.textContent = note;
    svg.appendChild(text);
  };

  const rMid = (rInner + rOuter) / 2;
  for (let i = 0; i < 12; i++) {
    const names = dual ? KEY_CIRCLE_SPELLINGS[i] : [KEY_CIRCLE_NOTES[i]];
    if (names.length === 1) {
      addWedge(i, rInner, rOuter, names[0], false);
    } else {
      addWedge(i, rMid, rOuter, names[0], true);
      addWedge(i, rInner, rMid, names[1], true);
    }
  }
  return svg;
}

function openKeyCirclePopup({ anchorEl, selectedKey, onSelect, title = "Transpose to", dual = false, allowed = null, footer = null, above = false }) {
  closePickerPopup();
  const popup = document.createElement("div");
  popup.className = "picker-popup picker-popup-circle";
  const titleEl = document.createElement("div");
  titleEl.className = "picker-popup-title";
  titleEl.textContent = title;
  popup.appendChild(titleEl);
  popup.appendChild(buildKeyCircleSvg(selectedKey, (note) => { onSelect(note); closePickerPopup(); }, { dual, allowed }));
  if (footer) popup.appendChild(footer);
  mountPopup(anchorEl, popup, { above });
}

// Turns a root <select> (already populated with ROOT_OPTIONS) into the
// circle picker: the select stays in the DOM, hidden, as the single
// source of truth — everything that reads/sets `.value`, listens for
// "change", or persists/shares it keeps working unchanged. A button
// right after it shows the current root and opens the circle; the
// button's text is kept in sync even when code assigns `select.value`
// directly (which fires no event), by wrapping the element's own `value`
// setter.
function mountRootPicker(selectEl, { title = "Root", size = 44 } = {}) {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "picker-value root-picker-btn";
  btn.id = `${selectEl.id}Picker`;
  btn.setAttribute("aria-label", title);
  btn.setAttribute("aria-haspopup", "dialog");
  selectEl.after(btn);
  selectEl.classList.add("hidden");

  const refresh = () => {
    const name = selectEl.value;
    btn.innerHTML = wheelSvg(size, wheelPitchClass(name), name.replace("#", "\u266F").replace(/^([A-G])b$/, "$1\u266D"));
    btn.title = `${title}: ${name}`;
  };
  const proto = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value");
  Object.defineProperty(selectEl, "value", {
    configurable: true,
    get() { return proto.get.call(this); },
    set(v) { proto.set.call(this, v); refresh(); },
  });
  selectEl.addEventListener("change", refresh);
  btn.addEventListener("click", () => {
    openKeyCirclePopup({
      anchorEl: btn,
      title,
      dual: true,
      selectedKey: selectEl.value,
      onSelect: (note) => {
        selectEl.value = note;
        selectEl.dispatchEvent(new Event("change", { bubbles: true }));
      },
    });
  });
  refresh();
  return btn;
}

// ---------- Chord picker buttons ----------
// One small glyph for every picker that opens a circle (root pickers here,
// the transpose key on Progressions); the pencil is kept for Edit only.
// Shape of every wheel picker: a ring of 12 wedges (one per note, C at the
// top) with the current note's wedge pulled outward; `text` (the note name)
// sits in the middle. Takes the pitch class and an optional label.
function wheelSvg(px, pc, text = "") {
  const sector = (r0, r1, a0, a1) => {
    const p = (r, a) => { const t = (a - 90) * Math.PI / 180; return `${(r * Math.cos(t)).toFixed(2)} ${(r * Math.sin(t)).toFixed(2)}`; };
    return `M${p(r1, a0)}A${r1} ${r1} 0 0 1 ${p(r1, a1)}L${p(r0, a1)}A${r0} ${r0} 0 0 0 ${p(r0, a0)}Z`;
  };
  let paths = "";
  for (let i = 0; i < 12; i++) {
    // Wedge i is centred on i * 30 degrees, so C (i = 0) points straight up.
    const a0 = i * 30 - 12, a1 = i * 30 + 12;
    let tr = "";
    if (i === pc) { const m = (a0 + a1) / 2 * Math.PI / 180; tr = ` transform="translate(${(7 * Math.sin(m)).toFixed(2)} ${(-7 * Math.cos(m)).toFixed(2)})"`; }
    paths += `<path d="${sector(22, 38, a0, a1)}"${tr}/>`;
  }
  const size = text.length > 2 ? 15 : text.length > 1 ? 19 : 24;
  const label = text ? `<text x="0" y="${text.length > 2 ? 4.5 : 5.5}" text-anchor="middle" font-size="${size}" font-weight="800" style="font-family:inherit">${text}</text>` : "";
  return `<svg viewBox="-50 -50 100 100" width="${px}" height="${px}" style="width:${px}px;height:${px}px" fill="currentColor" aria-hidden="true">${paths}${label}</svg>`;
}
function wheelPitchClass(name) { const i = noteInfoFromName(name); return pitchClassOf(i.letter, i.acc); }

// Replaces the chord builder's dropdowns with buttons (quality 2x2, a
// size x sharp/flat grid, a 7th-type row). The original <select>s stay in
// the DOM as the single source of truth, exactly like mountRootPicker:
// a press sets them and dispatches "change", so wireChordBuilder's
// listeners, persistence and share links work unchanged. Returns refresh(),
// to call after code sets the selects directly.
function mountChordButtons(container, prefix) {
  const sel = (n) => document.getElementById(prefix + n);
  const state = () => ({
    quality: sel("Quality").value, size: sel("Size").value, alt5: sel("Alt5").value,
    seventhKey: sel("Seventh").value, alt9: sel("Alt9").value, alt11: sel("Alt11").value, alt13: sel("Alt13").value,
  });
  const make = (cls, text, onClick, title) => {
    const b = document.createElement("button");
    b.type = "button"; b.className = cls; b.textContent = text;
    if (title) b.title = title;
    b.addEventListener("click", onClick);
    return b;
  };
  const section = (label, body) => {
    const row = document.createElement("div");
    row.className = "cb-row";
    const l = document.createElement("span");
    l.className = "field-label"; l.textContent = label;
    row.append(l, body);
    container.appendChild(row);
    return row;
  };
  const setSel = (name, value) => {
    const el = sel(name);
    if (el.value === value) return;
    el.value = value;
    el.dispatchEvent(new Event("change"));
  };

  const qualityGrid = document.createElement("div");
  qualityGrid.className = "cb-quality";
  const qualityBtns = [["major", "major"], ["minor", "minor"], ["augmented", "aug"], ["diminished", "dim"]].map(([q, text]) => {
    const b = make("cb-btn", text, () => setSel("Quality", q));
    b.dataset.value = q;
    qualityGrid.appendChild(b);
    return b;
  });
  section("Quality", qualityGrid);

  const sizeGrid = document.createElement("div");
  sizeGrid.className = "cb-sizes";
  const sizeBtns = [];
  for (const col of PICKER_COLUMNS) {
    const colEl = document.createElement("div");
    colEl.className = "cb-col";
    for (const [row, text] of [["s", "\u266F"], ["mid", col === "5" ? "5th" : `${col}th`], ["b", "\u266D"]]) {
      const b = make("cb-btn" + (row === "mid" ? " cb-size" : " cb-alt"), text, () => {
        const next = chordPickerPress(state(), col, row);
        // Size first (it rebuilds the 7th-type options), then the rest.
        for (const [name, key] of [["Size", "size"], ["Seventh", "seventhKey"], ["Alt5", "alt5"], ["Alt9", "alt9"], ["Alt11", "alt11"], ["Alt13", "alt13"]]) {
          if (next[key]) setSel(name, next[key]);
        }
      });
      b.dataset.key = col + row;
      colEl.appendChild(b);
      sizeBtns.push(b);
    }
    sizeGrid.appendChild(colEl);
  }
  section("Size", sizeGrid);

  const seventhRow = document.createElement("div");
  seventhRow.className = "cb-seventh";
  const seventhWrap = section("7th type", seventhRow);

  function refresh() {
    const s = state();
    qualityBtns.forEach(b => b.classList.toggle("on", b.dataset.value === s.quality));
    const lit = chordPickerActive(s);
    sizeBtns.forEach(b => {
      const col = b.dataset.key.replace(/mid|s|b$/, ""), row = b.dataset.key.slice(col.length);
      b.classList.toggle("on", lit.has(b.dataset.key));
      b.disabled = !chordPickerEnabled(s, col, row);
    });
    seventhRow.innerHTML = "";
    for (const o of SEVENTH_OPTIONS[s.quality]) {
      const b = make("cb-btn" + (o.key === s.seventhKey ? " on" : ""), o.qualityWord, () => setSel("Seventh", o.key));
      seventhRow.appendChild(b);
    }
    // Dimmed, not removed, for triads: the panel must not change height as chords change.
    seventhWrap.classList.toggle("cb-unused", SIZE_ORDER.indexOf(s.size) < 1);
  }
  ["Quality", "Size", "Alt5", "Seventh", "Alt9", "Alt11", "Alt13"].forEach(n => sel(n).addEventListener("change", refresh));
  refresh();
  return refresh;
}

// ---------- Target wheel pickers ----------
// A wheel button (the same shape as the root pickers) that opens the circle
// with only the valid targets lit: `targets` is [{pc, label, onPick}]. Used
// for the three chord substitutions and for enharmonic scales. `symbol` is
// the glyph in the wheel's centre; `footer` is an optional element (the
// Resolves-to maj/min toggle) shown under the circle.
function makeTargetPicker({ symbol, title, caption, targets, currentName, size = 40, footer = null }) {
  const wrap = document.createElement("div");
  wrap.className = "tp" + (targets.length ? "" : " tp-empty");
  const cap = document.createElement("div");
  cap.className = "tp-title";
  cap.textContent = caption;
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "picker-value root-picker-btn";
  btn.disabled = !targets.length;
  btn.setAttribute("aria-label", `${title}: ${targets.length ? targets.map(t => t.label).join(", ") : "none"}`);
  btn.title = targets.length ? targets.map(t => t.label).join(" · ") : `${title}: none`;
  btn.innerHTML = wheelSvg(size, -1, symbol);
  btn.addEventListener("click", () => {
    const allowed = new Set(targets.map(t => t.pc));
    const list = document.createElement("div");
    list.className = "tp-list";
    list.textContent = targets.map(t => t.label).join(" · ");
    const foot = document.createElement("div");
    foot.append(list);
    if (footer) foot.append(footer());
    openKeyCirclePopup({
      anchorEl: btn, title, dual: true, selectedKey: currentName, allowed, footer: foot, above: true,
      onSelect: (note) => { const t = targets.find(x => x.pc === wheelPitchClass(note)); if (t) t.onPick(); },
    });
  });
  wrap.append(cap, btn);
  return wrap;
}

// Fills `container` with the three substitution pickers. `subs` is
// chordSubstitutions()'s result; jump({pc, quality, size, seventhKey})
// moves the chord builder. `getResQuality` / `setResQuality` hold the
// Resolves-to major/minor choice, toggled inside that picker's popup.
function renderSubPickers(container, rootName, subs, jump, getResQuality, setResQuality) {
  container.innerHTML = "";
  const spell = (pc) => NOTE_LABELS[pc].join("/");
  const tri = subs.tritone.map(c => ({ pc: c.pc, label: spell(c.pc) + c.symbol, onPick: () => jump(c) }));
  container.appendChild(makeTargetPicker({ symbol: "↔", title: "Tritone sub", caption: "Tritone sub", targets: tri, currentName: rootName }));
  const res = subs.resolution.map(pc => ({
    pc, label: spell(pc),
    onPick: () => jump({ pc, quality: getResQuality(), size: "triad" }),
  }));
  const resFooter = () => {
    const seg = document.createElement("div");
    seg.className = "sub-seg";
    for (const [q, text] of [["major", "maj"], ["minor", "min"]]) {
      const b = document.createElement("button");
      b.type = "button"; b.textContent = text;
      b.className = "cb-btn" + (q === getResQuality() ? " on" : "");
      b.addEventListener("click", (e) => {
        e.stopPropagation();
        setResQuality(q);
        seg.querySelectorAll("button").forEach(x => x.classList.toggle("on", x === b));
      });
      seg.appendChild(b);
    }
    return seg;
  };
  container.appendChild(makeTargetPicker({ symbol: "→", title: "Resolves to (choose maj or min below)", caption: "Resolves to", targets: res, currentName: rootName, footer: resFooter }));
  const enh = subs.enharmonic.map(c => ({ pc: c.pc, label: spell(c.pc) + c.symbol, onPick: () => jump(c) }));
  container.appendChild(makeTargetPicker({ symbol: "=", title: "Same notes", caption: "Same notes", targets: enh, currentName: rootName }));
}

// ---------- Share links ----------
// A shareable link is just the page URL plus a #hash of the controls'
// current values (id=value, checkboxes as 1/0) — a hash rather than a
// ?query so it needs no server support. `ids` order matters on apply:
// controls are set and "change"-dispatched one at a time, so a select
// whose options depend on another (Seventh on Quality) must come after it.
function buildShareUrl(ids, extra = {}) {
  const params = new URLSearchParams();
  for (const id of ids) {
    const el = document.getElementById(id);
    params.set(id, el.type === "checkbox" ? (el.checked ? "1" : "0") : el.value);
  }
  for (const [k, v] of Object.entries(extra)) params.set(k, v);
  return location.origin + location.pathname + location.search + "#" + params.toString();
}

// Overrides whatever localStorage restored, but only for ids present in
// the hash and (for selects) only to a value that's actually an option.
function applyShareHash(ids) {
  if (location.hash.length < 2) return;
  const params = new URLSearchParams(location.hash.slice(1));
  for (const id of ids) {
    if (!params.has(id)) continue;
    const el = document.getElementById(id);
    const val = params.get(id);
    if (el.type === "checkbox") el.checked = val === "1";
    else if ([...el.options].some(o => o.value === val)) el.value = val;
    else continue;
    el.dispatchEvent(new Event("change"));
  }
}

function wireShareButton(btn, ids, extraFn = () => ({})) {
  btn.addEventListener("click", async () => {
    const url = buildShareUrl(ids, extraFn());
    const flash = (text) => {
      const prev = btn.innerHTML;
      btn.textContent = text;
      setTimeout(() => { btn.innerHTML = prev; }, 1500);
    };
    // Native share sheet on phones; a plain clipboard copy elsewhere.
    if (navigator.share && matchMedia("(pointer: coarse)").matches) {
      try { await navigator.share({ url }); return; } catch (e) { if (e.name === "AbortError") return; }
    }
    try {
      await navigator.clipboard.writeText(url);
      flash("Copied!");
    } catch (e) {
      prompt("Copy this link:", url);
    }
  });
}

// ---------- Audio (Web Audio API, no assets) ----------
// One shared AudioContext, created lazily on first play (browsers block
// audio before a user gesture, and a button click satisfies that). iOS in
// particular can leave the context suspended (e.g. after the tab loses
// focus, or across a looped playback's background-scheduled notes) without
// resuming itself, so we defensively resume on every call.
let audioCtx = null;
function getAudioCtx() {
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  if (audioCtx.state === "suspended") audioCtx.resume();
  return audioCtx;
}

// Playback is scheduled entirely up front — a whole chord/scale/song's
// worth of oscillators get created and given start/stop times the moment
// play begins, not incrementally as playback progresses. So "stop" can't
// just mean "don't schedule anything else": all those already-scheduled
// oscillators (and the setTimeouts used for beat-synced UI updates, e.g.
// the Progressions page's chord highlighting) need to be forcibly cut off
// too, or they keep sounding/firing on their original schedule regardless
// of the stop button. registerOscillator/stopAllNotes and
// scheduleTimeout/clearAllTimeouts below track everything so
// makeLoopController's stop() can cancel it all immediately.
let activeOscillators = [];
function registerOscillator(osc) {
  activeOscillators.push(osc);
  osc.addEventListener("ended", () => {
    activeOscillators = activeOscillators.filter(o => o !== osc);
  });
}
function stopAllNotes() {
  const ctx = getAudioCtx();
  const now = ctx.currentTime;
  activeOscillators.forEach(osc => {
    try { osc.stop(now); } catch (e) { /* already stopped/ended */ }
  });
  activeOscillators = [];
}

let pendingTimeouts = [];
function scheduleTimeout(fn, ms) {
  const id = setTimeout(() => {
    pendingTimeouts = pendingTimeouts.filter(t => t !== id);
    fn();
  }, ms);
  pendingTimeouts.push(id);
  return id;
}
function clearAllTimeouts() {
  pendingTimeouts.forEach(id => clearTimeout(id));
  pendingTimeouts = [];
}

// Everything pitched goes through playTone, so adding a timbre (or later a
// sampled instrument) means touching only the TIMBRES table in theory.js and
// this one function. Each partial is a sine through its own gain (attack, then
// its own exponential decay); a per-note gain adds the end-of-note fade so no
// note is cut off with a click. All notes share one gentle compressor so a
// 7-note chord can't clip the output.
//   hold=false: chord/scale notes — decay naturally across `duration`
//   hold=true:  notation notes — keep the written length (slower decay)
function getMasterBus(ctx) {
  if (!ctx._lyreBus) {
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.knee.value = 18; comp.ratio.value = 4;
    comp.attack.value = 0.005; comp.release.value = 0.25;
    comp.connect(ctx.destination);
    ctx._lyreBus = comp;
  }
  return ctx._lyreBus;
}

function getNoiseBuffer(ctx) {
  if (!ctx._lyreNoise) {
    const len = Math.floor(ctx.sampleRate * 0.1);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    ctx._lyreNoise = buf;
  }
  return ctx._lyreNoise;
}

// The page's chosen sound: the #sound picker if it has one ("auto" = the
// current instrument's own tone), else the instrument's default.
function currentTimbre() {
  const sound = document.getElementById("sound");
  if (sound && sound.value !== "auto") return resolveTimbre(sound.value);
  const inst = document.getElementById("instrument");
  return defaultTimbreFor(inst ? inst.value : "piano");
}

// Fills the page's #sound <select> (if it has one): "Auto" follows the
// instrument, then every timbre; the choice persists across pages/reloads.
function wireSoundPicker() {
  const sel = document.getElementById("sound");
  if (!sel) return;
  const add = (value, text) => {
    const o = document.createElement("option");
    o.value = value; o.textContent = text; sel.appendChild(o);
  };
  add("auto", "Auto (follows instrument)");
  TIMBRE_ORDER.forEach(name => add(name, TIMBRES[name].label));
  try {
    const saved = localStorage.getItem("lyre-sound");
    if (saved && [...sel.options].some(o => o.value === saved)) sel.value = saved;
  } catch (e) {}
  sel.addEventListener("change", () => {
    try { localStorage.setItem("lyre-sound", sel.value); } catch (e) {}
  });
}
wireSoundPicker();

function playTone(ctx, { freq, start, duration, gain, timbre, hold }) {
  const name = resolveTimbre(timbre || currentTimbre());
  const def = TIMBRES[name];
  const { attack, release } = timbreEnvelope(name, duration);
  const end = start + duration;
  const noteGain = ctx.createGain();
  noteGain.connect(getMasterBus(ctx));
  noteGain.gain.setValueAtTime(1, start);
  noteGain.gain.setValueAtTime(1, end - release);
  noteGain.gain.exponentialRampToValueAtTime(0.0001, end);

  const partials = timbrePartials(name, freq, duration, !!hold);
  for (const p of partials) {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = def.wave || "sine";
    osc.frequency.value = p.freq;
    osc.connect(g);
    g.connect(noteGain);
    const peak = gain * p.amp;
    g.gain.setValueAtTime(0, start);
    g.gain.linearRampToValueAtTime(peak, start + attack);
    if (isFinite(p.tau)) g.gain.setTargetAtTime(0, start + attack, p.tau);
    osc.start(start);
    osc.stop(end + 0.05);
    registerOscillator(osc);
  }

  if (def.noise) {
    const src = ctx.createBufferSource();
    const filt = ctx.createBiquadFilter();
    const g = ctx.createGain();
    src.buffer = getNoiseBuffer(ctx);
    filt.type = "bandpass";
    filt.frequency.value = Math.min(def.noise.cutoff, freq * 6);
    src.connect(filt); filt.connect(g); g.connect(noteGain);
    g.gain.setValueAtTime(gain * def.noise.amp, start);
    g.gain.exponentialRampToValueAtTime(0.0001, start + def.noise.dur);
    src.start(start);
    src.stop(start + def.noise.dur + 0.02);
    registerOscillator(src);
  }
}

function playNote(ctx, freq, startTime, duration, peakGain) {
  playTone(ctx, { freq, start: startTime, duration, gain: peakGain, hold: false });
}

// Like playNote, but holds its level until near the end of `duration`
// instead of decaying across it. For notation playback `duration` IS the
// note-value length (a quarter note can be well under a second), and the
// chord/scale decay made a quarter note sound like a 16th.
function playNotationNote(ctx, freq, startTime, duration, peakGain) {
  playTone(ctx, { freq, start: startTime, duration, gain: peakGain, hold: true });
}

// Root's own octave chosen so a plain triad sits comfortably mid-keyboard.
function freqsFor(rootName, tones) {
  const rootInfo = noteInfoFromName(rootName);
  const rootPC = pitchClassOf(rootInfo.letter, rootInfo.acc);
  const rootMidi = 60 + rootPC;
  return tones.map(t => midiToFreq(rootMidi + t.interval));
}
// A chord's frequencies low to high, voiced like the Progressions piano.
function chordFreqsFor(rootName, tones) {
  return voiceChord(tones, stackedRootMidi(rootName)).map(v => midiToFreq(v.midi));
}

// Chords: arpeggiate through the tones, then play them together as a block
// — a block chord is the whole point of a chord. `rate` is a speed
// multiplier from the tempo slider (1 = normal, <1 slower, >1 faster).
// Returns the total duration scheduled (seconds), so a caller looping this
// knows when to fire the next pass.
// Lights the circle / piano / fretboard / notation marks (their data-pc) for
// each playback step (see chordLightSteps in theory.js). Everything rides
// on scheduleTimeout, so Stop (clearAllTimeouts) cancels it, and clearLit()
// takes the glow off. A later step takes over before an earlier one's
// off-timer fires, so each off-timer only clears its own step.
const PLAYBACK_SVGS = ["wheel", "piano", "fret", "staff"];
let litToken = 0;
// Marks that carry data-note-offset (piano keys, staff heads) can repeat a
// pitch class an octave apart, so those are picked by marksToLight (one
// highlight per note); the wheel and fretboard just match data-pc.
function lightPitchClasses(pcs, step) {
  for (const id of PLAYBACK_SVGS) {
    const svg = document.getElementById(id);
    if (!svg) continue;
    const marks = [...svg.querySelectorAll("[data-note-offset]")];
    if (!step || !marks.length) { setLit(id, "data-pc", pcs); continue; }
    svg.querySelectorAll(".lit").forEach(e => e.classList.remove("lit"));
    marksToLight(marks.map(m => ({ pc: +m.dataset.pc, offset: +m.dataset.noteOffset })), step)
      .forEach(i => marks[i].classList.add("lit"));
    // Wheel/fret marks have no offset: still light by pitch class.
    svg.querySelectorAll("[data-pc]:not([data-note-offset])").forEach(e => { if (pcs.includes(+e.dataset.pc)) e.classList.add("lit"); });
  }
}
function clearLit() { litToken++; lightPitchClasses([]); }
function schedulePlaybackLights(steps) {
  steps.forEach(s => {
    scheduleTimeout(() => {
      const mine = ++litToken;
      lightPitchClasses(s.pcs, s);
      scheduleTimeout(() => { if (litToken === mine) lightPitchClasses([]); }, s.len * 1000);
    }, s.at * 1000);
  });
}
function pitchClassOfName(rootName) {
  const info = noteInfoFromName(rootName);
  return pitchClassOf(info.letter, info.acc);
}

function playTones(rootName, tones, rate) {
  const ctx = getAudioCtx();
  const freqs = chordFreqsFor(rootName, tones);
  const lowToHigh = voiceChord(tones, stackedRootMidi(rootName)).map(v => tones[v.toneIndex]);

  const arpGap = 0.5 / rate, arpLen = 0.85 / rate;
  const chordStart = ctx.currentTime + tones.length * arpGap + 0.2;
  const chordLen = 2.2 / rate;
  schedulePlaybackLights(chordLightSteps(pitchClassOfName(rootName), lowToHigh, rate));

  freqs.forEach((freq, i) => {
    playNote(ctx, freq, ctx.currentTime + i * arpGap, arpLen, 0.18);
    playNote(ctx, freq, chordStart, chordLen, 0.12);
  });

  return tones.length * arpGap + 0.2 + chordLen + 0.4;
}

// The Progression panel's playback: just the block chord, no arpeggio, so a
// progression sounds like a progression. Same voicing, level and glow as the
// block at the end of playTones. Returns the duration scheduled (seconds).
function playChordBlock(rootName, tones, rate) {
  const ctx = getAudioCtx();
  const freqs = chordFreqsFor(rootName, tones);
  const lowToHigh = voiceChord(tones, stackedRootMidi(rootName)).map(v => tones[v.toneIndex]);
  const chordLen = 2.2 / rate;
  const pcs = lowToHigh.map(t => (pitchClassOfName(rootName) + t.interval) % 12);
  schedulePlaybackLights([{ at: 0, len: chordLen, pcs }]);
  freqs.forEach(freq => playNote(ctx, freq, ctx.currentTime, chordLen, 0.12));
  return chordLen + 0.2;
}

// Scales: run up through the tones then back down (skipping the repeated
// top note) — no block chord, that's just noise for a 6-15 note scale.
// Returns the total duration scheduled (seconds).
function playScale(rootName, tones, rate) {
  const ctx = getAudioCtx();
  const up = freqsFor(rootName, tones);
  const down = up.slice(0, -1).reverse();
  const sequence = up.concat(down);

  const gap = 0.28 / rate, len = 0.5 / rate;
  schedulePlaybackLights(scaleLightSteps(pitchClassOfName(rootName), tones, rate));
  sequence.forEach((freq, i) => {
    playNote(ctx, freq, ctx.currentTime + i * gap, len, 0.15);
  });

  return sequence.length * gap + 0.4;
}

// ---------- Looping playback ----------
// Wraps a play function (playTones/playScale) so a button can toggle
// repeat-until-stopped. `getArgs()` is re-called before every pass, so
// changing the root/quality/scale mid-loop takes effect on the next
// repeat rather than requiring a stop/restart.
function makeLoopController(playFn) {
  let timeoutId = null;
  let playing = false;
  function step(getArgs) {
    if (!playing) return;
    const duration = playFn(...getArgs());
    timeoutId = setTimeout(() => step(getArgs), duration * 1000);
  }
  return {
    isPlaying() { return playing; },
    start(getArgs) {
      if (playing) return;
      playing = true;
      step(getArgs);
    },
    stop() {
      playing = false;
      if (timeoutId) clearTimeout(timeoutId);
      timeoutId = null;
      stopAllNotes();
      clearAllTimeouts();
      clearLit();
    },
  };
}

// ---------- Step player (Instrument panel) ----------
// Plays steps from chordPlaybackSteps/scalePlaybackSteps (theory.js) and
// calls onLight(midis) as each sounds (onLight(null) clears), so the
// instrument can light its keys. Uses its own timeouts, so stopping it
// never cancels the Progressions song's timers. Returns { stop }.
function playNoteSteps(plan, rate, onLight, onEnd) {
  const ctx = getAudioCtx();
  const t0 = ctx.currentTime;
  let timers = [];
  const later = (fn, sec) => timers.push(setTimeout(fn, sec * 1000 / rate));
  plan.steps.forEach(step => {
    const gain = step.midis.length > 1 ? 0.12 : 0.18;
    step.midis.forEach(m => playNote(ctx, midiToFreq(m), t0 + step.start / rate, step.dur / rate, gain));
    later(() => onLight(step.midis), step.start);
    later(() => onLight(null), step.start + Math.min(step.dur, 0.5));
  });
  later(() => { timers = []; onLight(null); onEnd(); }, plan.total);
  return {
    stop() {
      timers.forEach(clearTimeout);
      timers = [];
      stopAllNotes();
      onLight(null);
    },
  };
}

// Lights the SVG elements whose `attr` matches one of `values`.
function setLit(svgId, attr, values) {
  const svg = document.getElementById(svgId);
  svg.querySelectorAll(".lit").forEach(e => e.classList.remove("lit"));
  (values || []).forEach(v => {
    svg.querySelectorAll(`[${attr}="${v}"]`).forEach(e => e.classList.add("lit"));
  });
}

const NOTE_LABELS = [
  ["C"], ["C#", "Db"], ["D"], ["D#", "Eb"], ["E"], ["F"],
  ["F#", "Gb"], ["G"], ["G#", "Ab"], ["A"], ["A#", "Bb"], ["B"]
];

const ns = "http://www.w3.org/2000/svg";
function el(tag, attrs) {
  const e = document.createElementNS(ns, tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  return e;
}

// Color for tone i: root is neutral, every other tone is colored by the
// interval it forms with the tone below it (a 3rd for chords, a step for
// scales — whatever the actual adjacent relationship is). `overrideColors`
// (optional, parallel to the tones array) skips that adjacent-relationship
// math entirely in favor of an explicit per-tone color — used by the
// Chords page's "Intervals" mode (buildIntervalSet's own toneColors),
// where each tone's color means "this exact interval above the ROOT",
// which isn't the same thing once more than one extra tone is selected.
function toneColor(toneIdx, i, overrideColors) {
  if (i === 0) return "var(--dot)";
  if (overrideColors && overrideColors[i]) return overrideColors[i];
  const diff = ((toneIdx[i] - toneIdx[i - 1]) % 12 + 12) % 12;
  return intervalStyle(diff).color;
}

// ---------- Scale + chord overlay (Theory page) ----------
// With a chord overlaid on a scale, every pitch class is in one of three
// marked states (in the scale only, the chord only, or both; "neither"
// just isn't drawn). Same colours in light and dark mode: pink = chord,
// teal = scale, and a circle split half teal / half pink = both. Only the
// outline changes with the surface it sits on (the page's ink colour, or
// dark/light on the white/black piano keys).
const OVERLAY_STYLES = {
  both:  { fill: "split",               ring: "var(--ink)", ringWidth: 2, text: "#fff", mark: "var(--ink)" },
  chord: { fill: "var(--state-chord)",  ring: "var(--ink)", ringWidth: 2, text: "#fff", mark: "var(--ink)" },
  scale: { fill: "var(--state-scale)",  ring: "var(--ink)", ringWidth: 2, text: "#fff", mark: "var(--ink)" },
};
const STATE_LABEL_EDGE = { stroke: "#04223a", "stroke-width": 0.8, "paint-order": "stroke" };
// A fill of "split" becomes a hard-edged teal|pink gradient, defined once
// per <svg> (gradients are looked up by id, so each drawing carries its own).
function stateFill(svg, fill) {
  if (fill !== "split") return fill;
  const id = `split-${svg.id || "svg"}`;
  if (!svg.querySelector(`#${id}`)) {
    let defs = svg.querySelector("defs");
    if (!defs) { defs = el("defs", {}); svg.prepend(defs); }
    const g = el("linearGradient", { id, x1: 0, x2: 1, y1: 0, y2: 0 });
    g.appendChild(el("stop", { offset: "50%", style: "stop-color:var(--state-scale)" }));
    g.appendChild(el("stop", { offset: "50%", style: "stop-color:var(--state-chord)" }));
    defs.appendChild(g);
  }
  return `url(#${id})`;
}

// Merges the scale's tones with any chord tones that fall outside it, so
// the instrument/notation renderers (which draw one entry per tone) show
// both. Chord-only tones are re-expressed relative to the SCALE root (the
// renderers' reference point) with spelling kept correct via letterStep.
// Returns { tones, toneIdx, styles }, all parallel and sorted by interval.
function buildOverlayView(scaleRootName, scaleTones, chordRootName, chordTones) {
  const scaleRoot = noteInfoFromName(scaleRootName);
  const scaleRootPC = pitchClassOf(scaleRoot.letter, scaleRoot.acc);
  const chordRoot = noteInfoFromName(chordRootName);
  const chordRootPC = pitchClassOf(chordRoot.letter, chordRoot.acc);
  const letterShift = LETTERS.indexOf(chordRoot.letter) - LETTERS.indexOf(scaleRoot.letter);

  const chordPcs = new Set(chordTones.map(t => (chordRootPC + t.interval) % 12));
  const entries = scaleTones.map(t => {
    const pc = (scaleRootPC + t.interval) % 12;
    return { tone: t, pc, state: chordPcs.has(pc) ? "both" : "scale" };
  });
  const scalePcs = new Set(entries.map(e => e.pc));
  for (const t of chordTones) {
    const pc = (chordRootPC + t.interval) % 12;
    if (scalePcs.has(pc)) continue;
    scalePcs.add(pc); // chord tones never repeat a pitch class, but be safe
    entries.push({
      tone: {
        interval: ((pc - scaleRootPC) % 12 + 12) % 12,
        letterStep: (((t.letterStep + letterShift) % 7) + 7) % 7,
      },
      pc, state: "chord",
    });
  }
  entries.sort((a, b) => a.tone.interval - b.tone.interval); // stable: keeps scale order on ties
  return {
    tones: entries.map(e => e.tone),
    toneIdx: entries.map(e => e.pc),
    styles: entries.map(e => OVERLAY_STYLES[e.state]),
  };
}

// ---------- Circle view ----------
const CX = 300, CY = 300, R = 220, LABEL_R = 262, NODE_R = 10, BULGE = 60;

function pointFor(i) {
  const angle = (-90 + i * 30) * Math.PI / 180;
  return { x: CX + R * Math.cos(angle), y: CY + R * Math.sin(angle) };
}

// How far a curve's control point (and so its peak) gets pushed outward
// from its chord's own midpoint, in the same outward direction for every
// interval. Half step and whole step get a reduced bulge, tuned by ear
// rather than reusing the general BULGE=60: at 60 their peak would land
// past the circle's edge entirely (their chord midpoint already sits close
// to it), so half step is scaled down to just skirt the boundary and whole
// step to land about halfway between its straight chord and the boundary.
function bulgeFor(d) {
  const theta = (d * 30 * Math.PI) / 180;
  const chordMidDist = R * Math.cos(theta / 2);
  if (d === 1) return 2 * (R - 3 - chordMidDist); // half step: hugs just inside the edge
  if (d === 2) return R - chordMidDist; // whole step: peak lands halfway to the edge
  return BULGE;
}

function arcPath(p1, p2, bulge) {
  const mx = (p1.x + p2.x) / 2, my = (p1.y + p2.y) / 2;
  const dx = mx - CX, dy = my - CY;
  const dist = Math.sqrt(dx * dx + dy * dy) || 1;
  const cx = mx + (dx / dist) * bulge;
  const cy = my + (dy / dist) * bulge;
  return `M ${p1.x} ${p1.y} Q ${cx} ${cy} ${p2.x} ${p2.y}`;
}

// Draws the arcs/lines for one tone set. `weight` is "bold" (full color,
// thick) or "faint" (thin, translucent) — used to layer a persistent scale
// underneath a chord without the two competing for attention. Which pairs
// get a line comes from circleEdges (theory.js); each line is colored by
// the size of its interval.
function drawArcs(svg, idx, tones, enabledGroups, wrap, weight) {
  const pcs = arcPitchClasses(idx, tones);
  for (const e of circleEdges(pcs, enabledGroups, { wrap })) {
    const semis = ((e.to - e.from) % 12 + 12) % 12;
    const style = intervalStyle(semis);
    const p1 = pointFor(e.from), p2 = pointFor(e.to);
    const d = Math.min(semis, 12 - semis);
    svg.appendChild(el("path", {
      d: style.curved ? arcPath(p1, p2, bulgeFor(d)) : `M ${p1.x} ${p1.y} L ${p2.x} ${p2.y}`,
      fill: "none", stroke: style.color, "stroke-width": weight === "bold" ? 4 : 2,
      opacity: weight === "bold" ? 1 : 0.35,
    }));
  }
}

// Root-relative-only arcs (Chords page's "Intervals" mode) — one line per
// selected tone, from the root straight to it, colored via toneColors
// (buildIntervalSet's own root-relative colors) instead of the general
// pairwise-relationship system every other mode uses — that system draws
// an arc between EVERY pair of selected tones (and, for thirds
// specifically, only between array-adjacent ones — see drawArcs above),
// which is the right picture for "how do this chord's tones relate to
// each other" but the wrong one for "which note is this exact interval
// above the root," the whole point of Intervals mode. No adjacency
// filtering needed since there's only ever one arc per selected tone here.
function drawRootArcs(svg, idx, toneColors) {
  const rootPoint = pointFor(idx[0]);
  for (let i = 1; i < idx.length; i++) {
    const p2 = pointFor(idx[i]);
    const semis = ((idx[i] - idx[0]) % 12 + 12) % 12;
    const curved = intervalStyle(semis).curved;
    const d = Math.min(semis, 12 - semis);
    svg.appendChild(el("path", {
      d: curved ? arcPath(rootPoint, p2, bulgeFor(d)) : `M ${rootPoint.x} ${rootPoint.y} L ${p2.x} ${p2.y}`,
      fill: "none", stroke: toneColors[i], "stroke-width": 4, opacity: 1,
    }));
  }
}

// `backgroundToneIdx`, if given, is a persistent set (e.g. a scale) drawn
// underneath `toneIdx` (e.g. a chord): its own step-arcs show faintly, and
// its dots read as four states — size flags "in the scale or chord at all",
// then: solid black = in both; gray with a black outline = in the chord but
// chromatic to the scale (flagged, not affirmed); slate blue, no outline =
// in the scale only; small gray = in neither. With no backgroundToneIdx
// (plain chord/scale view, no overlay), chord tones are just solid black.
// `toneColors`, if given (Intervals mode only), switches to drawRootArcs
// instead of the normal pairwise system — see its own comment above.
// `tones`, if given, is the {interval, letterStep} array `toneIdx` was built
// from (same order, same length) — its letterStep+1 is the chord/scale
// degree number (1, 3, 5, 7, 9...), which gets stamped inside each solid
// black dot. Only the solid-black cases get a number: that's the "in the
// foreground set" signal already, so the number rides along with it rather
// than becoming a fifth dot state of its own.
function renderCircle(toneIdx, enabledGroups, wrap, backgroundToneIdx, backgroundTones, toneColors, tones) {
  const svg = document.getElementById("wheel");
  svg.innerHTML = "";

  svg.appendChild(el("circle", { cx: CX, cy: CY, r: R, fill: "none", stroke: "var(--ink)", "stroke-width": 3 }));

  if (toneColors) {
    drawRootArcs(svg, toneIdx, toneColors);
  } else {
    if (backgroundToneIdx) drawArcs(svg, backgroundToneIdx, backgroundTones, enabledGroups, wrap, "faint");
    drawArcs(svg, toneIdx, tones, enabledGroups, wrap, "bold");
  }

  // First occurrence wins so a scale's closing octave tone (same pitch
  // class as the root, but letterStep 7 => degree "8") never clobbers the
  // root's own degree "1".
  const degreeByPc = new Map();
  if (tones) {
    toneIdx.forEach((pc, i) => {
      if (!degreeByPc.has(pc)) degreeByPc.set(pc, tones[i].letterStep + 1);
    });
  }

  for (let i = 0; i < 12; i++) {
    const p = pointFor(i);
    const inChord = toneIdx.includes(i);
    const inScale = !!backgroundToneIdx && backgroundToneIdx.includes(i);
    const inEither = inChord || inScale;
    let solidBlack = false;

    const attrs = { cx: p.x, cy: p.y, "data-pc": i };
    const state = backgroundToneIdx ? overlayState(inScale, inChord) : null;
    if (state) {
      // Scale + chord overlay: the shared three-state markers.
      const st = OVERLAY_STYLES[state];
      attrs.r = NODE_R + 3;
      attrs.fill = stateFill(svg, st.fill);
      attrs.stroke = st.ring;
      attrs["stroke-width"] = st.ringWidth;
    } else if (inChord) {
      attrs.r = NODE_R + 3;
      attrs.fill = "var(--ink)";
      solidBlack = true;
    } else if (inScale) {
      attrs.r = NODE_R + 3;
      attrs.fill = "var(--state-scale)";
    } else {
      attrs.r = NODE_R - 3;
      attrs.fill = "var(--ink-muted)";
    }
    svg.appendChild(el("circle", attrs));

    if ((solidBlack || state === "both") && degreeByPc.has(i)) {
      svg.appendChild(el("text", {
        x: p.x, y: p.y, "text-anchor": "middle", "dominant-baseline": "central",
        "font-size": 11, "font-weight": 700, fill: state ? "#fff" : "var(--bg)",
        ...(state ? STATE_LABEL_EDGE : {}),
      })).textContent = String(degreeByPc.get(i));
    }

    const angle = (-90 + i * 30) * Math.PI / 180;
    const lx = CX + LABEL_R * Math.cos(angle), ly = CY + LABEL_R * Math.sin(angle);
    const text = el("text", {
      x: lx, y: ly, "text-anchor": "middle", "dominant-baseline": "middle",
      "font-size": inEither ? 24 : 20, "font-weight": inEither ? "800" : "600",
      // Scale-only notes (overlay on) share the muted blue of their dot.
      fill: !inEither ? "var(--ink-faint)"
        : state === "scale" ? "var(--state-scale)" : state === "chord" ? "var(--state-chord)" : "var(--ink)",
    });
    text.textContent = NOTE_LABELS[i].join("/");
    svg.appendChild(text);
  }
}

// ---------- Fretboard view (vertical, like a real chord chart) ----------
// Both tunings listed low string first (left edge of the diagram). Fret
// counts are each tuning's minimum-for-full-chromatic-coverage plus one
// fret of margin: guitar (mostly 4ths, one 3rd between G and B) needs 0-3,
// bass (straight 4ths) needs 0-4.
const INSTRUMENTS = {
  guitar: { label: "Guitar", stringPCs: [4, 9, 2, 7, 11, 4], stringLabels: ["E", "A", "D", "G", "B", "E"], frets: 4 },
  bass:   { label: "Bass",   stringPCs: [4, 9, 2, 7],        stringLabels: ["E", "A", "D", "G"],          frets: 5 },
};
const FB_NUT_Y = 90, FB_FRET_SPACING = 50, FB_STRING_X0 = 55, FB_STRING_SPACING = 55, FB_DOT_R = 16;

// Fret f's dot sits in the middle of its cell, including a virtual "open
// string" cell above the nut so fret 0 lines up the same way as the rest.
function fbDotY(f) {
  return f === 0 ? FB_NUT_Y - FB_FRET_SPACING / 2 : FB_NUT_Y + (f - 0.5) * FB_FRET_SPACING;
}

function renderFretboard(rootName, tones, toneIdx, toneColors, styles) {
  const instrument = INSTRUMENTS[document.getElementById("instrument").value];
  const { stringPCs, stringLabels, frets } = instrument;
  const numStrings = stringPCs.length;

  const svg = document.getElementById("fret");
  svg.innerHTML = "";
  const width = FB_STRING_X0 * 2 + (numStrings - 1) * FB_STRING_SPACING;
  const height = FB_NUT_Y + frets * FB_FRET_SPACING + 30;
  svg.setAttribute("viewBox", `0 0 ${width} ${height}`);

  const lineStartY = FB_NUT_Y - FB_FRET_SPACING;
  for (let s = 0; s < numStrings; s++) {
    const x = FB_STRING_X0 + s * FB_STRING_SPACING;
    svg.appendChild(el("text", {
      x, y: lineStartY - 18, "text-anchor": "middle", "dominant-baseline": "middle",
      "font-size": 22, "font-weight": 800, fill: "var(--ink)",
    })).textContent = stringLabels[s];
    svg.appendChild(el("line", {
      x1: x, y1: lineStartY, x2: x, y2: FB_NUT_Y + frets * FB_FRET_SPACING,
      stroke: "var(--ink)", "stroke-width": 2,
    }));
  }

  const lastX = FB_STRING_X0 + (numStrings - 1) * FB_STRING_SPACING;
  svg.appendChild(el("line", {
    x1: FB_STRING_X0 - 10, y1: FB_NUT_Y, x2: lastX + 10, y2: FB_NUT_Y,
    stroke: "var(--ink)", "stroke-width": 5,
  }));
  for (let f = 1; f <= frets; f++) {
    const y = FB_NUT_Y + f * FB_FRET_SPACING;
    svg.appendChild(el("line", {
      x1: FB_STRING_X0 - 10, y1: y, x2: lastX + 10, y2: y,
      stroke: "var(--ink)", "stroke-width": 2,
    }));
  }

  // Spelling per tone (index in toneIdx -> letter/accidental), same
  // convention as the notation view, so labels agree across views.
  const spellings = tones.map(t => spellDegree(rootName, t.interval, t.letterStep));

  for (let s = 0; s < numStrings; s++) {
    const x = FB_STRING_X0 + s * FB_STRING_SPACING;
    for (let f = 0; f <= frets; f++) {
      const pc = (stringPCs[s] + f) % 12;
      const idx = toneIdx.indexOf(pc);
      if (idx === -1) continue;
      const y = fbDotY(f);
      const st = styles && styles[idx];
      const dot = { cx: x, cy: y, r: FB_DOT_R, "data-pc": pc, fill: st ? stateFill(svg, st.fill) : toneColor(toneIdx, idx, toneColors) };
      if (st && st.ring) { dot.stroke = st.ring; dot["stroke-width"] = st.ringWidth; }
      svg.appendChild(el("circle", dot));
      const spelled = spellings[idx];
      const label = spelled.letter + accidentalSymbolFor(spelled.acc);
      svg.appendChild(el("text", {
        x, y: y + 5, "text-anchor": "middle", "font-size": label.length > 1 ? 12 : 14,
        "font-weight": 700, fill: st ? st.text : "#fff", ...(st ? STATE_LABEL_EDGE : {}),
      })).textContent = label;
    }
  }
}

// ---------- Piano view (2 octaves from root, each tone at its true absolute
// offset — a 9th sits a full octave above where a 2nd would, not on top of it) ----------
const WHITE_PC_SET = new Set([0, 2, 4, 5, 7, 9, 11]);
// Covers up to a #13 (22 semitones above root) with a couple keys of margin.
const PIANO_SPAN = 24;
const PIANO_WW = 42, PIANO_WH = 170, PIANO_BW = 26, PIANO_BH = 105;

// Lay out PIANO_SPAN consecutive semitones starting at the root's own pitch
// class (so the root is always the leftmost key, whatever note it is) using
// the real, fixed white/black pattern — always 14 white + 10 black over 2
// full octaves, regardless of where in the pattern the root falls.
function buildPianoKeys(rootPC) {
  const whites = [], blacks = [];
  let whiteCount = 0;
  for (let offset = 0; offset < PIANO_SPAN; offset++) {
    const pc = (rootPC + offset) % 12;
    if (WHITE_PC_SET.has(pc)) {
      whites.push({ offset, xi: whiteCount });
      whiteCount++;
    } else {
      blacks.push({ offset, afterXi: whiteCount - 1 });
    }
  }
  return { whites, blacks, whiteCount };
}

function renderPiano(rootName, tones, toneIdx, toneColors, styles, svgId = "piano") {
  const rootInfo = noteInfoFromName(rootName);
  const rootPC = pitchClassOf(rootInfo.letter, rootInfo.acc);
  const { whites, blacks, whiteCount } = buildPianoKeys(rootPC);

  // A black key at either end of the span (root is a black key, or the top
  // key lands on one) sticks out half a black-key-width past the white
  // keys' bounding box — pad both sides so it doesn't get clipped.
  const MARGIN = PIANO_BW / 2;

  const svg = document.getElementById(svgId);
  svg.innerHTML = "";
  svg.setAttribute("viewBox", `0 0 ${whiteCount * PIANO_WW + 2 * MARGIN} ${PIANO_WH}`);

  const spellings = tones.map(t => spellDegree(rootName, t.interval, t.letterStep));
  const idxByOffset = new Map(tones.map((t, i) => [t.interval, i]));
  const labelFor = offset => {
    const idx = idxByOffset.get(offset);
    if (idx === undefined) return null;
    const spelled = spellings[idx];
    const st = styles && styles[idx];
    return {
      text: spelled.letter + accidentalSymbolFor(spelled.acc),
      color: st ? "var(--paper)" : toneColor(toneIdx, idx, toneColors),
      textFill: st ? st.text : "#fff",
      st,
    };
  };
  // Overlay states leave the key as it is and sit a marker disc on it,
  // outlined dark on a white key and light on a black one.
  // An invisible ring where a plain (colour-filled) key's letter sits; it
  // only shows while playback lights it, so the glow marks the note, not the key.
  const addPlayMarker = (cx, cy, r, pc, offset) => svg.appendChild(el("circle", { cx, cy, r, fill: "none", stroke: "none", "data-pc": pc, "data-note-offset": offset }));
  const addDisc = (label, cx, cy, r, ring, textSize, pc, offset) => {
    svg.appendChild(el("circle", {
      "data-pc": pc, "data-note-offset": offset, cx, cy, r, fill: stateFill(svg, label.st.fill), stroke: ring, "stroke-width": label.st.ringWidth,
    }));
    svg.appendChild(el("text", {
      x: cx, y: cy + textSize * 0.36, "text-anchor": "middle", "font-size": textSize,
      "font-weight": 700, fill: label.st.text, ...STATE_LABEL_EDGE,
    })).textContent = label.text;
  };

  for (const { offset, xi } of whites) {
    const x = xi * PIANO_WW + MARGIN;
    const label = labelFor(offset);
    svg.appendChild(el("rect", {
      x, y: 0, width: PIANO_WW, height: PIANO_WH, fill: label && !label.st ? label.color : "var(--paper)",
      stroke: "#000", "stroke-width": 2, "data-offset": offset,
    }));
    if (label && label.st) {
      addDisc(label, x + PIANO_WW / 2, PIANO_WH - 28, 14, "#04223a", 14, (rootPC + offset) % 12, offset);
    } else if (label) {
      addPlayMarker(x + PIANO_WW / 2, PIANO_WH - 25, 14, (rootPC + offset) % 12, offset);
      svg.appendChild(el("text", {
        x: x + PIANO_WW / 2, y: PIANO_WH - 20, "text-anchor": "middle", "font-size": 14,
        "font-weight": 700, fill: label.textFill,
      })).textContent = label.text;
    }
  }

  for (const { offset, afterXi } of blacks) {
    const x = (afterXi + 1) * PIANO_WW - PIANO_BW / 2 + MARGIN;
    const label = labelFor(offset);
    svg.appendChild(el("rect", {
      x, y: 0, width: PIANO_BW, height: PIANO_BH, fill: label && !label.st ? label.color : "var(--paper-key-off)",
      stroke: "#000", "stroke-width": 2, "data-offset": offset,
    }));
    if (label && label.st) {
      addDisc(label, x + PIANO_BW / 2, PIANO_BH - 20, 11, "#eaf4f8", 10, (rootPC + offset) % 12, offset);
    } else if (label) {
      addPlayMarker(x + PIANO_BW / 2, PIANO_BH - 18, 11, (rootPC + offset) % 12, offset);
      svg.appendChild(el("text", {
        x: x + PIANO_BW / 2, y: PIANO_BH - 14, "text-anchor": "middle", "font-size": 11,
        "font-weight": 700, fill: label.textFill,
      })).textContent = label.text;
    }
  }
}

// ---------- Piano on a fixed keyboard window (Progressions page) ----------
function buildPianoKeysAbs(minMidi, maxMidi) {
  const whites = [], blacks = [];
  let whiteCount = 0;
  for (let midi = minMidi; midi <= maxMidi; midi++) {
    const pc = ((midi % 12) + 12) % 12;
    if (WHITE_PC_SET.has(pc)) {
      whites.push({ midi, xi: whiteCount });
      whiteCount++;
    } else {
      blacks.push({ midi, afterXi: whiteCount - 1 });
    }
  }
  return { whites, blacks, whiteCount };
}

// Shared by both fixed-window piano views below (voiced and stacked) —
// draws the keyboard over `[minMidi, maxMidi]` and labels whichever keys
// are in `notes` (voiceChord's result: tone `toneIndex` sounds at `midi`; the
// root of a bass + chord voicing appears twice, an octave or more apart).
function drawPianoAbs(minMidi, maxMidi, notes, spellings, degrees) {
  const { whites, blacks, whiteCount } = buildPianoKeysAbs(minMidi, maxMidi);
  const MARGIN = PIANO_BW / 2;

  const svg = document.getElementById("piano");
  svg.innerHTML = "";
  svg.setAttribute("viewBox", `0 0 ${whiteCount * PIANO_WW + 2 * MARGIN} ${PIANO_WH}`);

  const toneIdxByMidi = new Map(notes.map(n => [n.midi, n.toneIndex]));
  const labelFor = midi => {
    const i = toneIdxByMidi.get(midi);
    if (i === undefined) return null;
    const spelled = spellings[i];
    return { text: spelled.letter + accidentalSymbolFor(spelled.acc), color: DEGREE_COLOR[degrees[i].group], degree: degrees[i].label };
  };
  // Keys stay plain; each sounding note is a marker disc in its degree
  // colour (DEGREE_COLOR), outlined dark on a white key and light on a black
  // one, with the degree (3, ♭7, 13...) in small type above it. The disc
  // carries data-note-midi, which is what playback lights, so the glow marks
  // the note, not the key.
  const addNote = (label, midi, cx, cy, r, ring, textSize) => {
    svg.appendChild(el("text", {
      x: cx, y: cy - r - 4, "text-anchor": "middle", "font-size": 14, "font-weight": 700, fill: ring,
    })).textContent = label.degree;
    svg.appendChild(el("circle", { cx, cy, r, fill: label.color, stroke: ring, "stroke-width": 2, "data-note-midi": midi }));
    svg.appendChild(el("text", {
      x: cx, y: cy + textSize * 0.36, "text-anchor": "middle", "font-size": textSize,
      "font-weight": 700, fill: "#fff", ...STATE_LABEL_EDGE,
    })).textContent = label.text;
  };

  for (const { midi, xi } of whites) {
    const x = xi * PIANO_WW + MARGIN;
    const label = labelFor(midi);
    svg.appendChild(el("rect", {
      x, y: 0, width: PIANO_WW, height: PIANO_WH, fill: "var(--paper)",
      stroke: "#000", "stroke-width": 2, "data-midi": midi,
    }));
    if (label) addNote(label, midi, x + PIANO_WW / 2, PIANO_WH - 28, 14, "#04223a", 14);
  }

  for (const { midi, afterXi } of blacks) {
    const x = (afterXi + 1) * PIANO_WW - PIANO_BW / 2 + MARGIN;
    const label = labelFor(midi);
    svg.appendChild(el("rect", {
      x, y: 0, width: PIANO_BW, height: PIANO_BH, fill: "var(--paper-key-off)",
      stroke: "#000", "stroke-width": 2, "data-midi": midi,
    }));
    if (label) addNote(label, midi, x + PIANO_BW / 2, PIANO_BH - 20, 11, "#eaf4f8", 10);
  }
}

// ---------- Stacked piano view (Progressions page, current default) ----------
// The same plain full-chord stacking as the Chords page's renderPiano
// (root + every tone at its true absolute interval — a 9th a full octave
// above a 2nd), but on a FIXED keyboard window instead of one that slides
// to sit under a different root every chord. The root always lands
// between A3 and A4 (whichever of those 12 keys matches its pitch class),
// and every other tone stacks upward from there in natural chord order.
const PIANO_STACKED_MIN_MIDI = 40; // E2 — room for the separate bass root of the shell/rootless/bass voicings (BASS_MIN_MIDI in theory.js)
const PIANO_STACKED_MAX_MIDI = 92; // headroom above the highest possible tone (root G#4=68 plus a #13 = 22, so 90)

// One colour per chord degree on the Progressions piano (the 2nd, 4th and 6th
// share the 9th's, 11th's and 13th's), so a 3rd or 7th looks the same in
// every chord. Reuses the app's existing colours. NOTE: the circle, fretboard
// and notation views still colour by the interval from the previous tone;
// whether they should move to degree colours too is an open question.
const DEGREE_COLOR = { 1: "var(--dot)", 3: "var(--major)", 5: "var(--fifth)", 7: "var(--tritone)", 9: "var(--whole)", 11: "var(--minor)", 13: "var(--half)" };

// `voiced` is a voiceChord result (the caller picks the voicing; Smooth
// picks it per chord), or omitted for root position.
function renderPianoStacked(rootName, tones, toneIdx, voiced) {
  voiced = voiced || voiceChord(tones, stackedRootMidi(rootName));
  // a voicing may sound notes the chord doesn't list (rootless 9th/13th)
  const shown = voicedToneList(tones, voiced);
  const spellings = shown.map(t => spellDegree(rootName, t.interval, t.letterStep));
  drawPianoAbs(PIANO_STACKED_MIN_MIDI, PIANO_STACKED_MAX_MIDI, voiced, spellings, shown.map(chordDegree));
}

// ---------- Notation view (noteheads only, no rhythm) ----------
const STAFF_TOP_Y = 90, STAFF_LINE_SPACING = 18, STAFF_LINES_X0 = 50, NOTES_X0 = 190;
const E4_STEP = 4 * 7 + LETTERS.indexOf("E"); // reference: bottom line of treble staff

function staffY(halfSpaces) {
  // bottom line (E4, halfSpaces=0) sits at STAFF_TOP_Y + 4*STAFF_LINE_SPACING
  return STAFF_TOP_Y + 4 * STAFF_LINE_SPACING - halfSpaces * (STAFF_LINE_SPACING / 2);
}

function ledgerLinesFor(h) {
  const lines = [];
  if (h < 0) {
    const bottom = h % 2 === 0 ? h : h - 1;
    for (let ls = -2; ls >= bottom; ls -= 2) lines.push(ls);
  } else if (h > 8) {
    const top = h % 2 === 0 ? h : h + 1;
    for (let ls = 10; ls <= top; ls += 2) lines.push(ls);
  }
  return lines;
}

function renderNotation(rootName, tones, toneIdx, toneColors, styles) {
  const svg = document.getElementById("staff");
  svg.innerHTML = "";

  const spacing = 65;
  const staffX1 = NOTES_X0 + 60 + Math.max(0, tones.length - 1) * spacing;
  svg.setAttribute("viewBox", `0 0 ${staffX1 + 40} 280`);

  for (let i = 0; i < 5; i++) {
    const y = STAFF_TOP_Y + i * STAFF_LINE_SPACING;
    svg.appendChild(el("line", { x1: STAFF_LINES_X0, y1: y, x2: staffX1, y2: y, stroke: "var(--ink)", "stroke-width": 2 }));
  }
  svg.appendChild(el("text", {
    x: STAFF_LINES_X0 + 8, y: STAFF_TOP_Y + 3.3 * STAFF_LINE_SPACING, "font-size": 90, fill: "var(--ink)",
  })).textContent = "𝄞"; // treble clef, sitting on the staff lines

  tones.forEach((tone, i) => {
    const x = NOTES_X0 + i * spacing;
    const spelled = spellDegree(rootName, tone.interval, tone.letterStep);
    const octave = 4 + spelled.octaveBump;
    const step = octave * 7 + LETTERS.indexOf(spelled.letter);
    const halfSpaces = step - E4_STEP;
    const y = staffY(halfSpaces);
    const st = styles && styles[i];
    const color = st ? st.fill : toneColor(toneIdx, i, toneColors);

    for (const ls of ledgerLinesFor(halfSpaces)) {
      const ly = staffY(ls);
      svg.appendChild(el("line", { x1: x - 16, y1: ly, x2: x + 16, y2: ly, stroke: "var(--ink)", "stroke-width": 2 }));
    }

    const symbol = accidentalSymbolFor(spelled.acc);
    if (symbol) {
      svg.appendChild(el("text", {
        x: x - 22, y: y + 7, "text-anchor": "middle", "font-size": 22, fill: st ? st.mark : color,
      })).textContent = symbol;
    }

    const head = { cx: x, cy: y, rx: 13, ry: 10, fill: st ? stateFill(svg, st.fill) : color, "data-pc": toneIdx[i], "data-note-offset": tone.interval };
    if (st && st.ring) { head.stroke = st.ring; head["stroke-width"] = st.ringWidth; }
    svg.appendChild(el("ellipse", head));
    // Bare letter only — the accidental is already conveyed by the symbol
    // to the left, same as real notation; showing it twice was redundant.
    svg.appendChild(el("text", {
      x, y: y + 4, "text-anchor": "middle", "font-size": 12,
      "font-weight": 700, fill: st ? st.text : "#fff", ...(st ? STATE_LABEL_EDGE : {}),
    })).textContent = spelled.letter;
  });
}

// ---------- Notation blocks (Progressions' "Melody:"/percussion voices) ----------
// A self-contained figure per block (see songs.js's parseSongSections
// comment) — real rhythm this time, unlike the chord/scale Notation view
// above. Individual flags rather than full beam-grouping across a beat is
// a deliberate simplification (see [[project_lyre_app]]) that keeps this
// small; likewise no bass-clef support (everything's treble, including a
// low counter-melody voice, which just picks up extra ledger lines).

// A chord-symbol event's pitches, spelled the same way the Chords page's
// own Notation tab does — rooted at octave 4 by default.
function chordSymbolPitches(root, chord) {
  const built = buildChord(chord);
  return built.tones.map(t => {
    const spelled = spellDegree(root, t.interval, t.letterStep);
    return { letter: spelled.letter, acc: spelled.acc, octave: 4 + spelled.octaveBump };
  });
}

// What a chord-label event reads as above the staff ("N.C." for no chord).
function chordLabelText(cs) {
  return cs.nc ? "N.C." : `${cs.root}${buildChord(cs.chord).symbol}`;
}

function eventPitches(ev) {
  if (ev.chordSymbol && ev.chordSymbol.nc) return null; // N.C.: silent
  if (ev.chordSymbol) return chordSymbolPitches(ev.chordSymbol.root, ev.chordSymbol.chord);
  return ev.pitches || null; // null for a rest
}

function halfSpacesForPitch(letter, octave) {
  return octave * 7 + LETTERS.indexOf(letter) - E4_STEP;
}

// Key signature (see songs.js's parseKeySignature): `sig.accidentals` maps a
// letter to +1 (sharp) / -1 (flat); see keySignatureMarks (theory.js) for
// where each accidental is placed.
const KEY_SIG_SPACING = 14;

// ADR 0030: the time signature, as two stacked numbers just after the key
// signature (drawn at the start of every system, like the clef). A notation
// block has one meter, so it never changes inside a block; a 4/4 block shows
// 4 over 4 like any score. `topY` is the staff's top line (or the percussion
// line, with `perc` true: the numbers then sit above and below it).
function timeSignatureWidth(meter) {
  const m = asMeter(meter);
  return 12 + 15 * Math.max(String(m.beats).length, String(m.unit).length);
}
function drawTimeSignature(svg, x, topY, meter, perc) {
  const m = asMeter(meter);
  const w = timeSignatureWidth(m) - 12, cx = x + 6 + w / 2;
  const size = perc ? 22 : 34;
  const topBase = perc ? topY - 4 : topY + 2 * STAFF_LINE_SPACING - 3;
  const botBase = perc ? topY + 20 : topY + 4 * STAFF_LINE_SPACING - 3;
  for (const [txt, y] of [[String(m.beats), topBase], [String(m.unit), botBase]]) {
    svg.appendChild(el("text", { class: "time-sig", x: cx, y, "text-anchor": "middle", "font-size": size, "font-weight": 700, fill: "var(--ink)" })).textContent = txt;
  }
}
function keySignatureWidth(sig) {
  const n = sig && sig.accidentals ? Object.keys(sig.accidentals).length : 0;
  return n ? n * KEY_SIG_SPACING + 10 : 0;
}

// The accidental (+1/0/-1) a key signature already implies for a LETTER
// (any octave) — e.g. Cm (B/E/A flatted) implies -1 for "B". Used so a note
// matching its key signature doesn't redundantly show its own accidental
// too, same as traditional notation.
function keySignatureAccFor(letter, sig) {
  return (sig && sig.accidentals && sig.accidentals[letter]) || 0;
}

// Accidentals are drawn as paths, not text glyphs: a glyph's vertical
// position depends on the system font's metrics, which made the sharps sit
// half a glyph too high. Each is centred on (cx, cy) -- the staff line or
// space of its note -- like engraved music: a sharp's loop centre and a
// natural's middle on it, a flat's bowl centred on it with the stem above.
// `k` scales it (1 = key-signature size).
function drawAccidental(svg, kind, cx, cy, k) {
  const g = el("g", { transform: `translate(${cx} ${cy}) scale(${k})`, fill: "none", stroke: "var(--ink)", "stroke-linecap": "butt" });
  const path = (d, w) => g.appendChild(el("path", { d, "stroke-width": w }));
  if (kind === "flat") {
    path("M-3 -21 V8", 1.8); // stem
    path("M-3 8 C 6 3 9 -2 5 -5 C 2 -7 -2 -5 -3 -2", 2); // bowl, spans about cy-6..cy+8
  } else if (kind === "natural") {
    path("M-4 -15 V6 M4 -6 V15", 1.8); // stems
    path("M-4 -3 L4 -6 M-4 6 L4 3", 3.2); // bars
  } else { // sharp
    path("M-3.5 -14 V16 M3.5 -16 V14", 1.8); // stems
    path("M-7 -3 L7 -7 M-7 7 L7 3", 3.4); // bars
  }
  svg.appendChild(g);
}

const ACC_KIND = { "♭": "flat", "♮": "natural", "♯": "sharp" };

function renderKeySignature(svg, x0, topY, sig) {
  const acc = sig && sig.accidentals ? sig.accidentals : {};
  const marks = keySignatureMarks(acc);
  let x = x0;
  for (const { letter, symbol, octave } of marks) {
    const halfSpaces = halfSpacesForPitch(letter, octave);
    const y = topY + 4 * STAFF_LINE_SPACING - halfSpaces * (STAFF_LINE_SPACING / 2);
    drawAccidental(svg, ACC_KIND[symbol], x, y, 1);
    x += KEY_SIG_SPACING;
  }
}

// Duration (16th-note units) -> visual note value.
function noteValueFor(durUnits, meterOrBeats) {
  if (durUnits === barUnits(meterOrBeats)) return { open: true, stem: false, flags: 0, dot: false };
  return {
    12: { open: true, stem: true, flags: 0, dot: true },
    8: { open: true, stem: true, flags: 0, dot: false },
    6: { open: false, stem: true, flags: 0, dot: true },
    4: { open: false, stem: true, flags: 0, dot: false },
    3: { open: false, stem: true, flags: 1, dot: true },
    2: { open: false, stem: true, flags: 1, dot: false },
    1: { open: false, stem: true, flags: 2, dot: false },
  }[durUnits] || { open: false, stem: true, flags: 0, dot: false };
}

const NOTATION_UNIT_WIDTH = 9; // px per 16th-note unit
const NOTATION_HEAD_RX = 11, NOTATION_HEAD_RY = 9;

// A real traced FILLED-notehead glyph (not a plain ellipse) — CC0, from
// the same Jeramee Sikorski music-vectors set as the rest glyphs, this
// one derived from "Notes 4 Quarter" by dropping its stem: the original
// is one fused notehead+stem outline (`m 2426,865 c 8,771 ... z`), so the
// long near-vertical stem segment at the very start (and its mirror
// closing the path back up to the start point) are cut, and the path is
// re-started where the stem meets the notehead's own curve instead —
// the closing "z" then draws one short straight edge across where the
// stem used to attach, barely visible at notehead size. Natural bounding
// box 721x629 (a genuine slightly-slanted oval, not a true ellipse),
// centered at (2067.5, 2814.5) in its own coordinates — only used for the
// FILLED case (quarter/8th/16th); half/whole notes still use a plain
// hollow ellipse below, since there's no traced open-notehead glyph.
const NOTEHEAD_PATH = "m 2428,2712 c -6,95 -26,109 -63,165 -36,55 -85,106 -143,148 -58,43 -120,75 -184,94 -64,19 -123,22 -176,10 -53,-11 -94,-34 -122,-72 -29,-37 -39,-85 -33,-138 4,-53 26,-109 62,-165 37,-55 84,-107 142,-150 58,-42 121,-74 185,-92 63,-19 124,-22 176,-12 27,7 11,0 90,42 z";

function drawNotehead(svg, x, y, value) {
  if (value.open) {
    svg.appendChild(el("ellipse", {
      cx: x, cy: y, rx: NOTATION_HEAD_RX, ry: NOTATION_HEAD_RY,
      fill: "none", stroke: "var(--ink)", "stroke-width": 2,
      transform: `rotate(-20 ${x} ${y})`,
    }));
  } else {
    const sx = (NOTATION_HEAD_RX * 2) / 721, sy = (NOTATION_HEAD_RY * 2) / 629;
    svg.appendChild(el("path", {
      d: NOTEHEAD_PATH, fill: "var(--ink)",
      transform: `translate(${x} ${y}) scale(${sx} ${sy}) translate(-2067.5 -2814.5)`,
    }));
  }
  if (value.dot) svg.appendChild(el("circle", { cx: x + NOTATION_HEAD_RX + 5, cy: y, r: 2, fill: "var(--ink)" }));
}

// Real traced rest glyphs (not hand-approximated shapes) — CC0, from
// Jeramee Sikorski's music-vectors set (publicdomainvectors.org /
// freesvg.org). Each is given as its raw path `d` plus its own natural
// bounding-box CENTER (in the path's own untransformed coordinates —
// each source file additionally wraps its path in a group transform of
// its own, which is irrelevant here since only the bare `d` is used, not
// that wrapper), so drawRest below can recenter/scale/reposition it to
// sit at whatever (x, midY) a given rest needs via one shared formula:
// translate(x, y) scale(REST_GLYPH_SCALE) translate(-center).
const REST_GLYPH_SCALE = 39 / 2879; // quarter rest's natural height (2879) mapped to ~39 units tall
const REST_GLYPHS = {
  whole: { center: [1941.5, 2553], d: "m 1081,2394 v -142 h 1720 v 142 h -333 v 459 H 1413 v -459 z" },
  half: { center: [1941.5, 2552], d: "m 1081,2710 v 142 H 2801 V 2710 H 2468 V 2251 H 1413 v 459 z" },
  quarter: { center: [2061, 1814.5], d: "m 2467,1086 4,66 c 0,0 -235,354 -307,552 -24,66 -44,137 -41,208 3,79 30,156 62,228 114,176 369,564 369,564 0,0 -181,-64 -274,-83 -34,-7 -69,-15 -103,-12 -37,3 -76,14 -108,33 -53,28 -113,62 -154,195 -9,31 -7,64 -4,96 3,30 12,59 21,87 11,36 24,71 41,104 20,39 100,79 71,112 -42,48 -109,-24 -174,-79 -51,-33 -97,-75 -137,-121 -60,-70 -119,-145 -150,-232 -12,-60 -17,-77 -16,-149 7,-95 -1,-118 20,-171 19,-48 50,-95 92,-124 39,-27 91,-27 137,-37 70,-15 211,-34 211,-34 l -132,-207 c 0,0 -143,-168 -200,-307 -13,-29 -18,-34 -32,-95 -3,-38 -10,-34 -1,-100 11,-64 27,-80 46,-117 36,-71 128,-203 128,-203 0,0 121,-214 150,-332 10,-42 12,-86 8,-129 -5,-48 -37,-141 -37,-141 l -95,-264 41,-18 z" },
  eighth: { center: [1207.5, 1975.5], d: "m 1881,706 c 162,3 158,7 158,7 l -785,2590 h -158 l 616,-2024 c 0,0 -49,46 -77,65 -54,38 -113,70 -173,97 -61,27 -124,50 -189,65 -77,18 -156,29 -235,31 -73,2 -147,0 -219,-16 -72,-13 -145,-24 -258,-96 -49,-31 -111,-100 -142,-165 -37,-82 -50,-177 -42,-266 6,-61 27,-122 61,-173 35,-52 84,-97 139,-127 50,-28 108,-42 165,-46 41,-3 83,5 123,15 48,12 87,32 128,60 25,18 54,38 72,63 21,29 40,60 54,93 13,29 22,60 27,92 6,38 3,77 0,116 -3,36 -15,71 -30,104 -18,38 -41,66 -70,96 -26,28 -81,81 -81,81 l 70,25 156,-20 163,-52 153,-72 169,-127 92,-107 98,-232 z" },
  sixteenth: { center: [1609.5, 1958], d: "m 2542,586 -131,5 c 0,0 -76,239 -153,335 -44,55 -169,127 -169,127 l -153,72 -163,52 c 0,0 -104,25 -156,20 -24,-3 -70,-25 -70,-25 27,-27 55,-53 81,-81 29,-30 52,-58 70,-96 15,-33 27,-68 30,-104 3,-39 6,-78 0,-116 -5,-32 -14,-63 -27,-92 -14,-33 -33,-64 -54,-93 -18,-25 -47,-45 -72,-63 -41,-28 -80,-48 -128,-60 -40,-10 -82,-18 -123,-15 -57,4 -115,18 -165,46 -55,30 -104,75 -139,127 -34,51 -55,112 -61,173 -8,89 5,184 42,266 31,65 93,134 142,165 113,72 186,83 258,96 72,16 146,18 219,16 79,-2 158,-13 235,-31 65,-15 128,-38 189,-65 60,-27 138,-77 192,-115 28,-19 -161,628 -161,628 l -98,102 -169,127 -153,72 -163,52 c 0,0 -104,25 -156,20 -24,-3 -70,-25 -70,-25 27,-27 55,-53 81,-81 29,-30 52,-58 70,-96 15,-33 27,-68 30,-104 3,-39 6,-78 0,-116 -5,-32 -14,-63 -27,-92 -14,-33 -33,-64 -54,-93 -18,-25 -47,-45 -72,-63 -41,-28 -80,-48 -128,-60 -40,-10 -82,-18 -123,-15 -57,4 -115,18 -165,46 -55,30 -104,75 -139,127 -34,51 -55,112 -61,173 -8,89 4,185 42,266 30,66 93,134 142,165 113,72 186,83 258,96 72,16 146,18 219,16 79,-2 158,-13 235,-31 65,-15 128,-38 189,-65 60,-27 144,-57 198,-95 15,-25 -240,845 -374,1367 91,14 86,17 155,7 141,-429 653,-2286 800,-2872 z" },
};

function drawRestGlyph(svg, name, x, y) {
  const g = REST_GLYPHS[name];
  svg.appendChild(el("path", {
    d: g.d, fill: "var(--ink)",
    transform: `translate(${x} ${y}) scale(${REST_GLYPH_SCALE}) translate(${-g.center[0]} ${-g.center[1]})`,
  }));
}

// A rest, shaped by duration the same way a notehead is, using the real
// traced glyphs above. `midY` is the staff's own middle line, the shared
// reference point rests hang from/sit on/center around.
function drawRest(svg, x, midY, value) {
  if (!value.stem && value.open) {
    drawRestGlyph(svg, "whole", x, midY - 15); // hangs below the line just above middle
  } else if (value.open) {
    drawRestGlyph(svg, "half", x, midY - 3); // sits on top of the middle line
  } else if (value.flags === 0) {
    drawRestGlyph(svg, "quarter", x, midY);
  } else {
    drawRestGlyph(svg, value.flags === 1 ? "eighth" : "sixteenth", x, midY);
  }
  if (value.dot) svg.appendChild(el("circle", { cx: x + 14, cy: midY, r: 2, fill: "var(--ink)" }));
}

// yTop/yBottom: the extreme noteheads' y (equal for a single note). Stem
// anchors at whichever end its direction starts from and extends a fixed
// length beyond the other end, with individual flags for 8th/16ths.
function drawStem(svg, x, yTop, yBottom, stemUp, value) {
  if (!value.stem) return;
  const stemLen = 40;
  const stemX = stemUp ? x + NOTATION_HEAD_RX : x - NOTATION_HEAD_RX;
  const anchorY = stemUp ? yBottom : yTop;
  const endY = stemUp ? yTop - stemLen : yBottom + stemLen;
  svg.appendChild(el("line", { x1: stemX, y1: anchorY, x2: stemX, y2: endY, stroke: "var(--ink)", "stroke-width": 3 }));
  // A short, perfectly horizontal, filled rectangle per flag (1 = 8th, 2 =
  // 16th) — a real beam stub's actual shape (sharp square ends), not a
  // thick rounded-cap line. Thick enough to read as clearly bolder than a
  // barline (stroke-width 1.5-4) at a glance. Not connected to a
  // neighboring note (no beam-grouping — see project notes).
  const beamLen = 17, beamThick = 9;
  for (let f = 0; f < value.flags; f++) {
    const fy = endY + (stemUp ? 1 : -1) * f * 12;
    svg.appendChild(el("rect", {
      x: stemX, y: fy - beamThick / 2, width: beamLen, height: beamThick, fill: "var(--ink)",
    }));
  }
}

// Time-proportional x for each of `positions` (16th-units, need not be
// sorted/unique) — EXCEPT never closer together than `minGap`, so a dense,
// dash-chained passage (several chord-brackets landing 1-3 sixteenths
// apart) doesn't draw its noteheads on top of each other. This does mean a
// very dense passage reads a bit more evenly-spaced than its actual
// rhythm — a real simplification, but a much smaller problem than
// overlapping noteheads.
function layoutXs(positions, notesX0, minGap) {
  const xMap = new Map();
  let prevX = null;
  for (const pos of [...new Set(positions)].sort((a, b) => a - b)) {
    let x = notesX0 + pos * NOTATION_UNIT_WIDTH;
    if (prevX !== null) x = Math.max(x, prevX + minGap);
    xMap.set(pos, x);
    prevX = x;
  }
  return xMap;
}

// A barline's x — the MIDPOINT between the last note strictly before it
// and the first note at-or-after it, so it's equally clear of whatever's
// on either side (a note starting exactly on a measure boundary used to
// render right on top of the barline — this is the fix for that). Falls
// back to a fixed offset when there's nothing on one side (the very start
// of the staff, or a block that ends right at a barline).
function barlineX(bp, sortedPositions, xMap, notesX0) {
  let beforeX = null, afterX = null;
  for (const p of sortedPositions) {
    if (p < bp) beforeX = xMap.get(p);
    if (p >= bp && afterX === null) afterX = xMap.get(p);
  }
  if (beforeX === null) beforeX = (afterX ?? notesX0) - 24;
  if (afterX === null) afterX = beforeX + 24;
  return (beforeX + afterX) / 2;
}

// Draws the barline at one bar boundary. `rep` = { opens, closes } from the
// block's repeats (see songs.js buildRepeatSpans): a closing boundary is
// dots + thin + thick, an opening one thick + thin + dots, both for ":|:".
// `dotYs` are where the two dots go (the staff's 2nd/3rd spaces, or either
// side of a percussion line); `times` > 2 adds a "×N" above the closing line.
function drawBarline(svg, x, y1, y2, dotYs, labelY, isStart, rep) {
  // Nudge a repeat barline off the stem/notehead of the note beside it (the
  // plain barline sits at the midpoint between neighbouring notes; the dots
  // need more room on the repeated side). A ":|:" keeps the midpoint.
  if (rep.closes && !rep.opens) x += 9;
  else if (rep.opens && !rep.closes) x -= isStart ? 28 : 9;
  const line = (lx, w) => svg.appendChild(el("line", { x1: lx, y1, x2: lx, y2, stroke: "var(--ink)", "stroke-width": w }));
  const dots = dx => dotYs.forEach(dy => svg.appendChild(el("circle", { cx: dx, cy: dy, r: 2.6, fill: "var(--ink)" })));
  if (rep.closes) { dots(x - 13); line(x - 7, 1.5); line(x, 4); }
  if (rep.opens) { line(x, 4); line(x + 7, 1.5); dots(x + 13); }
  if (!rep.closes && !rep.opens) line(x, isStart ? 4 : 1.5);
  if (rep.closes && rep.closes.times > 2) {
    svg.appendChild(el("text", { x: x - 3, y: labelY, "text-anchor": "end", "font-size": 15, "font-style": "italic", fill: "var(--ink)" })).textContent = `×${rep.closes.times}`;
  }
}
function repeatAtBoundary(repeats, i) {
  return { opens: (repeats || []).some(r => r.from === i), closes: (repeats || []).find(r => r.to === i) };
}

// Bar numbers: one small clickable number above the start of each written bar
// (drawn once per system, not per voice). `nums` = { els: Map(bar -> <g>),
// pick(bar) } from buildNotationBlockEl; `sysTop` is the system's top y, with
// BAR_NUM_ROOM reserved there. See the notation-bar-number rules in style.css.
const BAR_NUM_ROOM = 28;
function drawBarNumbers(svg, barXs, firstBar, sysTop, nums) {
  if (!nums) return;
  barXs.forEach((bx, i) => {
    const bar = firstBar + i;
    const g = el("g", { class: "bar-num", role: "button", tabindex: 0, "aria-label": `Start from bar ${bar}`, "aria-pressed": "false" });
    g.appendChild(el("rect", { class: "bar-num-hit", x: bx - 3, y: sysTop, width: 44, height: 44 })); // invisible tap area, resized by fitBarNumbers
    g.appendChild(el("rect", { x: bx + 1, y: sysTop, width: 38, height: BAR_NUM_ROOM - 2, rx: 4 }));
    g.appendChild(el("path", { class: "bar-num-flag", d: `M${bx + 5} ${sysTop + 8}l7 5.5l-7 5.5z` }));
    g.appendChild(el("text", { x: bx + 28, y: sysTop + 18, "text-anchor": "middle", "font-size": 15 })).textContent = String(bar);
    g._at = { cx: bx + 20, sysTop };
    g.addEventListener("click", () => nums.pick(bar));
    g.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); nums.pick(bar); } });
    svg.appendChild(g);
    nums.els.set(bar, g);
  });
}

// The svg is scaled down on a narrow screen (global `svg {max-width: 100%}`),
// which would shrink the numbers and their tap areas with it: keep the digits
// near 11px and the tap area at 44px on screen by sizing them in svg units.
function fitBarNumbers(svg, viewWidth, nums) {
  if (typeof ResizeObserver === "undefined") return;
  new ResizeObserver(() => {
    const w = svg.getBoundingClientRect().width;
    if (!w) return;
    const scale = w / viewWidth;
    const k = Math.min(1.6, Math.max(1, 11 / (15 * scale)));
    const hit = Math.max(44, 44 / scale);
    nums.els.forEach(g => {
      const { cx, sysTop } = g._at;
      const text = g.querySelector("text");
      text.setAttribute("font-size", 15 * k);
      text.setAttribute("y", sysTop + 13 + 5 * k);
      const r = g.querySelector(".bar-num-hit");
      r.setAttribute("x", cx - hit / 2); r.setAttribute("y", sysTop);
      r.setAttribute("width", hit); r.setAttribute("height", hit);
    });
  }).observe(svg);
}

// Shared staff/clef/key-signature/barline scaffolding for a block's
// combined content — `noteVoices` (each rendered with its own rhythm, but
// see stem-direction below) and `chordVoices` (pure chord-symbol voices,
// always rendered as name labels above the staff, never spelled out — see
// buildNotationBlockEl for how a block's voices get split into these two
// groups). Two or more note-voices share one staff the way real multi-
// voice notation does: the first keeps stems up, every other one stems
// down, so overlapping lines stay visually distinguishable — a single
// note-voice instead falls back to the usual per-note pitch-based stem
// direction. Returns the x just past the last note.
function renderCombinedStaff(svg, noteVoices, chordVoices, meterOrBeats, cfg) {
  const beatsPerMeasure = asMeter(meterOrBeats), barLen = barUnits(beatsPerMeasure);
  const allEvents = [...noteVoices.flat(), ...chordVoices.flat()];
  const endPos = Math.max(...allEvents.map(ev => ev.pos + ev.dur));
  const totalMeasures = Math.ceil(endPos / barLen);
  const barPositions = [0];
  for (let m = 1; m <= totalMeasures; m++) {
    const bp = m * barLen;
    if (bp <= endPos) barPositions.push(bp);
  }

  const minGap = 46;
  const xMap = layoutXs(allEvents.map(ev => ev.pos), cfg.notesX0, minGap);
  const sortedPositions = [...xMap.keys()].sort((a, b) => a - b);
  const x1 = Math.max(...xMap.values(), cfg.notesX0) + 40;

  for (let i = 0; i < 5; i++) {
    const y = cfg.topY + i * STAFF_LINE_SPACING;
    svg.appendChild(el("line", { x1: cfg.x0, y1: y, x2: x1, y2: y, stroke: "var(--ink)", "stroke-width": 2 }));
  }
  if (cfg.drawClef) {
    svg.appendChild(el("text", { x: cfg.x0 + 8, y: cfg.topY + 3.3 * STAFF_LINE_SPACING, "font-size": 118, fill: "var(--ink)" })).textContent = "𝄞";
  }
  if (cfg.keySignature) {
    renderKeySignature(svg, cfg.keySigX0, cfg.topY, cfg.keySignature);
  }
  if (cfg.timeSigX0 !== undefined) drawTimeSignature(svg, cfg.timeSigX0, cfg.topY, beatsPerMeasure, false);

  const staffBottom = cfg.topY + 4 * STAFF_LINE_SPACING;
  const barXs = [];
  barPositions.forEach((bp, i) => {
    const bx = barlineX(bp, sortedPositions, xMap, cfg.notesX0);
    if (bp < endPos) barXs.push(bx);
    const dotYs = [cfg.topY + 1.5 * STAFF_LINE_SPACING, cfg.topY + 2.5 * STAFF_LINE_SPACING];
    drawBarline(svg, bx, cfg.topY, staffBottom, dotYs, cfg.topY - 12, bp === 0, repeatAtBoundary(cfg.repeats, i));
  });

  drawBarNumbers(svg, barXs, cfg.firstBar, cfg.sysTop, cfg.barNums);

  chordVoices.forEach(events => {
    events.forEach(ev => {
      svg.appendChild(el("text", {
        x: xMap.get(ev.pos), y: cfg.topY - 10, "text-anchor": "middle", "font-size": CHORD_LABEL_FONT_SIZE, "font-weight": 700, fill: "var(--ink)",
      })).textContent = chordLabelText(ev.chordSymbol);
    });
  });

  noteVoices.forEach((events, vi) => {
    const forcedStemUp = noteVoices.length > 1 ? vi === 0 : null;
    for (const ev of events) {
      const x = xMap.get(ev.pos);
      const value = noteValueFor(ev.dur, beatsPerMeasure);

      if (!ev.pitches && !ev.chordSymbol) { // a rest
        drawRest(svg, x, cfg.topY + 2 * STAFF_LINE_SPACING, value);
        continue;
      }

      // A chord symbol mixed into an otherwise-melodic voice — labeled
      // above the staff (same "root+symbol" text the chord leadsheet
      // itself uses) rather than spelled out, since mixing spelled chords
      // in with real melody notes reads as clutter.
      if (ev.chordSymbol) {
        svg.appendChild(el("text", {
          x, y: cfg.topY - 10, "text-anchor": "middle", "font-size": CHORD_LABEL_FONT_SIZE, "font-weight": 700, fill: "var(--ink)",
        })).textContent = chordLabelText(ev.chordSymbol);
        continue;
      }

      const pitches = eventPitches(ev);
      const placed = pitches.map(p => ({ ...p, halfSpaces: halfSpacesForPitch(p.letter, p.octave) }))
        .sort((a, b) => a.halfSpaces - b.halfSpaces);

      // Simple second-collision offset: alternate side when two adjacent
      // noteheads (by pitch) are only a staff-step apart.
      let offsetSide = 1;
      placed.forEach((p, idx) => {
        p.dx = 0;
        if (idx > 0 && Math.abs(p.halfSpaces - placed[idx - 1].halfSpaces) === 1) {
          p.dx = offsetSide * (NOTATION_HEAD_RX * 2 - 1);
          offsetSide = -offsetSide;
        } else {
          offsetSide = 1;
        }
      });

      const allLedgers = new Set();
      placed.forEach(p => ledgerLinesFor(p.halfSpaces).forEach(l => allLedgers.add(l)));
      for (const ls of allLedgers) {
        const ly = cfg.topY + 4 * STAFF_LINE_SPACING - ls * (STAFF_LINE_SPACING / 2);
        svg.appendChild(el("line", { x1: x - 16, y1: ly, x2: x + 16, y2: ly, stroke: "var(--ink)", "stroke-width": 2 }));
      }

      placed.forEach(p => {
        p.y = cfg.topY + 4 * STAFF_LINE_SPACING - p.halfSpaces * (STAFF_LINE_SPACING / 2);
        // Only show an accidental when it differs from what the key
        // signature already implies for this letter — a natural sign when
        // the signature flats/sharps it but this note isn't, the actual
        // symbol for anything else, nothing when they already match.
        const impliedAcc = keySignatureAccFor(p.letter, cfg.keySignature);
        const symbol = p.acc === impliedAcc ? "" : (p.acc === 0 ? "♮" : accidentalSymbolFor(p.acc));
        if (symbol) {
          if (ACC_KIND[symbol]) drawAccidental(svg, ACC_KIND[symbol], x + p.dx - 20, p.y, 0.62);
          else svg.appendChild(el("text", { x: x + p.dx - 20, y: p.y + 6, "text-anchor": "middle", "font-size": 26, fill: "var(--ink)" })).textContent = symbol;
        }
        drawNotehead(svg, x + p.dx, p.y, value);
      });

      const stemUp = forcedStemUp !== null ? forcedStemUp : placed[0].halfSpaces < 4; // below/at the middle line -> stem up
      drawStem(svg, x, placed[placed.length - 1].y, placed[0].y, stemUp, value);
    }
  });

  return x1;
}

// A percussion block's voice(s) — 1 or 2 (see songs.js), sharing a single
// line instead of a 5-line staff, with `percussionOffset` placing this
// voice's hits on it (0), above it (-1), or below it (+1). No chord
// labels/key signature/clef — percussion hits carry no pitch at all.
function renderPercussionVoice(svg, events, meterOrBeats, cfg) {
  const beatsPerMeasure = asMeter(meterOrBeats), barLen = barUnits(beatsPerMeasure);
  const endPos = Math.max(...events.map(ev => ev.pos + ev.dur));
  const totalMeasures = Math.ceil(endPos / barLen);
  const barPositions = [0];
  for (let m = 1; m <= totalMeasures; m++) {
    const bp = m * barLen;
    if (bp <= endPos) barPositions.push(bp);
  }

  const xMap = layoutXs(events.map(ev => ev.pos), cfg.notesX0, 32);
  const sortedPositions = [...xMap.keys()].sort((a, b) => a - b);
  const x1 = Math.max(...xMap.values(), cfg.notesX0) + 40;

  svg.appendChild(el("line", { x1: cfg.x0, y1: cfg.topY, x2: x1, y2: cfg.topY, stroke: "var(--ink)", "stroke-width": 2 }));
  if (cfg.timeSigX0 !== undefined) drawTimeSignature(svg, cfg.timeSigX0, cfg.topY, beatsPerMeasure, true);
  const barXs = [];
  barPositions.forEach((bp, i) => {
    const bx = barlineX(bp, sortedPositions, xMap, cfg.notesX0);
    if (bp < endPos) barXs.push(bx);
    drawBarline(svg, bx, cfg.topY - 16, cfg.topY + 16, [cfg.topY - 7, cfg.topY + 7], cfg.topY - 20, bp === 0, repeatAtBoundary(cfg.repeats, i));
  });

  drawBarNumbers(svg, barXs, cfg.firstBar, cfg.sysTop, cfg.barNums);

  for (const ev of events) {
    const x = xMap.get(ev.pos);
    const value = noteValueFor(ev.dur, beatsPerMeasure);
    const y = cfg.topY + cfg.percussionOffset * 16;
    if (!ev.hit) { // a rest — filled in by fillGapsAndCompleteMeasure (see songs.js)
      drawRest(svg, x, y, value);
      continue;
    }
    drawNotehead(svg, x, y, value);
    drawStem(svg, x, y, y, cfg.percussionOffset <= 0, value);
  }

  return x1;
}

// Builds one notation block's whole DOM subtree — title, its own Play
// button (independent of the song's main playback engine — see
// [[project_lyre_app]]), and an svg with every voice stacked.
// A voice's pitch range in half-spaces from E4 (the staff's own bottom
// line=0, top line=8) — used to reserve enough room for THIS voice's own
// ledger lines before starting the next voice, instead of a fixed gap that
// a low counter-melody (lots of ledger lines below the staff) would
// overlap into.
function voiceHalfSpacesRange(events) {
  let min = 0, max = 8;
  events.forEach(ev => {
    (eventPitches(ev) || []).forEach(p => {
      const hs = halfSpacesForPitch(p.letter, p.octave);
      min = Math.min(min, hs);
      max = Math.max(max, hs);
    });
  });
  return { min, max };
}

// Chord labels are drawn at (staff top - 10) in a CHORD_LABEL_FONT_SIZE font;
// reserve room for the glyph height above that baseline.
const CHORD_LABEL_FONT_SIZE = 20;
const CHORD_LABEL_HEADROOM = 10 + Math.ceil(CHORD_LABEL_FONT_SIZE * 0.8);

// `songMeter` is the song's header meter (or a plain beat count); the block's
// own meter (a -[Time] line, ADR 0030) wins for drawing and playing it.
function buildNotationBlockEl(block, songMeter, getBpm, wrapBars = 0, headerBpm = null) {
  const headerMeter = asMeter(songMeter);
  const beatsPerMeasure = block.meter ? asMeter(block.meter) : headerMeter;
  const wrap = document.createElement("div");
  wrap.className = "notation-block";

  const header = document.createElement("div");
  header.className = "notation-block-header";
  const title = document.createElement("span");
  title.className = "notation-block-title";
  title.textContent = block.name || "Notation";
  const playBtn = document.createElement("button");
  playBtn.type = "button";
  playBtn.className = "notation-block-play";
  setNotationPlayBtn(playBtn, block, false);
  // A block with chord symbols gets a notes-only / notes+chords toggle
  // (default notes+chords — how playback always worked). Remembered per
  // block name so a transpose re-render doesn't reset it.
  const hasChords = block.voices.some(events => events.some(ev => ev.chordSymbol));
  const blockKey = block.name || "";
  const chordsBtn = hasChords ? document.createElement("button") : null;
  if (chordsBtn) {
    chordsBtn.type = "button";
    chordsBtn.className = "notation-block-chords";
    const paint = () => {
      const on = !notationChordsOff.has(blockKey);
      chordsBtn.textContent = on ? "♪ + chords" : "♪ only";
      chordsBtn.setAttribute("aria-pressed", String(on));
      chordsBtn.title = on ? "Playing notes and chords — click for notes only" : "Playing notes only — click to add the chords";
    };
    paint();
    chordsBtn.addEventListener("click", () => {
      if (notationChordsOff.has(blockKey)) notationChordsOff.delete(blockKey); else notationChordsOff.add(blockKey);
      paint();
    });
  }
  // Bar numbers: clicking one sets (or, clicking it again, clears) this
  // block's start point; the next Play starts from that bar. Held per block
  // object, not persisted. Highlighting follows playback via `onBar`.
  const nums = { els: new Map(), pick: null };
  const paintBars = playingBar => nums.els.forEach((g, bar) => {
    const start = notationStartBars.get(block) === bar;
    g.classList.toggle("start", start);
    g.setAttribute("aria-pressed", String(start));
    g.classList.toggle("playing", playingBar === bar);
  });
  let litBar = null;
  const onBar = bar => { litBar = bar; paintBars(bar); };
  nums.pick = bar => {
    if (notationStartBars.get(block) === bar) notationStartBars.delete(block); else notationStartBars.set(block, bar);
    paintBars(litBar);
  };
  playBtn.addEventListener("click", () => {
    if (notationPlayback && notationPlayback.btn === playBtn) { stopNotationPlayback(); return; }
    playNotationBlock(block, beatsPerMeasure, blockBpm(block, headerMeter, beatsPerMeasure, getBpm(), headerBpm), !notationChordsOff.has(blockKey), playBtn, notationStartBars.get(block) || null, onBar);
  });
  header.append(title, playBtn);
  if (chordsBtn) header.appendChild(chordsBtn);
  wrap.appendChild(header);

  const svg = el("svg", {});
  const topPad = 20;
  let maxX = 0, totalHeight;
  // Wrap: each system of `wrapBars` bars is drawn one below the other (clef
  // and key signature repeat per system); playback still uses block.voices.
  const systems = splitVoicesIntoSystems(block.voices, beatsPerMeasure, wrapBars);

  // Repeat signs follow their bars: each system gets the repeats re-based to
  // its own first bar. A repeat opening at a system's first bar needs room
  // before that system's first note.
  const sysRepeats = si => repeatsForSystemIndex(block.repeats, si, wrapBars);
  const roomFor = reps => reps.some(r => r.from === 0) ? 30 : 0;
  if (block.percussion) {
    // Room above the line for the number row plus up-stems/flags, which would otherwise cross the numbers.
    const percTop = BAR_NUM_ROOM + 40;
    const timeSigW = timeSignatureWidth(beatsPerMeasure) + 14;
    const sysHeight = percTop + 60;
    systems.forEach((sysVoices, si) => {
      const repeats = sysRepeats(si);
      const firstVoice = sysVoices.findIndex(events => events.length);
      sysVoices.forEach((events, i) => {
        if (!events.length) return;
        const cfg = {
          topY: si * sysHeight + percTop, x0: STAFF_LINES_X0, timeSigX0: STAFF_LINES_X0 + 10, notesX0: STAFF_LINES_X0 + 20 + timeSigW + roomFor(repeats),
          percussionOffset: sysVoices.length === 1 ? 0 : (i === 0 ? -1 : 1),
          repeats, sysTop: si * sysHeight, firstBar: 1 + si * Math.max(wrapBars, 0),
          barNums: i === firstVoice ? nums : null, // one number row per system, not per voice
        };
        maxX = Math.max(maxX, renderPercussionVoice(svg, events, beatsPerMeasure, cfg));
      });
    });
    totalHeight = systems.length * sysHeight;
  } else {
    // A voice that's ENTIRELY chord symbols is a chord label row, not
    // spelled out onto its own staff; every other voice (even if it also
    // has some chord symbols mixed in — see renderCombinedStaff) shares
    // ONE staff together, real multi-voice notation instead of one staff
    // per voice — see the "combine into a single staff" discussion.
    const isChordVoice = events => events.every(ev => ev.chordSymbol);
    const range = voiceHalfSpacesRange(block.voices.filter(e => !isChordVoice(e)).flat());
    // Chord labels sit above the staff whether they come from an all-chord
    // voice or are mixed into a melodic one, so check every event.
    const hasLabels = block.voices.some(events => events.some(ev => ev.chordSymbol));
    const topOffset = topPad + Math.max(0, range.max - 8) * (STAFF_LINE_SPACING / 2) + (hasLabels ? CHORD_LABEL_HEADROOM : 0) + BAR_NUM_ROOM;
    const keySigWidth = keySignatureWidth(block.keySignature);
    const timeSigW = timeSignatureWidth(beatsPerMeasure) + 22;
    const sysHeight = topOffset + 4 * STAFF_LINE_SPACING + Math.max(0, -range.min) * (STAFF_LINE_SPACING / 2) + 30;
    systems.forEach((sysVoices, si) => {
      const chordVoices = sysVoices.filter((events, i) => isChordVoice(block.voices[i]) && events.length);
      const noteVoices = sysVoices.filter((events, i) => !isChordVoice(block.voices[i]) && events.length);
      const repeats = sysRepeats(si);
      const cfg = {
        topY: si * sysHeight + topOffset, x0: STAFF_LINES_X0, notesX0: STAFF_LINES_X0 + 85 + keySigWidth + timeSigW + roomFor(repeats), drawClef: true,
        keySignature: block.keySignature, keySigX0: STAFF_LINES_X0 + 85, timeSigX0: STAFF_LINES_X0 + 85 + keySigWidth, repeats,
        sysTop: si * sysHeight, firstBar: 1 + si * Math.max(wrapBars, 0), barNums: nums,
      };
      maxX = Math.max(maxX, renderCombinedStaff(svg, noteVoices, chordVoices, beatsPerMeasure, cfg));
    });
    totalHeight = systems.length * sysHeight;
  }

  paintBars(null);
  svg.setAttribute("viewBox", `0 0 ${maxX} ${totalHeight}`);
  svg.setAttribute("width", maxX);
  svg.setAttribute("height", totalHeight);
  // Every block is drawn at the same scale (the page's notation zoom), not squeezed or stretched
  // to its card, so a block with fewer notes is a smaller card.
  svg.style.width = `calc(${maxX}px * var(--notation-zoom, 0.8))`;
  wrap.appendChild(svg);
  fitBarNumbers(svg, maxX, nums);
  return wrap;
}

// A short, high, percussive "tock" for a percussion-block hit (see
// songs.js — a hit event carries `hit: true`, no pitch at all) — a fixed
// clave-ish pitch with a near-instant attack/decay regardless of the
// hit's own written duration, rather than the sustained-tone envelope a
// real pitch gets.
function playClaveHit(ctx, startTime, peakGain) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "square";
  osc.frequency.value = 2500;
  osc.connect(gain);
  gain.connect(ctx.destination);
  gain.gain.setValueAtTime(0, startTime);
  gain.gain.linearRampToValueAtTime(peakGain, startTime + 0.002);
  gain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.07);
  osc.start(startTime);
  osc.stop(startTime + 0.1);
  registerOscillator(osc);
}

// Block names whose "play chords too" toggle is off (see buildNotationBlockEl).
const notationChordsOff = new Set();
// The one notation block currently sounding, if any: { btn, oscs, timer }.
let notationPlayback = null;
// Each block's chosen start bar (1-based), by block object — see buildNotationBlockEl.
const notationStartBars = new WeakMap();

function setNotationPlayBtn(btn, block, playing) {
  btn.textContent = playing ? "■" : "▶";
  btn.title = `${playing ? "Stop" : "Play"} ${block.name || "this"}`;
  btn.classList.toggle("playing", playing);
}

// Cuts off the sounding notation block (only its own oscillators — the
// chord-chart engine's are left alone) and resets its button.
function stopNotationPlayback() {
  if (!notationPlayback) return;
  const { btn, oscs, timer, block, barTimers, onBar } = notationPlayback;
  notationPlayback = null;
  clearTimeout(timer);
  barTimers.forEach(clearTimeout);
  if (onBar) onBar(null);
  const now = getAudioCtx().currentTime;
  oscs.forEach(osc => { try { osc.stop(now); } catch (e) { /* already ended */ } });
  activeOscillators = activeOscillators.filter(o => !oscs.includes(o));
  setNotationPlayBtn(btn, block, false);
}

// ADR 0030: the click's accent for beat index `i` (0-based) of a bar whose group
// starts (1-based beat numbers) are `starts`: true = loudest (beat 1), "group"
// = medium, false = soft. See playClick (progressions.html).
function clickLevel(i, starts) {
  return i === 0 ? true : (starts.includes(i + 1) ? "group" : false);
}

// A notation block's tempo in beats of ITS OWN meter a minute: its -[BPM] if it
// has one, else the song's BPM carried over with the 16th-note speed constant
// (4/4 at 120 into a 7/8 block is 240 eighths a minute).
function blockBpm(block, songMeter, blockMeter, songBpm, headerBpm) {
  // a -[BPM] follows the BPM slider the way the song's own BPM does: scaled by slider / header BPM
  if (block.bpm) return block.bpm * (headerBpm ? songBpm / headerBpm : 1);
  return bpmInMeter(songBpm, songMeter, blockMeter);
}

// Plays every voice of one notation block together — independent of the
// song's own chord/lyric playback engine (a deliberate scope cut: this
// isn't synced to the main Play button's timeline, just its own thing).
// `withChords` false skips the chord-symbol events (notes only). Starting
// one block stops whichever was already playing; `btn` flips to ■ until
// the block ends or is stopped. `startBar` (1-based, as written) starts from
// that bar's first pass (see notationPlayPlan); `onBar(bar)` is called as each
// bar starts sounding and with null when playback ends.
function playNotationBlock(block, meterOrBeats, bpm, withChords = true, btn = null, startBar = null, onBar = null) {
  stopNotationPlayback();
  const ctx = getAudioCtx();
  const beatsPerMeasure = asMeter(meterOrBeats);
  const secPerUnit = secPer16th(bpm, beatsPerMeasure); // `bpm` counts beats of this meter (ADR 0030): a beat = upb units
  const startTime = ctx.currentTime + 0.05;
  const before = new Set(activeOscillators);
  // Repeat signs are expanded here only — the staff draws the block as written.
  const expanded = expandNotationRepeats(block, beatsPerMeasure);
  const plan = notationPlayPlan(block, beatsPerMeasure, startBar);
  const played = { endPos: expanded.endPos - plan.offset, voices: expanded.voices.map(events =>
    events.filter(ev => ev.pos >= plan.offset).map(ev => ({ ...ev, pos: ev.pos - plan.offset }))) };
  played.voices.forEach(events => {
    events.forEach(ev => {
      if (ev.chordSymbol && !withChords) return;
      if (ev.hit) { playClaveHit(ctx, startTime + ev.pos * secPerUnit, 0.2); return; }
      const pitches = eventPitches(ev);
      if (!pitches) return; // rest
      // A chord symbol (spelled out or labeled — see renderCombinedStaff)
      // always sounds as a quarter-note-length hit regardless of its
      // written duration, rather than being held for a whole measure —
      // reads more like a comping stab than an oddly long sustained
      // block chord.
      const dur = (ev.chordSymbol ? 4 : ev.dur) * secPerUnit * 0.9;
      pitches.forEach(p => {
        const freq = 440 * Math.pow(2, (midiFromPitch(p.letter, p.acc, p.octave) - 69) / 12);
        playNotationNote(ctx, freq, startTime + ev.pos * secPerUnit, dur, 0.15);
      });
    });
  });

  const endPos = played.endPos;
  // Same click/toggle as the main chord-chart playback (see playProgression)
  // — reuses playClick and the #metronome checkbox rather than its own.
  if (document.getElementById("metronome").checked) {
    const totalBeats = Math.ceil(endPos / beatsPerMeasure.upb);
    const starts = groupStarts(beatsPerMeasure);
    for (let b = 0; b < totalBeats; b++) {
      playClick(ctx, startTime + b * secPerUnit * beatsPerMeasure.upb, clickLevel(b % beatsPerMeasure.beats, starts));
    }
  }

  if (!btn) return;
  setNotationPlayBtn(btn, block, true);
  notationPlayback = {
    btn, block, onBar,
    barTimers: onBar ? plan.bars.map(({ bar, at }) => setTimeout(() => onBar(bar), (0.05 + at * secPerUnit) * 1000)) : [],
    oscs: activeOscillators.filter(o => !before.has(o)),
    timer: setTimeout(() => stopNotationPlayback(), (0.05 + endPos * secPerUnit + 0.1) * 1000),
  };
}

// Renders every notation block in `container` (a flex row — see style.css),
// or hides it entirely when the song has none.
function renderNotationBlocks(container, notationBlocks, songMeter, getBpm, wrapBars = 0, headerBpm = null) {
  stopNotationPlayback(); // its button is about to be replaced
  container.innerHTML = "";
  if (!notationBlocks || notationBlocks.length === 0) {
    container.classList.add("hidden");
    return;
  }
  container.classList.remove("hidden");
  notationBlocks.forEach(block => container.appendChild(buildNotationBlockEl(block, songMeter, getBpm, wrapBars, headerBpm)));
}

// A standalone lyrics block (see parseSongSections' "every line starts
// with '>'" case) — just its section name and every line, no chord grid.
// Unlike an in-row lyric's "(V1)"/"(V2)" occurrence tagging, every line
// here always shows: there's no chord-row occurrence to tie it to. Each
// line was already split on "|" in songs.js (a line with none is just one
// bar) — rendered here as one boxed bar per entry, bordered the same way
// a chord section's .measure is, so a lyrics-only block lines up visually
// with the rest of the lead sheet even though it has no chords of its own.
function buildLyricsBlockEl(block) {
  const wrap = document.createElement("div");
  wrap.className = "lyrics-block";
  if (block.name) {
    const title = document.createElement("div");
    title.className = "lyrics-block-title";
    title.textContent = block.name;
    wrap.appendChild(title);
  }
  block.lines.forEach(bars => {
    const lineEl = document.createElement("div");
    lineEl.className = "lyrics-block-line";
    bars.forEach(barText => {
      const barEl = document.createElement("span");
      barEl.className = "lyrics-block-bar";
      barEl.textContent = barText;
      lineEl.appendChild(barEl);
    });
    wrap.appendChild(lineEl);
  });
  return wrap;
}

// Renders every lyrics block in `container` (a flex column — see
// style.css), or hides it entirely when the song has none.
function renderLyricsBlocks(container, lyricsBlocks) {
  container.innerHTML = "";
  if (!lyricsBlocks || lyricsBlocks.length === 0) {
    container.classList.add("hidden");
    return;
  }
  container.classList.remove("hidden");
  lyricsBlocks.forEach(block => container.appendChild(buildLyricsBlockEl(block)));
}

// ---------- Circle of fifths with Camelot codes ----------
// The standard wheel, C at the top, fifths clockwise: majors on the outer
// ring, their relative minors inside, each wedge showing the key and its
// Camelot code. Fixed spellings (the Camelot Wheel's own). Display only.
const FIFTHS_MAJORS = ["C", "G", "D", "A", "E", "B", "F\u266F", "D\u266D", "A\u266D", "E\u266D", "B\u266D", "F"];
const FIFTHS_MINORS = ["Am", "Em", "Bm", "F\u266Fm", "C\u266Fm", "G\u266Fm", "E\u266Dm", "B\u266Dm", "Fm", "Cm", "Gm", "Dm"];
const FIFTHS_MAJOR_PCS = [0, 7, 2, 9, 4, 11, 6, 1, 8, 3, 10, 5];

// `code` (e.g. "8A") lights that wedge; null lights none. `onPick(index, ring)`
// (ring "major" | "minor") makes the wedges clickable.
function renderFifths(svg, code, onPick) {
  const cx = 300, cy = 300;
  const pt = (r, deg) => { const t = (deg - 90) * Math.PI / 180; return [cx + r * Math.cos(t), cy + r * Math.sin(t)]; };
  const wedge = (i, r0, r1, name, num, letter) => {
    const ring = letter === "B" ? "major" : "minor";
    const a0 = i * 30 - 15, a1 = i * 30 + 15;
    const [x0o, y0o] = pt(r1, a0), [x1o, y1o] = pt(r1, a1), [x0i, y0i] = pt(r0, a0), [x1i, y1i] = pt(r0, a1);
    const sel = code === num + letter;
    const [lx, ly] = pt((r0 + r1) / 2, i * 30);
    return `<g class="fifths-wedge${sel ? " selected" : ""}" data-index="${i}" data-ring="${ring}" role="button" tabindex="0" aria-label="${name} ${ring}"><path d="M${x0i} ${y0i}L${x0o} ${y0o}A${r1} ${r1} 0 0 1 ${x1o} ${y1o}L${x1i} ${y1i}A${r0} ${r0} 0 0 0 ${x0i} ${y0i}Z"/>` +
      `<text class="fifths-note" x="${lx}" y="${ly - 6}">${name}</text><text class="fifths-code" x="${lx}" y="${ly + 14}">${num}${letter}</text></g>`;
  };
  let out = "";
  for (let i = 0; i < 12; i++) {
    const num = CAMELOT_NUMBER_BY_MAJOR_PC[FIFTHS_MAJOR_PCS[i]];
    out += wedge(i, 190, 285, FIFTHS_MAJORS[i], num, "B") + wedge(i, 90, 190, FIFTHS_MINORS[i], num, "A");
  }
  svg.innerHTML = out;
  if (onPick) {
    svg.querySelectorAll(".fifths-wedge").forEach(g => {
      const pick = () => onPick(Number(g.dataset.index), g.dataset.ring);
      g.addEventListener("click", pick);
      g.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(); } });
    });
  }
}
