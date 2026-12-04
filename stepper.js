// Number box with -/+ buttons that jump through preset values (like Word's
// font-size box). Typing any in-range value is still allowed. Replaces the
// range sliders, which are fiddly on touch.
//   <input type="number" id="bpm" data-presets="60,72,80,...">   (min/max come from the presets)
// The input keeps its id, .value and "input" events, so page code is unchanged.

// Next preset above (dir = 1) or below (dir = -1) the value; stays at the end of the list.
function stepPreset(presets, value, dir) {
  const v = Number(value);
  if (!Number.isFinite(v)) return presets[0];
  if (dir > 0) { const n = presets.find(p => p > v); return n === undefined ? presets[presets.length - 1] : n; }
  for (let i = presets.length - 1; i >= 0; i--) if (presets[i] < v) return presets[i];
  return presets[0];
}

function clampToPresets(presets, value, fallback) {
  const v = Number(value);
  if (value === "" || !Number.isFinite(v)) return fallback;
  return Math.min(presets[presets.length - 1], Math.max(presets[0], v));
}

function makeStepper(input) {
  const presets = input.dataset.presets.split(",").map(Number).sort((a, b) => a - b);
  const min = presets[0], max = presets[presets.length - 1];
  input.type = "number";
  input.min = min; input.max = max;
  input.step = "any";
  input.inputMode = "decimal";
  const wrap = document.createElement("span");
  wrap.className = "stepper";
  const mk = (cls, text, label) => {
    const b = document.createElement("button");
    b.type = "button"; b.className = "stepper-btn " + cls; b.textContent = text;
    b.setAttribute("aria-label", label);
    return b;
  };
  const dec = mk("stepper-dec", "−", "Decrease"), inc = mk("stepper-inc", "+", "Increase");
  input.parentNode.insertBefore(wrap, input);
  wrap.append(dec, input, inc);
  let good = input.value;
  const fire = () => { input.dataset.fromStepper = "1"; input.dispatchEvent(new Event("input", { bubbles: true })); delete input.dataset.fromStepper; };
  const sync = () => { dec.disabled = Number(input.value) <= min; inc.disabled = Number(input.value) >= max; };
  const set = (v) => { input.value = String(v); good = input.value; sync(); fire(); };
  // While typing, only in-range values reach the page (typing "1" on the way to "120" must not set 1 BPM).
  input.addEventListener("input", (e) => {
    if (input.dataset.fromStepper) { sync(); return; }
    const v = Number(input.value);
    if (input.value === "" || !(v >= min && v <= max)) { e.stopImmediatePropagation(); return; }
    good = input.value; sync();
  }, true);
  input.addEventListener("change", () => {
    const v = clampToPresets(presets, input.value, Number(good));
    if (String(v) !== good || String(v) !== input.value) set(v); else sync();
  });
  dec.addEventListener("click", () => set(stepPreset(presets, input.value, -1)));
  inc.addEventListener("click", () => set(stepPreset(presets, input.value, 1)));
  input.addEventListener("keydown", (e) => {
    if (e.key === "ArrowUp" || e.key === "ArrowDown") { e.preventDefault(); set(stepPreset(presets, input.value, e.key === "ArrowUp" ? 1 : -1)); }
  });
  // Page code sets .value directly; keep the buttons' disabled state in step.
  const d = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value");
  Object.defineProperty(input, "value", { get() { return d.get.call(this); }, set(v) { d.set.call(this, v); good = d.get.call(this); sync(); } });
  sync();
}
if (typeof document !== "undefined") document.querySelectorAll("input[data-presets]").forEach(makeStepper);
