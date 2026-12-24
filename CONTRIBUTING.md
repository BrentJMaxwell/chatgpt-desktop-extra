# Contributing

A small reproduction is particularly helpful after a ChatGPT update. If the problem involves private data, follow [the security guide](SECURITY.md).

## Work locally

Read the [agent instructions](AGENTS.md) and the [guide for your change](docs/README.md).
Run `./tools/verify` before each commit. It also checks the release version, project guides and webview imports.

Start a short-lived branch from `development` and send your pull request back there. The public `main` branch is for stable snapshots. Keep each pull request focused on one problem and include a before and after screenshot for a visual change. Use a disposable profile and check every image for private information.

Run these checks from the repository root with Python 3, Node.js and the Arch `asar`, `acorn` and `python-yaml` packages. Only the workflow test needs `python-yaml`.

```sh
node tools/assets.mjs dist
python -m unittest -v
NODE_PATH=/usr/lib/node_modules node --test test_models.cjs test_picker.cjs
node --check ui/desktop-extra.js
node --check ui/extra-scenes.js
node --check ui/extra-library.js
node --check ui/models.js
desktop-file-validate *.desktop
```

For the gallery test, install Playwright as a local development dependency. Chromium runs against a local fixture. The test needs no account.

```sh
npm install --no-save --no-package-lock playwright
npx playwright install chromium
node test_themes.cjs
node test_render.cjs
node test_worlds.cjs
node test_environment.cjs
node --test test_packs.cjs
node test_store.cjs
node test_local.cjs
```

For rendering changes, run `EXTRA_GPU=1 tools/verify` on a Linux machine with working OpenGL. This requests hardware acceleration, including fixed-time comparisons of camera, lighting, tint and weather changes. Check the renderer name in the benchmark output. Test with the default graphics memory budget so missing 4K tiles remain visible.

Run `node tools/posters.cjs` after changing a 3D scene, then rebuild assets. The script renders a frame at seven seconds for each 4K still and thumbnail. Inspect both sizes before committing them. WebGL2 runs once per active scene. The player discards stale imports and releases the context on replacement.

The hardware gate also measures all worlds at laptop and 4K sizes. Run `EXPECT_WORLD=1 LONG_CHAT=1 TRIALS=3 SAMPLE_MS=6000 SCENES=orbital-sunrise,molt-run VARIANTS=auto node tools/benchmark.cjs dist dist` for a shorter comparison. The tool checks native dimensions and rejects an unexpected fallback.

To exercise the optional controls, also set `WORLD_SETTINGS='{"camera":"orbit","amount":95,"light":"local","weather":"heavy","tint":true}'`. Each scene ignores unsupported weather. For a reproducible lighting comparison, substitute a fixed light setting such as `"dusk"`.

Set `LOCAL_MODEL=1` for a 3D benchmark with a generated 36,100-triangle GLB. This exercises the import and selection path before warm-up. The benchmark checks that the selected model stays active. The reference model uses the same local Three.js subset as the renderer.

Run `node test_store.cjs` with Chromium. It opens two windows in a disposable profile, races writes and checks a stale delete, abort and storage quota failure. Use a fresh origin before setting a quota so a previous storage reservation cannot mask the failure. See [the scene format](docs/scene-format.md) for the transaction model and decoder limits.

Run `EXTRA_GPU=1 tools/verify` on an idle 60 Hz test host to compare four shaders with Canvas and test context loss. The compositor check requires 59 fps with at most two gaps over 25 ms at laptop and 4K sizes. Use `LONG_CHAT=1 SCENES=aurora,winter,sunset,orbit VARIANTS=baseline,gpu,canvas node tools/benchmark.cjs /path/to/previous/ui dist` to compare renderers behind 600 paragraphs. The trace measures Chromium display swaps before physical presentation. Set `TRACE=0` for an untraced CPU comparison. Linux graphics counters cover the browser GPU process when available. Package energy requires a readable CPU energy counter. Whole-system power requires a discharging battery sampled for at least 30 seconds.

`node test_render.cjs` simulates 50, 60, 90, 120 and 144 Hz on a single timeline. It checks frame spacing, speed and pause behaviour.

To compare Northern Lights timings, run `TRIALS=4 SAMPLE_MS=20000 SCENES=aurora VARIANTS=baseline,quality,smooth,original node tools/benchmark.cjs /path/to/previous/ui dist`. Use `SCENES=cde-snow-pines VARIANTS=baseline,quality` for vector animation. Use the same Chromium executable, GPU and power settings for both. The fixture reports total Chromium CPU as a percentage of one core. Gallery times cover synchronous event handling. They exclude deferred image decoding and painting.

Set `CHROMIUM` to an absolute executable path if you have a compatible browser already installed. The test checks both colour modes, favourites, search, reduced motion, pause and resume, and a narrow window.

## Check a desktop update

On Arch with the [runtime dependencies](README.md#install) installed, run the following as a normal user.

```sh
./extra.py --prepare
./extra.py --sandbox
makepkg -f --clean
```

Open **✦**, switch themes, then check search and favourites in the full Codex model list. Confirm that a second launch refuses the occupied profile. Quit fully before checking that the standard app still opens. Avoid sending a paid request during testing.

## Check the latest OpenAI package

Run `./tools/check-upstream` on x86-64 Arch with Bash, Python, Node.js, asar, curl, GnuPG, libarchive and coreutils. Allow 5 GiB of temporary space. It downloads the signed index, checks the OpenAI key against a pinned digest and verifies the package digest and signature. It reuses the matching pacman cache file when available. Otherwise expect a download of about 530 MiB.

The check prepares an isolated desktop, unpacks the result and verifies both the gallery entry point and model menu JavaScript. It never launches the app, installs an update or signs in. Still check the real UI before releasing. If the key changes, verify the new key independently before changing the pin.

Gitea runs the signed check on pull requests into `main`, on pushes to `main` and daily at 19:17 UTC (06:17 AEDT or 05:17 AEST the next day).
Pull requests into `main` must pass both the signed check and the Arch build on the current revision. Pull requests into `development` require only the Arch build.
See [required checks](docs/TESTING.md#required-checks) if a check is missing or fails.
Only a failed daily check opens or refreshes the [compatibility issue](docs/TESTING.md#daily-compatibility-issue).

The Arch job runs `./tools/verify` on pull requests and pushes to `development` and `main`. Use an isolated, disposable Docker runner labelled `ubuntu-latest` with no host mounts, Docker socket or private credentials in jobs. Queued jobs have not run.

### Run a daily check locally

From a reviewed release checkout, copy a fixed snapshot and enable the user timer. Repeat the copy when you upgrade Extra. A checkout change cannot change the scheduled code.

```sh
dest="$HOME/.local/lib/chatgpt-extra-check"
install -Dm755 tools/check-upstream "$dest/tools/check-upstream"
install -Dm644 -t "$dest" extra.py archive.py housekeeping.py recovery.py picker.cjs
node tools/assets.mjs "$dest/ui"
install -Dm644 -t "$HOME/.config/systemd/user" tools/chatgpt-extra-check.*
systemctl --user daemon-reload
systemctl --user enable --now chatgpt-extra-check.timer
systemctl --user start chatgpt-extra-check.service
journalctl --user -u chatgpt-extra-check.service -n 25
```

The timer runs between 06:17 and 06:27 local time. Stop future checks with `systemctl --user disable --now chatgpt-extra-check.timer`.

## Publish a release

Use a separate pull request into `development` for each version. Promote the tested
revision to `main` by pull request. Check the final tree and both Gitea jobs on
`main` before tagging. Keep `development` and `main` in place.

1. Update `PKGBUILD` and the changelog. Run `./tools/verify` and `./tools/check-upstream` on the release commit.
2. After review, tag the tested commit as `v<version>` and push the tag. Verify the public archive matches the reviewed tree.
3. Run `./tools/aur` from that checkout. It verifies the tagged recipe and builds the standalone package in a new temporary directory.
4. Inspect the package, build metadata and licences. Publish the package with release notes and a `sha256sum` file named `SHA256SUMS`.
5. Include the reviewed `PKGBUILD` and `.SRCINFO` in a recipe ZIP and checksum both downloads.
6. Check the public notes, latest version, tag target and download checksums. If a request times out, check Gitea before retrying.
7. An Arch User Repository submission needs separate approval and verified ownership. Submit only the recipe files there.

## GitHub release mirror

Publish on Gitea first. Attach the package, recipe ZIP and any additional files.
Attach `SHA256SUMS` last. List every other file in it and use simple filenames
with letters, digits, dots, underscores and hyphens. Keep published tags and files stable.

Each hour, [GitHub Actions](.github/workflows/mirror.yml) checks for missing releases.
It copies the tag, title, notes, prerelease flag and files. It publishes the draft
only after GitHub reports matching file digests. Published releases stay unchanged.
Keep Actions enabled. Check for disabled schedules after long periods without activity.

For a missed release, open **Actions**, select **Auto: Mirror Gitea releases**
and choose **Run workflow** on `main`. Check the logs and any existing draft first.
A matching partial draft resumes. A failed release leaves the job red while other releases continue.
If the log says `Bad Content-Length`, check that the upload sends the file size in bytes.
Keep the matching draft and start a new run on the corrected `main` revision.
For a mismatch, compare the draft with the source manifest. Preserve the draft and
get approval before replacing damaged files. Never move an existing tag.
Compare the public downloads with Gitea after recovery.

## Where to look

- [extra.py](extra.py) prepares the cache and checks profile locks. [recovery.py](recovery.py) handles startup guidance.
- [picker.cjs](picker.cjs) parses the desktop JavaScript and requires one matching menu, filter and row. Preserve native selection handlers. If the structure changes, leave the menu untouched and mark the copy as themes only. The upstream check must still fail until the full integration works.
- [desktop-extra.js](ui/desktop-extra.js) owns the gallery and preferences. [assets.mjs](tools/assets.mjs) builds artwork and thumbnails. [extra-scenes.js](ui/extra-scenes.js) loads scenes and [extra-motion.js](ui/extra-motion.js) controls playback.
- [models.js](ui/models.js) extends the native picker. Preserve disabled rows, selection handlers and provider IDs.
- [Theme credits](THIRD_PARTY.md) explain the generated library. Review the source and attribution before importing new artwork.

Include tests for the failure you fixed. Keep generated packages, caches, personal settings and upstream desktop files out of Git.
