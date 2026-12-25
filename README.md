<p align="center">
  <img src="docs/mark.png" alt="" width="92">
</p>
<h1 align="center">ChatGPT Desktop Extra</h1>
<p align="center">Animated backgrounds, colour palettes and a searchable Codex model picker for Arch Linux.</p>
<p align="center">
  <a href="#install">Install</a> ·
  <a href="#make-it-yours">Gallery</a> ·
  <a href="#updates">Updates</a> ·
  <a href="CHANGELOG.md">Changelog</a> ·
  <a href="CONTRIBUTING.md">Contribute</a>
</p>

![Switching themes, adjusting the backdrop, saving Honu Lagoon and searching a sample model list](docs/demo.gif)

[Still gallery preview](docs/gallery.png) · [Releases](https://build.maxwell.cloud/brent/chatgpt-desktop-extra/releases) · [Test runs](https://build.maxwell.cloud/brent/chatgpt-desktop-extra/actions)

**157 appearances · 71 animated choices · 9 3D environments · x86-64 · [MIT](LICENSE)**

Pick a palette, put falling snow behind it and pin the models you use every day. Extra prepares a local copy of the desktop you already have. Your standard ChatGPT launcher stays available.

This is an independent community add-on. It has no affiliation with OpenAI or Anthropic. The repository includes no ChatGPT binaries.

## Install

Working on Extra with a coding agent? Start with the [repository guide](AGENTS.md).

Start with **Arch Linux or CachyOS** and the desktop from **OpenAI's Arch repository**. Check with `pacman -Qi chatgpt-bin`. You need OpenAI's build 26.1212.42035 or later. The similarly named AUR package and the standalone Codex CLI do not supply the required desktop files.

### Install a release

Download the Arch package and `SHA256SUMS` from the [same release](https://build.maxwell.cloud/brent/chatgpt-desktop-extra/releases). In a directory containing just those two files, check the digest before installing.

```sh
sha256sum -c --ignore-missing SHA256SUMS &&
  sudo pacman -U ./chatgpt-desktop-extra-*.pkg.tar.zst
chatgpt-desktop-extra --sandbox
```

The checksums can detect a damaged download. These community builds are unsigned. To review the source yourself, use the steps below.

### Build from source

Install `base-devel` and `git` if needed. The recipe also requires Python, `asar`, `coreutils`, `python-pyqt6`, `nodejs` and `acorn`.

Review the [package recipe](PKGBUILD) and [launcher](extra.py), then build as your normal user.

```sh
git clone https://build.maxwell.cloud/brent/chatgpt-desktop-extra.git
cd chatgpt-desktop-extra
makepkg -si
chatgpt-desktop-extra --sandbox
```

Allow several GiB for the first build. Look for **✦** on the right edge of the window. You can try the gallery before signing in.

Already have the dependencies? Run `./extra.py --sandbox` directly from the checkout to try Extra without installing the launchers.

## Make it yours

| [Snow Pines](docs/snow-pines.png) | [Codex model search](docs/model-picker.png) |
| --- | --- |
| ![A dark blue forest with falling snow and a saved theme](docs/snow-pines.png) | ![The Codex model menu filtered by name, showing a saved model and a provider ID](docs/model-picker.png) |

**Themes.** Press <kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>,</kbd> or click **✦**. Choose a thumbnail for a live preview. Try **Nord** with **Snow Pines**, then change **Background** to **None** to keep only the colours. Click **☆ Save** to find it under **Favourites**. Changes apply immediately. Select **System** to return to the desktop appearance.

**Hex Bloom and Hex Pulse.** Search for **Hex** in **Scenes**. In Hex Bloom, tiny characters trace a shifting hexagonal mesh. Hex Pulse adds a narrow wave that bends across part of the mesh and fades. Each wave randomly picks one colour and keeps it throughout. It can be pink, cyan or yellow. At normal speed each wave lasts nine seconds. The first starts immediately. The next waves start 20 to 40 seconds apart, averaging 30 seconds. Increase **Backdrop** for a stronger pattern. Choose either scene under **Background** to keep your current palette.

Move the mouse over either hex background to light nearby edges and symbols. The light fades when you stop. **Pause**, **Static** and reduced motion disable the effect.

Hex Bloom and Hex Pulse share a **Glass blur** setting that starts at 10 px. The blur fades gradually towards the chat, leaving the centre clear and the panel text sharp. Set it to zero for a crisp mesh across the whole window. Other backgrounds keep their own blur setting.

**3D environments.** Select **3D environments** in the collection list or pair a palette with a 3D scene under **Background**. Choose **Expand** to see the scene across the window. Press Escape to return to the gallery. Press it again to close the gallery.

| Scene | Details to look for |
| --- | --- |
| Northern Lights 3D | Curtains of light over a mountain lake, swaying pines and a passing meteor |
| Snow Pines 3D | A glowing cabin, smoke and snow drifting through the forest |
| Orbital Sunrise | A rotating planet with city lights, clouds and a satellite |
| Ocean at Dusk | Moving waves, reflected sunlight, sailboats and gulls |
| Rainy Cyberpunk City | Neon signs, moving cars, wet streets, steam and rain on glass |
| Tropical Lagoon | Three schools of fish, coral, a turtle and shifting patterns of light |
| Cosy Study | A fire, bookshelves, window rain and steam from a mug |
| Black Hole | A rotating disk, glowing arcs and distorted starlight |
| Trade Run | Sit between the pilots as three ships pass a ringed planet. Watch the navigator turn in her blue visor and the little pilot sneak a glance back at you. |

These are stylised scenes. All drawing runs locally. Browsing thumbnails does not load the 3D engine. The live preview and the conversation share one 3D renderer. Animated 3D needs WebGL2 with hardware acceleration. If the renderer stops, the gallery offers **Retry** and keeps the scene visible as a still. Choose **Compatibility** or **Static** to use a 4K still without loading the engine.

Choose **Environment** under the live preview to adjust one scene. Start with the fixed camera or choose gentle drift, a slow orbit, a slow push or mouse parallax. Adjust **Travel** to limit the movement. **Pause** and reduced motion also stop the camera.

Use the original lighting, a fixed time of day, **Local clock** (06:00 to 18:00) or **My schedule**. Light blends over 90 minutes around each change, including overnight schedules. The local clock needs no location access. Use **Tint with accent colour** to bring your chosen accent into the scene.

Outdoor scenes support mist, rain, snow and storms. In Cosy Study the weather stays outside the window. Space and underwater scenes omit weather controls. Select **Restore this environment** to clear its custom settings. The still images keep the original view.

### Local scenes

1. Choose a 3D environment. Adjust its camera, weather and lighting.
2. Open **Local scenes**. Choose **Save a copy** for a preset or **Import file** for a scene JSON or GLB.
3. Check the name and select **Save and use**. Open **Model position and rotation** to adjust an imported model.
4. Use **Export** at the top for your current view. Each saved row also has an **Export** button for the unchanged original.

A scene JSON includes its environment settings and any embedded model. An imported GLB uses your current 3D background or Orbital Sunrise if you selected a 2D theme. Choose **Quality** and **Automatic** for live 3D. Still images show the built-in view.

Use a single self-contained GLB 2.0 file up to 3 MiB. Export static triangle meshes with solid colours, up to 65,000 vertices and 60,000 triangles. Remove cameras, animations, lights, external files, textures and compression. See [the scene format](docs/scene-format.md) for the supported subset and a local example.

Extra keeps up to 12 scenes in this desktop profile. Select a name to load it. Editing the current view leaves the saved copy unchanged. To keep edits after switching scenes, save another copy with a new name. Use **×** beside a saved scene and confirm **Remove** to delete it. Reset returns to the default theme and leaves saved scenes intact.

Export a backup before clearing profile data. If a scene cannot load, Extra shows the base scene. Try **Reload** in **Local scenes**, check storage permissions and free disk space, or import a backup.

### Rendering

Rendering controls the cost of animation. Changes apply immediately and persist in the current profile.

| Setting | What it does |
| --- | --- |
| **Quality** (default) | Draws both hex scenes, the originals and live 3D scenes at the window’s physical pixel size. Vector scenes such as Snow Pines keep their native animation timing. |
| Balanced | Limits canvas width to 1,600 pixels. Targets 15 frames per second, 10 on battery when detected and 8 during input or scrolling. |
| Efficiency | Limits canvas width to 960 pixels and targets 8 frames per second. |
| Static | Keeps the artwork still. |

For both hex scenes, the originals and live 3D scenes, **Quality motion** changes how often Extra draws a frame. All three options keep the same detail and animation speed.

- **Display synchronised** (default) follows the display up to 60 frames per second. This uses the most power.
- **Smooth** draws every second frame of that schedule. On a 60 Hz display it draws 30 frames per second.
- **Original** keeps the 0.4.1 timing. It waits at least 40 milliseconds between frames, giving 20 frames per second at 60 Hz.

For both hex scenes and the four originals in **Quality**, the **Automatic** engine uses WebGL2 when available. If the browser reports less than 4 GB of device memory, Extra keeps First snow, Afterglow and Deep orbit on Canvas to limit graphics memory use. **Prefer GPU** overrides that choice. **Compatibility** uses the original Canvas artwork, including its exact star and ridge edges. Extra switches to Canvas automatically if the graphics context fails. Vector scenes keep their browser animation.

Motion pauses when the window loses focus or becomes hidden. Extra respects reduced motion. Only the preview moves while browsing. Open **Diagnostics** to pause the preview and measure the full background. Check the active renderer, physical resolution, graphics device, frame intervals and browser refresh. These rates measure frame requests. For native vector animations Extra reports the SVG timeline instead of estimating frame delivery.

**Models.** In Codex, click the model in the composer and then its name to open the full list. Search by ID or filter by provider prefix. Star a model and choose **★ Saved** to find it again. The app still controls model availability and billing. Screenshots show an offline test catalogue.

## Choose a profile

| Launcher | Command | When to use it |
| --- | --- | --- |
| ChatGPT Extra — Sandbox | `chatgpt-desktop-extra --sandbox` | Try a fresh profile alongside ChatGPT |
| ChatGPT Extra | `chatgpt-desktop-extra` | Use your existing desktop and Codex settings |
| Standard ChatGPT | `chatgpt` | Open the original app |

Use **Quit** before switching between the two shared-profile launchers. Closing a window may leave the app running. Never remove a profile lock to force a launch.

Sandbox keeps separate local settings and history. It still runs as your Linux user with access to files, the network and the keyring. Signing in can restore cloud data. Read [Security and privacy](SECURITY.md) before using a shared profile.

## Updates

After a `chatgpt-bin` update, quit and reopen Extra. The launcher detects the changed build and prepares a fresh copy. To check compatibility before you quit, run `chatgpt-desktop-extra --prepare`.

To prepare the copy in the background after a package update, run `systemctl --user enable --now chatgpt-extra-prepare.path`. This optional watcher waits for pacman to finish. Check its last result with `systemctl --user status chatgpt-extra-prepare.service`. Disable it with `systemctl --user disable --now chatgpt-extra-prepare.path`.

After a successful launch, Extra removes older idle cached builds. It keeps running builds and the most recent previous copy with full model support.

To update **Extra itself**, install the newer release package or run these commands from a clean checkout. Review the changes and relaunch after installation.

```sh
git pull --ff-only
makepkg -fsi
```

To check the newest signed upstream build before installing it, see [compatibility checks](CONTRIBUTING.md#check-the-latest-openai-package).

### Troubleshooting

- **The model menu has changed** — select **Continue with themes** to use the native menu. Extra keeps your saved favourites. Update Extra to restore search, filters and stars.
- **Unfamiliar layout** — use standard ChatGPT and check for an Extra update. Choose **Copy details** to [report the versions and error category](https://build.maxwell.cloud/brent/chatgpt-desktop-extra/issues). This copies no paths, chat content or logs.
- **Profile already open** — choose **Quit** in the running app, then **Try again**. Choose **Open Sandbox** to keep the main session open.
- **After a restart** — Extra lets ChatGPT recover abandoned locks automatically. If startup fails, quit both apps and retry.
- **Unreadable or unfamiliar lock** — check access to your profile folder and quit ChatGPT on any computer sharing it. Leave the lock in place. If the warning persists, choose **Copy details** and report it.
- **Running low on space** — quit both Extra profiles before removing old `build-*` directories under `~/.cache/chatgpt-desktop-extra/`.

For a terminal check, `chatgpt-desktop-extra --prepare` returns 0 for full support, 2 for themes only and 1 for a preparation failure. It opens no windows.

To uninstall, run `sudo pacman -R chatgpt-desktop-extra`. The package leaves user data in place, including the separate profile under `~/.config/chatgpt-desktop-extra/sandbox/` by default.

## Credits and licence

Thanks to [Patrick Jaja and Claude Desktop Extra](https://github.com/patrickjaja/claude-desktop-extra) for the theme collection. It inspired the picker and supplied 141 light and dark palette pairs. The 14 gaming palettes use new motion designs.

Original code is available under the [MIT licence](LICENSE). See [third-party notices](THIRD_PARTY.md) for the imported palettes and artwork. The desktop application remains subject to its own terms.
