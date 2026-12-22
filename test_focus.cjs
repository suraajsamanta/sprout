// Run with node --test test_focus.cjs. No browser or npm dependencies.
const { test } = require("node:test"),
  assert = require("node:assert/strict");
const html = require("node:fs").readFileSync(__dirname + "/Repo.html", "utf8");
const script = html.split("<script>")[1].split("</script>")[0];
const { focusFor, parse, boardFor, demo } = require("node:vm").runInNewContext(
  script.slice(0, script.indexOf("let focusedEvent")) +
    ";({focusFor,parse,boardFor,demo})",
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
test("failed tests remain unchecked until the retry succeeds", () => {
  for (const i of [4, 5]) {
    const board = boardFor(demo, i);
    assert.equal(board.tasks[4].done, false);
    assert.equal(board.checking, false);
  }
  const board = boardFor(demo, 6);
  assert.equal(board.tasks[4].done, true);
  assert.equal(board.checking, true);
});
test("an agent task only completes on an explicit plan update", () => {
  const plan = (completed) =>
    parse({
      type: "item.updated",
      item: {
        type: "todo_list",
        items: [
          { text: "Fix form", completed },
          { text: "Verify", completed: false },
        ],
      },
    });
  const rows = [plan(false), { cmd: "git status", status: "ok" }, plan(true)];
  assert.equal(boardFor(rows, 1).tasks[0].done, false);
  assert.equal(boardFor(rows, 2).checking, true);
  assert.equal(boardFor(rows, 2).active, 0);
  assert.equal(boardFor(rows, 2).tasks[1].done, false);
});
test("shell history merges start and end and keeps a failed task open", () => {
  const rows = ["run", "error", "ok"].map((status) => ({
    cmd: "npm test",
    status,
  }));
  const failed = boardFor(rows, 1);
  assert.equal(failed.tasks.length, 1);
  assert.equal(failed.tasks[0].failed, true);
  assert.equal(failed.tasks[0].done, false);
  assert.equal(boardFor(rows, 2).tasks[0].done, true);
});
test("empty live sessions start with a blank board", () => {
  assert.equal(boardFor([], 0).tasks.length, 0);
});
