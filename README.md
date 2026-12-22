# 🌱 Sprout

Watch a tiny pixel gardener follow your terminal commands. Sprout searches shelves for files, runs tests at a monitor and checks off completed tasks on the whiteboard. The strip above the room shows explicit file paths, line ranges and search scopes. Click an event to inspect the command and exit status.

<img width="720" alt="Sprout moving between the file cabinet, editor and test bench, then checking off tasks on the whiteboard" src="sprout-floor.gif">

**Try it offline** — Open [Repo.html](Repo.html) from a downloaded copy in your browser. The demo needs no installation. Select **Preview an activity** to visit all 12 activities. **Explore system** opens a separate, simulated data-flow walkthrough.

## Watch your terminal

Live mode needs macOS or Linux and Python 3.9+. There are no runtime packages to install.

```sh
git clone https://github.com/suraajsamanta/sprout.git
cd sprout
python3 sprout.py serve
```

Keep the server running. Sprout opens a local browser tab and prints its URL. In a second terminal, enter the same clone and try a command.

```sh
cd sprout
python3 sprout.py run -- git status
```

The wrapper passes through terminal input, output and exit status. Use **Replay recent** to slow down a burst of events. **Pause** affects only the animation. Press Ctrl+C in the server terminal to stop the viewer.

### Follow a zsh session

From the clone, run `source ./sprout.zsh`. Then use your shell normally, even after changing directories. Run `sprout_off` to stop. The hook only applies to that shell and leaves startup files alone. A command that terminates the shell may have no completion event.

### Follow Codex CLI

With the server running, set the path in a second terminal and run this from a trusted project. This starts a real Codex task with your configured permissions.

```sh
SPROUT=/absolute/path/to/sprout
codex exec --json "Summarize this project's structure without editing files" | python3 "$SPROUT/sprout.py" feed
```

For a single session without a persistent server, use `pipe` instead of `feed`. To play an existing Codex JSONL log, select **Replay JSONL** in the viewer.

## What Sprout sees

### Inside the repo room

Walk through a simulated fix in **Demo loop**. Sprout searches the shelves, reads and edits a form, then runs the tests. Sprout stands on the floor and reaches each checkbox with a telescoping marker. Watch the last checkbox stay open through a failed test and close after the retry passes.

| Workspace | Activities |
| --- | --- |
| File shelves and desk | Search, read, edit, network requests and terminal commands |
| Test bench and Git graph | Checks, Git and deployment |
| Package stacks and build bench | Dependencies, builds and containers |
| Server rack | Servers and database operations |

When Codex reports a `todo_list`, the board follows its completion flags. Without a plan, **Recent tasks** groups the last five distinct commands and checks off successful exits. Hover over the room to read the full list. Live events can interrupt a walk. Replay recent events to see each trip.

Sprout infers the station from command names and reported events. Paths come from command arguments or reported file changes. Sprout does not track every file opened by a process. Complex pipelines can be misclassified. An exit code of zero means the process reported success. Sprout cannot independently verify a deployment, inspect your architecture or monitor unrelated desktop chats.

**Privacy** — Commands, queries, todo text and file paths may contain secrets. Redaction is partial. Avoid sensitive commands, logs and screen sharing. Set `export SPROUT_PRIVATE=1` before using the wrapper or zsh hook to limit display to the executable or first word. This setting does not cover Codex feeds or imported logs. The server listens on loopback and retains up to 1,000 events in memory. Treat its URL as private. Stop the server and close the tab to clear the session.

## Make it yours

[Fork Sprout](https://github.com/suraajsamanta/sprout/fork) and follow the [contribution guide](CONTRIBUTING.md) to draw a sprite, recognize a new command or add an event source.

## License

[MIT](LICENSE) © 2026 Suraaj Samanta
