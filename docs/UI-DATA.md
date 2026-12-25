# User controls and data

Open the gallery with **Ctrl + Shift + ,** or **✦**. Keep search, keyboard
navigation, Escape, preview and reset usable on narrow windows. Preserve the
choice of light and dark themes. Respect reduced motion and pause.

Explain what failed, what still works and what the user can try. Keep details
safe to share. Test the on-screen recovery path in a temporary profile.

## Command line and storage

- `chatgpt-desktop-extra` shares the installed desktop profile. Never open a second owner of a locked profile.
- `--sandbox` selects separate settings and history. It uses the same operating system account.
- `--prepare` builds the cache without opening the app. It can also prepare a sandbox.
- The launcher keeps prepared files under the user's cache directory. They are rebuildable.
- Gallery preferences and favourites belong to the webview profile. Keep existing identifiers stable.
  Treat stored values as untrusted. Support missing settings and unavailable storage.

## Background controls

Hex Bloom and Hex Pulse share `hexBlur` in the saved appearance. It applies whenever either is the active background, including under a different palette. Accept whole numbers from 0 to 24 px. Use 10 px for missing or invalid values. Other backgrounds use the existing `blur` value.

- Keep the Canvas option and automatic fallback available when WebGL2 fails.
- Show the current renderer and fallback reason in diagnostics. Keep measurements local.
- Share one active 3D surface with the preview. Offer a still and a way to retry after context loss.
- Preserve each environment’s settings separately. Use local time for lighting and simulate weather offline.
- Validate [scene files and models](scene-format.md) on import and reload. Confirm removal and keep export available.

See the [security guide](../SECURITY.md) before sharing diagnostics.
