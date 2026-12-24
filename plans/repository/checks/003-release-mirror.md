# Mirror releases to GitHub

Status: In progress
Owner: Project maintainer
Updated: 2026-12-25

Git tags alone leave GitHub users without the current package and release notes.

- [x] Compare tags and backfill missing releases. Check names, notes and file digests.
- [x] Add the [hourly job](../../../.github/workflows/mirror.yml) and test interrupted uploads.
- [x] Promote the workflow to main and enable Actions.
- [x] Send the byte count for binary uploads to prevent `Bad Content-Length`.
- [ ] Confirm the v0.8.0 draft publishes and a repeat run creates no duplicates.

Follow the [recovery steps](../../../CONTRIBUTING.md#github-release-mirror) for an incomplete draft.
