# Contributing to Sprout

Fork the repository, clone your fork and create a branch with `git switch -c my-change`. No build step is required.

| To change | Start here |
| --- | --- |
| Command detection | `rules` and `classify()` in Repo.html |
| Rooms, sprites and poses | `scene()` in Repo.html. The grid is 240 × 100 pixels. |
| Event parsing and playback | `parse()`, `draw()` and `poll()` in Repo.html |
| Local event collection | sprout.py and sprout.zsh |
| Simulated architecture tours | SproutRoom.html |

With Node.js 18+ available for the browser logic tests, run `node --test test_focus.cjs`, `python3 -m unittest -v` and `zsh -n sprout.zsh`. For UI changes, open Repo.html, visit the affected station, pause and resume the animation, then check a real command using the README instructions.

Open a pull request against main. Explain the behavior you changed and how you tested it. For visual changes include a screenshot or short recording with synthetic data. Keep local paths, private URLs, credentials and real session logs out of commits and issues.
