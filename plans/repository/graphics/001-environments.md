# Add graphics acceleration and local environments

Status: In progress
Owner: Project maintainer
Updated: 2026-12-18

## Why

Keep motion smooth at native display resolution. Let people choose a 3D environment
or use their own model while keeping existing themes and preferences usable.

## Steps

- [ ] 0.4.3 · Accelerate Northern Lights and retain Canvas fallback.
- [ ] 0.4.4 · Extend acceleration to all four originals and show diagnostics.
- [ ] 0.5.0 · Add eight 3D environments with stills and recovery.
- [ ] 0.5.1 · Add camera, lighting and weather controls.
- [ ] 0.6.0 · Add a local scene library with validated model import and export.

## Done when

Verify all five implementation steps in the gallery and packaged app. Check
native rendering, motion, fallback and a local file round trip. Preserve
the existing picker. Record each version in [the changelog](../../../CHANGELOG.md).
Use [the release checklist](../../../CONTRIBUTING.md#publish-a-release) for publication.
