# Check a change

Run from the repository root on Arch Linux with the [contributor prerequisites](../CONTRIBUTING.md#work-locally).

```sh
./tools/verify
```

This is the command for each commit and for Gitea. It scans Git history, checks
repository rules, builds assets, runs Python and Node tests, validates desktop
files, exercises the gallery in Chromium and builds the Arch package.
Run the separate staged secret scan and review before committing.

For a fast local check on Arch, run the following commands.

```sh
export NODE_PATH="${NODE_PATH:+$NODE_PATH:}/usr/lib/node_modules"
node tools/check-repo.cjs
node --test test_repo.cjs test_compatibility.cjs
python -m unittest -v test_workflows
```

The check compares the package, launcher and newest
changelog version. It checks source sizes, the agent entry points, local inline
Markdown links and images, unfinished placeholders, plan status and the index.
It checks literal JavaScript module imports for cycles and paths outside `ui/`.
Generated artwork imports use computed names and are tested with the gallery.

For rendering changes, use `EXTRA_GPU=1 ./tools/verify` on an idle 60 Hz host.
Check the renderer name and timing limits in [the benchmark instructions](../CONTRIBUTING.md#work-locally).

For a release, also run `./tools/check-upstream`. Check the signed desktop and
the [release steps](../CONTRIBUTING.md#publish-a-release). Use a disposable
profile for a real desktop check. Keep visual acceptance and frame measurements
separate. A browser timing trace cannot measure physical screen presentation.

## Required checks

In Gitea branch protection, require `Auto: Test and build on Arch / verify (pull_request)` on both `development` and `main`.
On `main` also require `Auto: Check OpenAI desktop compatibility / compatibility (pull_request)`.
Use the pull request results on the latest commit. Push and scheduled runs cannot replace them.

If a check is missing, compare the required name with the [workflow](../.gitea/workflows/compatibility.yml) and the pull request target.
If a download fails, check the runner's network access and rerun the job.
For a signature or integration failure, run [the signed check](../CONTRIBUTING.md#check-the-latest-openai-package) locally.
Resolve the failure before merging. Keep signature verification and branch protection enabled.

## Daily compatibility issue

When the scheduled check on `main` fails, a separate [reporting job](../.gitea/workflows/compatibility.yml) opens **Daily signed ChatGPT compatibility check failed**.
It links the failed run and commit, identifies the likely failure stage and suggests a fix.
The [reporter](../tools/report-compatibility.cjs) publishes the package version and exit code when available. It never copies log lines into the issue.
Pushes, pull requests, cancellations and successful checks do not write issues.

1. Inspect the linked run. Keep logs, account details and signatures out of the public issue.
2. Follow the suggested steps and [check the signed package](../CONTRIBUTING.md#check-the-latest-openai-package) again.
3. Close the issue when a signed check on `main` confirms recovery. A successful check leaves closure to the maintainer.

A newer failed daily run refreshes the same bot issue and reopens it if closed. Keep the hidden markers intact and write investigation notes in comments.
Gitea serializes reports. The reporter checks open and closed issues, ignores older runs and checks for concurrent edits.
An incomplete lookup stops the job. After an uncertain write the reporter reads the issue list again without repeating the write.

If reporting fails, check the issue list before retrying. Check the job token limits for read access to code and Actions and write access to issues.
The reporter uses the built-in job token. Do not add a personal token.
If no runner starts the workflow, there is no job to file an issue. Check the [Actions history](https://build.maxwell.cloud/brent/chatgpt-desktop-extra/actions) for missing runs.
