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

![Honu Lagoon playing in the live preview beside the theme gallery](docs/gallery.png)

**146 appearances · 60 animated choices · x86-64 · [MIT](LICENSE)**

Pick a palette, put falling snow behind it and pin the models you use every day. Extra prepares a local copy of the desktop you already have. Your standard ChatGPT launcher stays available.

This is an independent community add-on. It has no affiliation with OpenAI or Anthropic. The repository includes no ChatGPT binaries.

## Install

Start with **Arch Linux or CachyOS** and the `chatgpt-bin` desktop package. The Codex CLI alone won't work. Install `base-devel` and `git` if needed. The recipe also requires Python, `asar`, `coreutils` and `libnotify`.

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

To update **Extra itself**, run these commands from a clean checkout, review the changes and relaunch after installation.

```sh
git pull --ff-only
makepkg -fsi
```

### Troubleshooting

- **Model menu changed** — a desktop update may have changed the integration points. Use standard ChatGPT and [report the versions](https://build.maxwell.cloud/brent/chatgpt-desktop-extra/issues). Preparation was checked with `chatgpt-bin 26.1212.42035-1`.
- **Profile already open** — fully quit the other app or choose Sandbox.
- **Running low on space** — quit both Extra profiles before removing old `build-*` directories under `~/.cache/chatgpt-desktop-extra/`.

To uninstall, run `sudo pacman -R chatgpt-desktop-extra`. The package leaves user data in place, including the separate profile under `~/.config/chatgpt-desktop-extra/sandbox/` by default.

## Credits and licence

Thanks to [Patrick Jaja and Claude Desktop Extra](https://github.com/patrickjaja/claude-desktop-extra) for the theme collection. It inspired the picker and supplied 141 light and dark palette pairs. The 14 gaming palettes use new motion designs.

Original code is available under the [MIT licence](LICENSE). See [third-party notices](THIRD_PARTY.md) for the imported palettes and artwork. The desktop application remains subject to its own terms.
