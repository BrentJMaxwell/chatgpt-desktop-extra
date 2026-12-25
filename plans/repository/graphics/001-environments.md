# Add graphics acceleration and local environments

Status: Done
Owner: Project maintainer
Updated: 2026-12-25

## Why

Keep motion smooth at native display resolution. Let people choose a 3D environment
or use their own model while keeping existing themes and preferences usable.

## Steps

- [x] 0.4.3 · Accelerate Northern Lights and retain Canvas fallback.
- [x] 0.4.4 · Extend acceleration to all four originals and show diagnostics.
- [x] 0.5.0 · Add eight 3D environments with stills and recovery.
- [x] 0.5.1 · Add camera, lighting and weather controls.
- [x] 0.6.0 · Add a local scene library with validated model import and export.
- [x] 0.7.0 · Add Molt Run with two remeshed crew members, three passing ship designs and rotating mineral fragments. Fit the remeshed canopy and console around the crew. Link the curved gauges and cockpit lighting to the flight.

### 0.8.0 · Trade Run, Hex Bloom and Hex Pulse

- [x] Rename Molt Run to Trade Run while retaining the saved scene ID. Bring the planet and traffic closer, lower and dim the cockpit, and give the smaller pilot blinking eyes.
- [x] Move the view between the pilots, shape the navigator’s face and visor for close viewing, and turn the pilot’s eyes towards the window between glances back.
- [x] Add Hex Bloom as a Canvas scene. Check its light and dark palettes, gallery preview, motion controls and static view.
- [x] Add a fading mouse highlight and blur the mesh behind open side panels. Test panel resizing, reduced motion and both renderers.
- [x] Accelerate Hex Bloom with WebGL2 and add Hex Pulse. Check that each wave keeps one randomly selected colour. Check the narrower band and verify intervals of 20 to 40 seconds, averaging 30 seconds. Check Canvas fallback and frame timing at both display sizes.

### 0.8.1 · Frosted glass

- [x] Blur the hex mesh behind both panels while preserving moving colour and sharp text. Check both palettes and zero blur.

### 0.8.2 · Softer hex panels

- [x] Reduce the blur behind both hex panels and fade it across the inner 64% of each panel. Keep opacity unchanged and the centre clear.
- [x] Start both hex backgrounds at 10 px on the Glass blur control. Remember later adjustments separately from other backgrounds.

## Done when

Verify each implementation step in the gallery and packaged app. Check
native rendering, motion, fallback and a local file round trip. Preserve
the existing picker. Record each version in [the changelog](../../../CHANGELOG.md).
Use [the release checklist](../../../CONTRIBUTING.md#publish-a-release) for publication.
