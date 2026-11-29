const { test } = require("node:test");
const assert = require("node:assert/strict");
const { loadLyre } = require("./helpers/load-lyre.js");

const { TIMBRES, TIMBRE_ORDER, timbrePartials, timbreEnvelope, resolveTimbre, defaultTimbreFor } = loadLyre();

test("every listed timbre exists and has partials", () => {
  for (const name of TIMBRE_ORDER) {
    assert.ok(TIMBRES[name], name);
    assert.ok(TIMBRES[name].label && TIMBRES[name].partials.length > 0, name);
  }
});

test("partial amplitudes are normalized to sum 1", () => {
  for (const name of TIMBRE_ORDER) {
    for (const f of [65, 261.63, 1046]) {
      const sum = timbrePartials(name, f, 2, false).reduce((s, p) => s + p.amp, 0);
      assert.ok(Math.abs(sum - 1) < 1e-9, `${name} @${f}: ${sum}`);
    }
  }
});

test("partials above the frequency cap are dropped", () => {
  const high = timbrePartials("piano", 2000, 1, false);
  assert.ok(high.every(p => p.freq <= 9000));
  assert.ok(high.length < TIMBRES.piano.partials.length);
});

test("higher notes decay faster; upper partials decay faster than the fundamental", () => {
  const low = timbrePartials("piano", 130.81, 2, false)[0].tau;
  const high = timbrePartials("piano", 523.25, 2, false)[0].tau;
  assert.ok(high < low);
  const p = timbrePartials("piano", 261.63, 2, false);
  assert.ok(p[p.length - 1].tau < p[0].tau);
});

test("organ fades in chord/scale playback but holds a notation note's length; classic likewise", () => {
  assert.ok(timbrePartials("organ", 261.63, 2, false).every(p => p.tau < 1));
  assert.ok(timbrePartials("organ", 261.63, 2, true).every(p => p.tau === Infinity));
  assert.ok(Math.abs(timbrePartials("classic", 261.63, 2, false)[0].tau - 2 / 9.2) < 1e-9);
  assert.equal(timbrePartials("classic", 261.63, 2, true)[0].tau, Infinity);
});

test("holding a notation note slows the decay", () => {
  const free = timbrePartials("pluck", 261.63, 1, false)[0].tau;
  const held = timbrePartials("pluck", 261.63, 1, true)[0].tau;
  assert.ok(held > free);
});

test("unknown timbre falls back to classic; instruments map to their tone", () => {
  assert.equal(resolveTimbre("nope"), "classic");
  assert.equal(defaultTimbreFor("piano"), "piano");
  assert.equal(defaultTimbreFor("guitar"), "pluck");
  assert.equal(defaultTimbreFor("bass"), "pluckBass");
  assert.equal(defaultTimbreFor("kazoo"), "classic");
});

test("envelope attack/release always fit inside a very short note", () => {
  const e = timbreEnvelope("organ", 0.05);
  assert.ok(e.attack + e.release <= 0.05);
});
