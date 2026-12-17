# Security and privacy

Extra runs local code inside a copy of a signed-in desktop app. Review the source before running a build. Install from a checkout you trust. Only run the theme importer on reviewed source because it executes the upstream generator.

**Sandbox is a separate profile.** It runs with your normal Linux permissions. It can access your home directory, keyring and network. Use a separate OS account or virtual machine if you need stronger isolation.

Keep `~/.codex`, `~/.config/Codex`, the Sandbox directory, logs, session cookies and provider credentials private. A screenshot can expose account names, prompts, project paths and model routes.

## Report a concern

For a sensitive issue, open a [public issue](https://build.maxwell.cloud/brent/chatgpt-desktop-extra/issues) with only the title “Private security contact requested” and the affected version. Wait for the maintainer to arrange a private channel before sharing details. Do not post secrets, exploit steps or sensitive attachments.

If you suspect a build is unsafe, quit Extra and use the standard launcher while you investigate. Removing the package leaves local data in place.
