# Report failed daily checks

Status: Done
Owner: Project maintainer
Updated: 2026-12-18

Make failures visible without opening a new issue every morning.

- [x] Restrict [reporting](../../../.gitea/workflows/compatibility.yml) to a failed scheduled compatibility job on `main`.
- [x] Identify the failed check and suggest a fix without publishing log content.
- [x] Serialize updates, reuse the bot issue and preserve maintainer comments.
- [x] [Test](../../../test_compatibility.cjs) repeat runs, incomplete reads and lost replies against an isolated issue service.

Check that PRs and pushes skip reporting. On the first genuine daily failure, confirm the [issue](../../../docs/TESTING.md#daily-compatibility-issue) links the failed revision.
On a later failure, confirm the same issue number receives the new report.
