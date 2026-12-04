const { test } = require("node:test");
const assert = require("node:assert/strict");
const { loadLyre, plain } = require("./helpers/load-lyre.js");
const {
  chordSymbolToFields, fieldsToChordSymbol, savableChordSymbol, parseChordSetLine, parseChordList, serializeChordSet,
  loadChordSets, storeChordSets, uniqueChordSetName, SEVENTH_OPTIONS, buildChord,
} = loadLyre();

test("a chord set line parses with the chart grammar and normalises the symbols", () => {
  const set = plain(parseChordSetLine("ii-V-I in C: Dm7 G7 Cmaj7"));
  assert.equal(set.name, "ii-V-I in C");
  assert.deepEqual(set.chords, ["D-7", "G7", "CΔ7"]);
  assert.deepEqual(set.skipped, []);
  // Serialising and parsing again gives the same set.
  assert.deepEqual(plain(parseChordSetLine(serializeChordSet(set))).chords, set.chords);
});

test("chords the picker cannot show, or unreadable ones, are skipped and reported", () => {
  const set = plain(parseChordSetLine("Odd: Csus4 Dm7 Cadd9 xyz G7"));
  assert.deepEqual(set.chords, ["D-7", "G7"]);
  assert.deepEqual(set.skipped, ["Csus4", "Cadd9", "xyz"]);
  assert.equal(parseChordSetLine("Nothing: xyz"), null);
  assert.equal(parseChordSetLine("no colon here Dm7"), null);
});

test("picker chords either round-trip through the chart grammar or are refused, never mis-saved", () => {
  let saved = 0, refused = [];
  for (const quality of Object.keys(SEVENTH_OPTIONS)) {
    for (const [k, size] of ["triad", "7th", "9th", "11th", "13th"].entries()) {
      for (const s of SEVENTH_OPTIONS[quality]) {
        for (const alt5 of ["default", "b", "s"]) {
          for (const alt9 of k >= 2 ? ["nat", "b", "s"] : ["omit"]) {
            const f = { chordRoot: "Bb", chordQuality: quality, chordSize: size, chordSeventh: s.key, chordAlt5: alt5, chordAlt9: alt9, chordAlt11: k >= 3 ? "nat" : "omit", chordAlt13: k >= 4 ? "nat" : "omit" };
            const sym = savableChordSymbol(f);
            if (sym) saved++; else refused.push(fieldsToChordSymbol(f));
          }
        }
      }
    }
  }
  assert.ok(saved > 100);
  // The only refusals are the three known unwritable shapes.
  for (const sym of refused) assert.ok(/^Bb[b#]5$/.test(sym) || /-.*\+/.test(sym) || /\+Δ/.test(sym), sym);
});

test("common chords are savable and load back into the picker fields", () => {
  const f = plain(chordSymbolToFields("Bb7b5b9"));
  assert.deepEqual([f.chordRoot, f.chordQuality, f.chordAlt5, f.chordAlt9], ["Bb", "major", "b", "b"]);
  assert.equal(savableChordSymbol(f), "Bb7b5b9");
  for (const sym of ["C", "D-7", "G7", "CΔ7", "Gø7", "F°7", "A9", "Eb13"]) {
    assert.equal(savableChordSymbol(plain(chordSymbolToFields(sym))), sym);
  }
  assert.equal(savableChordSymbol({ chordRoot: "C", chordQuality: "major", chordSize: "triad", chordSeventh: "dominant7", chordAlt5: "b", chordAlt9: "omit", chordAlt11: "omit", chordAlt13: "omit" }), null);
});

test("loadChordSets survives missing, corrupt and partly-bad storage", () => {
  assert.deepEqual(plain(loadChordSets(null)), []);
  assert.deepEqual(plain(loadChordSets("{not json")), []);
  assert.deepEqual(plain(loadChordSets('{"a":1}')), []);
  const good = loadChordSets('[{"name":"A","chords":["D-7","bogus","G7"]},{"name":"A","chords":["C"]},{"chords":["C"]},null]');
  assert.deepEqual(plain(good), [{ name: "A", chords: ["D-7", "G7"] }]);
  assert.deepEqual(plain(loadChordSets(storeChordSets(good))), plain(good));
});

test("uniqueChordSetName avoids clashes", () => {
  assert.equal(uniqueChordSetName([], ""), "Progression");
  assert.equal(uniqueChordSetName([{ name: "Progression" }, { name: "Progression 2" }], "Progression"), "Progression 3");
});

test("the entry box text parses to chords and reports what it skipped", () => {
  const r = plain(parseChordList("Dm7  G7 xyz Cmaj7"));
  assert.deepEqual(r.chords, ["D-7", "G7", "CΔ7"]);
  assert.deepEqual(r.skipped, ["xyz"]);
  assert.deepEqual(plain(parseChordList("")), { chords: [], skipped: [] });
});
