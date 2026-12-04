const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const ctx = vm.createContext({});
vm.runInContext(fs.readFileSync(path.join(__dirname, "..", "stepper.js"), "utf8"), ctx);
const { stepPreset, clampToPresets } = vm.runInContext("({ stepPreset, clampToPresets })", ctx);
const P = [60, 72, 80, 90, 100];

test("stepPreset jumps to the next preset above or below", () => {
  assert.equal(stepPreset(P, 80, 1), 90);
  assert.equal(stepPreset(P, 80, -1), 72);
});
test("stepPreset snaps from a typed off-list value", () => {
  assert.equal(stepPreset(P, 85, 1), 90);
  assert.equal(stepPreset(P, 85, -1), 80);
});
test("stepPreset stays at the ends", () => {
  assert.equal(stepPreset(P, 100, 1), 100);
  assert.equal(stepPreset(P, 60, -1), 60);
  assert.equal(stepPreset(P, 500, -1), 100);
});
test("clampToPresets clamps to the list's range and rejects junk", () => {
  assert.equal(clampToPresets(P, 5, 80), 60);
  assert.equal(clampToPresets(P, 999, 80), 100);
  assert.equal(clampToPresets(P, 87, 80), 87);
  assert.equal(clampToPresets(P, "", 80), 80);
});
test("the visible controls are steppers, not range sliders", () => {
  for (const f of ["theory.html", "progressions.html", "setlist.html"]) {
    const t = fs.readFileSync(path.join(__dirname, "..", f), "utf8");
    const ranges = (t.match(/<input type="range"[^>]*>/g) || []).filter(r => !(f === "setlist.html" && /id="beatWidth"/.test(r))); // setlist's is hidden
    assert.deepEqual(ranges, [], f);
  }
});
