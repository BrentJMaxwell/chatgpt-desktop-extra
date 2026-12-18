# Security and privacy

Extra runs local code inside a copy of a signed-in desktop app. Review the source before running a build. Install from a checkout you trust. Only run the theme importer on reviewed source because it executes the upstream generator.

**Sandbox is a separate profile.** It runs with your normal Linux permissions. It can access your home directory, keyring and network. Use a separate OS account or virtual machine if you need stronger isolation.

Keep `~/.codex`, `~/.config/Codex`, the Sandbox directory, logs, session cookies and provider credentials private. A screenshot can expose account names, prompts, project paths and model routes.

## Local scenes

Scene files contain data only. Extra accepts a [limited GLB 2.0 subset](docs/scene-format.md). Its decoder never fetches a file, runs a plug-in or compiles shaders from a model. Only import assets you trust and have permission to use.

Extra uses the desktop webview’s local storage and IndexedDB. Other code with access to that origin can read or change scenes. The library is not a vault. Do not include confidential designs, credentials or personal information.

Export includes the model's original bytes, including any metadata. Remove private author details before sharing. Clearing site data can erase saved scenes. Removing a scene leaves previously downloaded copies in place.

## Report a concern

For a sensitive issue, open a [public issue](https://build.maxwell.cloud/brent/chatgpt-desktop-extra/issues) with only the title “Private security contact requested” and the affected version. Wait for the maintainer to arrange a private channel before sharing details. Do not post secrets, exploit steps or sensitive attachments.

If you suspect a build is unsafe, quit Extra and use the standard launcher while you investigate. Removing the package leaves local data in place.
