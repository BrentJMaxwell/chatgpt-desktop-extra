# Working on ChatGPT Desktop Extra

Read [the README](README.md) first. Explain what the user will see in plain words.
Confirm the requested outcome and ask only about choices that change scope or risk.

## Every change

- Use `scg-ponytail:ponytail` for code and `scg-documentation:documentation` for guides.
- Branch from `development`. Use a short-lived branch and a pull request back to `development`.
- Keep the desktop, profiles and settings intact. Test with invented data in isolation.
- Keep secrets, personal data, upstream binaries and account screenshots out of Git and review notes.
- Get explicit permission for spending, publishing, live changes, messages and deletion.
  The GitHub release mirror runs automatically. Start or rerun it without further approval
  for releases already published on Gitea. Keep tag and checksum checks enabled.
- Add a regression test for changed behaviour. Update the relevant guide, plan and changelog.
- Run [the checks](docs/TESTING.md) and `scg-review:pre-commit-review` before each commit.
  If a required skill is unavailable, report the gap. Never claim an unrun check or bypass a hook.
- Wait for Gitea checks on the current revision. Use a separate pull request from `development`
  to `main` for publication. Never push directly to either branch or rewrite published tags.

## Read first by task

| Task | Guide |
| --- | --- |
| Scope, naming and safety | [Rules](docs/RULES.md) |
| Launcher, packaging, gallery or model picker | [Architecture](docs/ARCHITECTURE.md) |
| New scene, setting or integration | [Patterns](docs/PATTERNS.md) |
| Interface, stored data and file formats | [User controls and data](docs/UI-DATA.md) |
| Tests, compatibility or automation | [Testing](docs/TESTING.md) |
| More than one pull request | [Plan rules](plans/PLAN_RULES.md) and [current plans](plans/README.md) |
| Release or recovery | [Contributing](CONTRIBUTING.md) and [security](SECURITY.md) |
| Other work | [Guide index](docs/README.md) |
