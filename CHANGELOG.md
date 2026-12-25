# Changelog

## 0.8.2 · 25 December 2026

- Hex Bloom and Hex Pulse share a Glass blur setting that starts at 10 px. The lighter blur fades gradually into the chat. Panel opacity and the blur setting for other backgrounds stay the same.

## 0.8.1 · 25 December 2026

- Hex Bloom and Hex Pulse now blur the moving pattern behind open side panels. Colour waves show through the frosted glass while text stays sharp.

## 0.8.0 · 24 December 2026

- Molt Run is now **Trade Run**. Your favourites and scene settings carry over.
- Sit between the pilots in a dimmer cockpit. The navigator wears a curved visor. The little pilot watches the traffic and occasionally glances back at you.
- Choose **Hex Bloom** in **Scenes** or **Background**. Tiny symbols light up along moving hexagons at the sides of the window.
- In **Hex Pulse**, narrow waves start 20 to 40 seconds apart at normal speed, averaging 30 seconds. Each wave uses one randomly selected colour, pink, cyan or yellow. Both hex scenes use the graphics processor in **Quality** with **Automatic** and switch to Canvas if WebGL2 fails.
- Moving the mouse gently lights nearby hexes in both hex scenes. **Glass blur** softens the mesh behind open side panels.
- After release, we fixed GitHub uploads by sending each file's size in bytes.

## 0.7.0 · 21 December 2026

- Choose **Molt Run** in **3D environments** to fly through an asteroid belt. A bioluminescent pilot and cybernetic co-pilot work the radar and navigation globe. Passing engines light up the oval canopy and the worn flight console. Watch the horizon tilt behind curved glass as the ship banks.

## 0.6.1 · 19 December 2026

- Fix a false “This profile is already open” warning when Linux reuses a process or thread number after a restart.
- Check the desktop executable and start time before launch. Let ChatGPT handle abandoned locks without deleting them in Extra.
- Show separate recovery steps for a running desktop, an unreadable lock, uncertain ownership and a failed restart.
- Require the signed compatibility check on pull requests into main. Report failed daily checks in one Gitea issue.

## 0.6.0 · 18 December 2026

- Keep one full-resolution frame behind the 3D preview, including the active lighting and local model. Use the packaged still if capture fails.
- Save up to 12 local 3D scenes per desktop profile. Use **Local scenes** to import, export and remove them.
- Place a self-contained GLB model in any built-in 3D environment. Adjust its side, height, size, angle and spin.
- Validate scene files before saving and on reload. Reject external resources and unsupported geometry. Keep the base scene available if the model or local storage fails.
- Protect saved copies from edits, duplicate names and stale removal requests. Confirm removal before deleting a scene.

## 0.5.1 · 18 December 2026

- Adjust the camera, lighting, simulated weather and accent tint for each 3D environment. Keep the original camera and light by default.
- Use a daily lighting schedule or follow the local clock. Weather runs locally without location or network access.
- Restore one environment without changing the other scenes. Pause camera motion and mouse parallax with reduced motion.

## 0.5.0 · 18 December 2026

- Choose from eight 3D environments. Explore Northern Lights 3D, Snow Pines 3D, Orbital Sunrise, Ocean at Dusk, Rainy Cyberpunk City, Tropical Lagoon, Cosy Study and Black Hole.
- Expand the live preview. Keep one active 3D surface when switching between the preview, conversation and diagnostics.
- Load the engine from local files on demand. Switch to a still with recovery guidance if WebGL2 cannot start or the graphics context is lost.

## 0.4.4 · 18 December 2026

- Add WebGL2 for First snow, Afterglow and Deep orbit. Keep the original Canvas artwork as a fallback and a user choice.
- Add live background diagnostics with renderer, resolution, refresh, frame intervals and fallback status.
- Compare all four originals against Canvas. Extend local measurements to the animated vector library and optional Linux energy counters.

## 0.4.3 · 18 December 2026

- Draw Northern Lights in Quality with a WebGL2 shader by default. Keep Canvas as a selectable and automatic fallback.
- Isolate the animation layer from the conversation and preserve native resolution and display timing.
- Check artwork against Canvas and measure compositor frame intervals, CPU use and available graphics counters on a long conversation.
- Add contributor and agent guides. Check version numbers, documentation links, plan status, source size and browser imports before packaging.

## 0.4.2 · 18 December 2026

- Synchronise Quality motion with the display by default, up to 60 frames per second.
- Add Smooth and Original timing for the four original backgrounds. Keep the same resolution, detail and motion speed.
- Test timing across 50, 60, 90, 120 and 144 Hz, including changes between displays.

## 0.4.1 · 18 December 2026

- Draw Northern Lights in two sections aligned to physical pixels. Keep the original curves, gradients and animation speed.
- Move the five falling snow layers as groups. Split the settled snow into smaller regions so the 4K scene keeps its cabin and foreground.
- Check fractional display scaling, the Northern Lights join and visible Snow Pines scenery at several points in the animation.

## 0.4.0 · 18 December 2026

- Default to native window resolution in Quality. Add Balanced, Efficiency and Static modes.
- Load artwork on demand, reuse gallery cards during searches and release the cards on close.
- Prepare desktop copies faster and keep the last working copy during cache cleanup.
- Add an optional user service to prepare Extra after desktop package updates.

## 0.3.1 · 18 December 2026

- Fix a crash when opening the model picker in compressed desktop builds.
- Verify that the patched function returns the model row before publishing the prepared copy.

## 0.3.0 · 18 December 2026

- Detect the model menu by structure across variable renames and badge changes.
- Keep themes available when the menu changes and offer recovery actions in a desktop dialog.
- Verify detached package signatures when OpenAI omits the signature from the signed index.

## 0.2.1 · 17 December 2026

- Require the tested OpenAI desktop series to avoid installing the unrelated package with the same name.
- Check OpenAI's signed Arch repository and test the patched webview without launching ChatGPT.
- Add an animated walkthrough, Arch package verification and a release recipe for AUR maintainers.

## 0.2.0 · 16 December 2026

- Browse 141 imported light and dark palettes alongside the four original scenes and System.
- Search, filter and save favourite themes. Preview the selected animation while the gallery shows still thumbnails.
- Pair a palette with another background, or select **None** to keep just the colours.
- Respect reduced motion and keep the gallery usable in narrow windows.

## 0.1.0 · 16 December 2026

- Launch a private copy of the installed desktop with either the existing profile or a separate local profile.
- Animate Northern lights, First snow, Afterglow and Deep orbit with controls for colour, speed, intensity and blur.
- Search model IDs, filter by provider prefix and star favourites in the Codex picker.
- Check the desktop layout before preparing a new cached build.

## Distribution changes

- 24 December 2026 · Added an hourly GitHub job to copy new Gitea release notes and downloads.
