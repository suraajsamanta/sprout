// Run with node --test test_focus.cjs. No browser or npm dependencies.
const { test } = require("node:test"),
  assert = require("node:assert/strict");
const html = require("node:fs").readFileSync(__dirname + "/Repo.html", "utf8");
const script = html.split("<script>")[1].split("</script>")[0];
const {
  focusFor,
  parse,
  boardFor,
  demo,
  route,
  gait,
  itinerary,
  stops,
  boardStop,
} = require("node:vm").runInNewContext(
  script.slice(0, script.indexOf("let focusedEvent")) +
    ";({focusFor,parse,boardFor,demo,route,gait,itinerary,stops,boardStop})",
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

test("all station trips keep one foot planted and clear the furniture", () => {
  const places = [...stops, boardStop, [159, 118]];
  for (const a of places)
    for (const b of places) {
      const track = route(a, b);
      const end = gait(track, track.duration);
      assert.equal(end.position[0], b[0]);
      assert.equal(end.position[1], b[1]);
      let contact = null;
      for (let k = 0; k <= (track.steps + 1) * 12; k++) {
        const state = gait(track, (k * 1.45) / 12);
        const foot = state.feet.findIndex((v) => v[2] === 0);
        assert.ok(foot >= 0);
        const [x, y] = state.position;
        assert.ok(x >= 60 && x <= 255 && y >= 70 && y <= 170);
        assert.ok(!(x < 76 && y > 88 && y < 129), "editor");
        assert.ok(!(x > 94 && y > 143), "front benches");
        const px = x + state.feet[foot][0],
          py = y + state.feet[foot][1];
        if (contact?.foot === foot)
          assert.ok(
            Math.hypot(px - contact.px, py - contact.py) < 1e-6,
            "stance foot must not slide",
          );
        contact = { foot, px, py };
      }
    }
});
test("checking a task always ends at the same floor position", () => {
  for (let station = 0; station <= 12; station++) {
    const trip = itinerary(boardStop, station, true);
    assert.deepEqual(gait(trip.back, trip.back.duration).position, boardStop);
    assert.ok(trip.arrival <= trip.duration - 9);
  }
});
