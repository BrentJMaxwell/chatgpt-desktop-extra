# Check signed ChatGPT before merging

Status: Done
Owner: Project maintainer
Updated: 2026-12-18

Catch upstream changes that break the gallery or model picker before they reach `main`.

- [x] Run the [signed check](../../../.gitea/workflows/compatibility.yml) on pull requests into `main`. Keep push and daily runs.
- [x] Test the trigger, job name and signed command in the Arch job.
- [x] Document the [required checks](../../../docs/TESTING.md#required-checks) and recovery steps.

During promotion, confirm Gitea requires both pull request checks on `main` and only the Arch build on `development`.
Verify both jobs on the promotion revision and the merged commit.
