# Contributing

A small reproduction is particularly helpful after a ChatGPT update. If the problem involves private data, follow [the security guide](SECURITY.md).

## Work locally

Start a short-lived branch from `development` and send your pull request back there. The public `main` branch is for stable snapshots. Keep each pull request focused on one problem and include a before and after screenshot for a visual change. Use a disposable profile and check every image for private information.

Run these checks from the repository root with Python 3 and a current Node.js installation.

```sh
python -m unittest -v
node --test test_models.cjs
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
```

Set `CHROMIUM` to an absolute executable path if you have a compatible browser already installed. The test checks both colour modes, favourites, search, reduced motion, pause and resume, and a narrow window.

## Check a desktop update

On Arch with the [runtime dependencies](README.md#install) installed, run the following as a normal user.

```sh
./extra.py --prepare
./extra.py --sandbox
makepkg -f --clean
```

Open **✦**, switch themes, then check search and favourites in the full Codex model list. Confirm that a second launch refuses the occupied profile. Quit fully before checking that the standard app still opens. Avoid sending a paid request during testing.

## Where to look

- [extra.py](extra.py) prepares the cache, checks profile locks and patches version-specific menu hooks. Keep compatibility checks strict and leave system files alone.
- [desktop-extra.js](ui/desktop-extra.js) owns the picker and preferences. [extra-scenes.js](ui/extra-scenes.js) handles artwork and playback.
- [models.js](ui/models.js) extends the native picker. Preserve disabled rows, selection handlers and provider IDs.
- [Theme credits](THIRD_PARTY.md) explain the generated library. Review the source and attribution before importing new artwork.

Include tests for the failure you fixed. Keep generated packages, caches, personal settings and upstream desktop files out of Git.
