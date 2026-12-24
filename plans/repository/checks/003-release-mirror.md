# Mirror releases to GitHub

Status: In progress
Owner: Project maintainer
Updated: 2026-12-24

Git tags alone leave GitHub users without the current package and release notes.

- [x] Compare tags and backfill missing releases. Check names, notes and file digests.
- [x] Add the [hourly job](../../../.github/workflows/mirror.yml) and test interrupted uploads.
- [ ] Promote the workflow to main. Enable Actions and confirm a repeat run creates no duplicates.

Follow the [recovery steps](../../../CONTRIBUTING.md#github-release-mirror) for an incomplete draft.
