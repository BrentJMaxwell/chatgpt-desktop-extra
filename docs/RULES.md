# Change rules

Start from the latest `development` commit. Name your branch `<type>/<short-name>`
and your commit `<type>: <short summary>`. Use `feat`, `fix`, `refactor`, `test`,
`chore` or `docs`. Keep the application usable at every release boundary.

Follow the [architecture](ARCHITECTURE.md). Match nearby names and tests. Use
snake_case in Python, lower-case hyphenated names for webview modules and
`test_` prefixes for tests. Introduce another layer only for a specific need.

## Keep files readable

Consider splitting source at 250 lines. The check caps Python, JavaScript and CSS
at 400 lines, Markdown at 200 and the root agent guide at 40. The existing
gallery has a temporary 406-line ceiling. Remove it when drawing moves out.
Generated artwork and vendored bundles are exempt. Keep their source and
licence instructions in [the credits](../THIRD_PARTY.md).

## Work safely

Use synthetic fixtures and disposable profiles. Keep changes inside the requested
scope. Preserve the installed upstream app, signature checks and native model actions.
Use the [security guide](../SECURITY.md) for private reports.

Review the exact staged changes. Resolve failures at their source. Keep tests,
secret scanning, hook checks and review independent. Record which checks ran and
which limits remain. Ask the maintainer if a required decision is missing.

## Merge and publish

Use Gitea pull requests and wait for the current checks. Check the target again
if it moves. Keep one version per release. Follow [the release procedure](../CONTRIBUTING.md#publish-a-release)
and confirm the downloaded package and recipe match the published checksums.
