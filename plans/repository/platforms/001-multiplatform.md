# Bring Desktop Extra to Windows and evaluate macOS

Status: Proposed
Owner: Extra maintainers
Updated: 20 December 2026

## Why

A contributor should be able to add a scene once and see it in every supported
gallery. Keep one repository and one release version. Share the visuals and
search behaviour, while each platform owns its windows, permissions and installer.
Keep the Arch package usable after every merge. Deliver Windows first.

The Windows prototype is evidence for this design. It is outside the development
branch. Store build 26.1215.5372.0 rejected a modified webview archive. A separate
companion loaded 68 scenes, rendered motion and selected a model in a Chromium
test menu. Selection in the real ChatGPT menu and native theme import still need
verification. An overlay can tint text. macOS support is an open question.

## Boundaries

| Area | Proposed home | Responsibility |
| --- | --- | --- |
| Shared experience | shared/ | Catalogue, animation, environments, gallery, preferences and search rules |
| Platform applications | apps/linux/ and apps/windows/ | Startup, windows, recovery, permissions and packaging |
| Integration code | integrations/ | Linux archive handling, theme export and accessibility adapters |
| Build and verification | tools/ and tests/ | Shared fixtures, platform tests, compatibility checks and release assets |

Move files only with their consumers, tests and packaging. Add apps/macos/ only
after feasibility is established. Keep the [architecture](../../../docs/ARCHITECTURE.md)
and [user controls](../../../docs/UI-DATA.md) accurate throughout.

Never modify the installed desktop, weaken integrity checks or redistribute
ChatGPT. Use only enabled native actions. Keep credentials, conversations and
model lists out of logs and releases. Use synthetic data and disposable profiles.
If an integration stops working, disable that feature and leave ChatGPT usable.

## How to deliver

Each numbered item is one pull request into development. Numbers are planning
references. The lines below each item are its acceptance criteria. Link the actual
PR and tick the item in that PR only when the checks pass. Follow the
[plan rules](../../PLAN_RULES.md), [change rules](../../../docs/RULES.md) and
[test guide](../../../docs/TESTING.md). Record tested builds and limitations.
Change this plan and the [index](../../README.md) together when implementation starts.

### Shared foundation · target 0.7.0

- [ ] **PR 01 · Capture Linux behaviour before moving files.** Start here.
  - Install and upgrade the Arch package in isolation. Both launchers, existing shortcuts, prepare exit codes and sandbox isolation match 0.6.1.
  - Record fixture results for 154 appearances, 68 animated choices, eight worlds, saved settings, picker actions and both live and stale profile locks.

- [ ] **PR 02 · Define platform capabilities and safety rules.** Requires 01.
  - Document embedded, overlay and unavailable modes for motion, theme import and model search. Mark experimental features separately from verified ones.
  - Test that missing or unknown capabilities hide unsupported actions. Record integrity and data handling rules in the contributor and security guides.

- [ ] **PR 03 · Share the catalogue and renderer.** Requires 02.
  - Both the Linux build and a standalone preview consume one asset build. Compare IDs, palettes, artwork, posters and licence notices against 01.
  - Run Canvas, SVG and 3D fixtures. Verify pause, reduced motion, hidden windows and graphics fallback. Update module checks to reject missing imports and cycles.

- [ ] **PR 04 · Isolate Linux startup and archive preparation.** Requires 03.
  - Move Linux code with its package recipe and tests. Preserve commands, desktop entries, configuration paths, lock handling and recovery.
  - Repeat 01 from the built package and run the [signed compatibility check](../checks/001-main-compatibility.md). The original installation remains unchanged.

- [ ] **PR 05 · Run shared and Linux checks independently.** Requires 04.
  - A broken shared fixture fails the shared job. A broken package fails the Arch job. Both report the tested revision.
  - Retain existing merge checks, secret scanning and [daily failure reporting](../checks/002-daily-issue.md). Exercise a failure and recovery with fixtures.

### Experimental Windows companion · target 0.8.0

- [ ] **PR 06 · Build a portable Windows host.** Requires 05.
  - Select and document a supported .NET target and minimum Windows and WebView2 versions. Build on a clean x64 runner from pinned inputs.
  - Detect the official Store app and reject a lookalike. Missing runtime or absent app gives actionable guidance. Closing releases resources without changing ChatGPT.

- [ ] **PR 07 · Follow the active ChatGPT window.** Requires 06.
  - Render the shared scenes in a separate click-through window. Verify motion from changing frames for Canvas, SVG and a live 3D scene on supported hardware.
  - Check mouse and keyboard input, resize, maximize, minimize, application switching and opacity zero. Pause when hidden. Document the tint and still-image fallback.

- [ ] **PR 08 · Define portable model search behaviour.** Requires 03.
  - Share fixtures for case, punctuation, provider names, duplicate labels, empty results and favourite ordering. Keep native actions in platform code.
  - Linux passes the fixtures and preserves native selection, disabled rows and existing favourites. A search never expands account access.

- [ ] **PR 09 · Search the Windows model menu.** Requires 06 and 08.
  - Search only the open menu on explicit shortcut. Test keyboard selection, cancellation and shortcut conflicts with Windows and Chromium fixtures.
  - Recheck window, menu, row and enabled state before invoking exactly once. Reject stale, locked or ambiguous choices. Test menu closure, explicit reconfirmation and timeout.

- [ ] **PR 10 · Package an experimental Windows build.** Requires 07 and 09.
  - Windows CI builds a portable archive with dependencies, credits and instructions. Unpack it on a clean machine and run both fixture suites from the extracted folder.
  - Attach test results to the CI run for that revision. Label unverified features experimental. The package contains no upstream desktop files, profiles or developer paths.

### Shared controls and Windows beta · target 0.9.0

- [ ] **PR 11 · Version preferences and share the gallery.** Requires 04 and 10.
  - The same gallery exposes only supported controls on each host. Adding a fixture scene once makes it selectable in both builds.
  - Verify keyboard navigation, light and dark modes, restart, reset and migration of existing Linux settings. Malformed or newer data leaves the original recoverable.

- [ ] **PR 12 · Export native Windows colours.** Requires 11.
  - Generate matching light and dark share strings from eligible palettes. Explain changes to fonts, opacity and accent sync before the user copies a preset.
  - Import one of each mode in a disposable desktop profile and restore the starting theme. Test malformed and wrong-mode input. Hide export for unsupported builds.

- [ ] **PR 13 · Verify Windows behaviour against the real desktop.** Requires 11 and 12.
  - On a recorded Store build, select a different enabled model in a disposable chat and verify the composer label without sending a message. Test cancellation and menu closure.
  - Verify alignment across mixed DPI monitors, snapping and fullscreen. Record idle and active CPU/GPU measurements against the same desktop without Extra. Hidden scenes stop drawing.
  - Record pass, failure or unavailable for each feature. A fixture alone cannot qualify live model search or theme import for beta.

- [ ] **PR 14 · Add Windows lifecycle controls.** Requires 13.
  - Tray controls pause, resume and quit. Startup at login is off by default, reversible and starts one instance. Closing and quitting have documented behaviour.
  - Test clean install, upgrade, rollback and uninstall. Remove only Extra-owned startup entries and files. Verify ChatGPT and its profiles remain usable.

- [ ] **PR 15 · Check upstream changes and qualify Windows beta.** Requires 14.
  - A scheduled Windows check records desktop and companion versions. Simulate a changed menu and unavailable renderer. Each affected feature fails independently.
  - Re-run 13 after a Store update. List tested versions and recovery steps. Keep any unverified feature explicitly experimental or unavailable.

### Additional platforms · candidate 0.10.0 work

- [ ] **PR 16 · Decide macOS feasibility.** After 15.
  - Record evidence on Apple silicon and, where available, Intel for theme import, overlay focus, Accessibility consent and denial, signing, notarization and updates.
  - Make a decision per architecture and feature. Mark untested cases unknown. If no safe route exists, document the blocker and drop 17 with a reason.

- [ ] **PR 17 · Add a macOS proof of concept only if viable.** Requires approval of the route in 16.
  - On a Mac runner, build the smallest approved integration with shared assets. Verify permission refusal, restart, quit and preservation of the signed app and profile.
  - Publish no Mac package from this PR. Record remaining installer, signing and live compatibility work in a linked follow-up plan before claiming support.

- [ ] **PR 18 · Qualify one additional Linux distribution.** After 15, independent of macOS.
  - Identify a compatible official desktop source and document the chosen distribution. If unavailable, record the limitation and defer packaging. Run the next check only if a source exists.
  - On a clean supported system, test install, update, profile isolation, recovery and removal. Re-run the Arch baseline with the same assets.

### Release readiness · target 1.0.0

- [ ] **PR 19 · Assemble and verify release candidates.** Requires 15. Include additional platforms only when independently qualified.
  - Produce platform-labelled artifacts, notices and checksums from one revision and version. Verify checksums and install each candidate in a clean environment.
  - Simulate a missing artifact and a checksum mismatch. Block incomplete publication for advertised targets. Keep experimental platforms outside stable requirements.

- [ ] **PR 20 · Document support and rehearse publication.** Requires 19.
  - The README lists supported builds, maturity, installation, limitations, recovery and removal for each target. Check every download link against the candidate manifest.
  - Rehearse the [release procedure](../../../CONTRIBUTING.md#publish-a-release) and rollback. Record the evidence in the release checklist. Publication uses a separate approved development-to-main PR.

## Completion

Version targets guide sequencing and do not promise release dates. Linux can ship
independently. Close this plan when Linux and Windows meet their advertised
criteria, every optional item has an outcome or linked follow-up, and the index,
support table and release checklist agree. Record shipped changes in the
[changelog](../../../CHANGELOG.md) with their implementation PRs.
