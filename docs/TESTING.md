# Check a change

Run from the repository root on Arch Linux with the [contributor prerequisites](../CONTRIBUTING.md#work-locally).

```sh
./tools/verify
```

This is the command for each commit and for Gitea. It scans Git history, checks
repository rules, builds assets, runs Python and Node tests, validates desktop
files, exercises the gallery in Chromium and builds the Arch package.
Run the separate staged secret scan and review before committing.

For a fast local check on Arch, run the following commands.

```sh
export NODE_PATH="${NODE_PATH:+$NODE_PATH:}/usr/lib/node_modules"
node tools/check-repo.cjs
node --test test_repo.cjs
```

The check compares the package, launcher and newest
changelog version. It checks source sizes, the agent entry points, local inline
Markdown links and images, unfinished placeholders, plan status and the index.
It checks literal JavaScript module imports for cycles and paths outside `ui/`.
Generated artwork imports use computed names and are tested with the gallery.

For rendering changes, use `EXTRA_GPU=1 ./tools/verify` on an idle 60 Hz host.
Check the renderer name and timing limits in [the benchmark instructions](../CONTRIBUTING.md#work-locally).

For a release, also run `./tools/check-upstream`. Check the signed desktop and
the [release steps](../CONTRIBUTING.md#publish-a-release). Use a disposable
profile for a real desktop check. Keep visual acceptance and frame measurements
separate. A browser timing trace cannot measure physical screen presentation.
