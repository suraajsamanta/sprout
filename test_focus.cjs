// Run with node --test test_focus.cjs. No browser or npm dependencies.
const { test } = require("node:test"),
  assert = require("node:assert/strict");
const html = require("node:fs").readFileSync(__dirname + "/Repo.html", "utf8");
const script = html.split("<script>")[1].split("</script>")[0];
const { focusFor, parse } = require("node:vm").runInNewContext(
  script.slice(0, script.indexOf("let focusedEvent")) + ";({focusFor,parse})",
  { location: { pathname: "" } },
);
test("quoted files and shell wrappers", () => {
  assert.equal(
    focusFor({ cmd: 'cat "src/a file.ts"' }).paths[0],
    "src/a file.ts",
  );
  const read = focusFor({ cmd: `/bin/zsh -lc "sed -n '24,68p' src/form.ts"` });
  assert.equal(read.lines, " · L24–68");
  assert.equal(read.paths[0], "src/form.ts");
});
test("distinguishes search scope from an opened file", () => {
  const f = focusFor({ cmd: 'rg -n "a phrase" src' });
  assert.equal(f.verb, "Search scope");
  assert.equal(f.paths[0], "src");
});
test("file changes keep every reported path", () => {
  const e = parse({
    type: "item.completed",
    item: {
      type: "file_change",
      changes: [{ path: "a.ts" }, { path: "b.ts" }],
    },
  });
  assert.equal(focusFor(e).paths.join(","), "a.ts,b.ts");
});
test("test targets and git paths", () => {
  assert.equal(
    focusFor({ cmd: "npm test -- src/form.test.ts" }).paths[0],
    "src/form.test.ts",
  );
  assert.equal(focusFor({ cmd: "git diff -- a.js b.js" }).paths.length, 2);
});
test("no inferred filename from opaque commands", () => {
  for (const cmd of [
    "cat",
    "npm run build",
    'cat "$SECRET"',
    "echo example.ts",
    "cat a | grep b",
  ])
    assert.equal(focusFor({ cmd }), null);
});
