const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

// version.js is DOM-free at load when `document` is undefined.
const ctx = vm.createContext({});
vm.runInContext(fs.readFileSync(path.join(__dirname, "..", "version.js"), "utf8") + "\nthis.f = formatVersionBadge;", ctx);
const f = ctx.f;

const base = { commit: "1581530aaaaaaaa", short: "1581530", date: "2026-11-30T12:03:00", subject: "ADR 0014 accepted", branch: "dev", dirty: false, dirty_files: [] };

test("version badge: clean checkout", () => {
  const b = f(base);
  assert.match(b.text, /^dev · 1581530 · Nov 30 12:03$/);
  assert.ok(b.title.includes("ADR 0014 accepted"));
  assert.equal(b.dirty, false);
});

test("version badge: dirty checkout is flagged and lists files", () => {
  const b = f({ ...base, dirty: true, dirty_files: ["songs-data.txt"] });
  assert.match(b.text, /· modified$/);
  assert.ok(b.title.includes("songs-data.txt"));
});

test("version badge: error or missing info shows nothing", () => {
  assert.equal(f({ error: "git unavailable" }), null);
  assert.equal(f(null), null);
});

test("pages load version.js", () => {
  for (const p of ["progressions.html", "scales.html"])
    assert.ok(fs.readFileSync(path.join(__dirname, "..", p), "utf8").includes('<script src="version.js"></script>'));
});
