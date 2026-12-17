#!/usr/bin/python
"""Build a private copy of the installed Linux desktop and launch it."""
import argparse
import fcntl
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
import socket
import sys
import tempfile

SOURCE = Path("/usr/lib/chatgpt")
ASSETS = Path(__file__).resolve().parent / "ui"
MARKER = 'let tL=w,tM=tx?.filter(er,tb)??er,tw='
TAG = '<script type="module" src="/assets/desktop-extra.js"></script>'


def patch(webview):
    index = webview / "index.html"
    html = index.read_text()
    if html.count("</body>") != 1 or TAG in html or 'id="root"' not in html:
        raise ValueError("Unknown desktop layout")
    assets = webview / "assets"
    matches = []
    for chunk in (assets / "async").glob("*.js"):
        if MARKER.encode() in chunk.read_bytes():
            matches.append(chunk)
    if len(matches) != 1 or matches[0].read_text().count(MARKER) != 1:
        raise ValueError("Model menu changed")
    chunk = matches[0]
    source = chunk.read_text()
    # Keep the app's native menu items, shortcuts, disabled states and selection handlers.
    anchors = {
        MARKER: 'const extras=useDesktopExtras(a,tx?.filter(er,tb)??er,th);let tL=w,tM=extras.list,tw=',
        '"data-model-picker-list":!0,ref:tg,children:[el,tM.beforeModels':
            '"data-model-picker-list":!0,ref:tg,children:[extras.controls,el,tM.beforeModels',
        'function t_(e){return(0,l.jsx)(c.m.Item,{"aria-checked":e.selected':
            'function t_(e){return extras.row(e,(0,l.jsx)(c.m.Item,{"aria-checked":e.selected',
        'tj("simple")},children:e.label},e.id)}let tI=':
            'tj("simple")},children:e.label},e.id))}let tI=',
    }
    for old, new in anchors.items():
        if source.count(old) != 1:
            raise ValueError("Model menu changed. This build needs a compatibility update.")
        source = source.replace(old, new)
    chunk.write_text(source + "\n" + (ASSETS / "models.js").read_text())
    for name in ("desktop-extra.js", "desktop-extra.css", "extra-scenes.js", "extra-library.js"):
        shutil.copyfile(ASSETS / name, assets / name)
    index.write_text(html.replace("</body>", TAG + "</body>"))


def revision():
    resources = SOURCE / "resources"
    version = json.loads((resources / "linux-package-metadata.json").read_text())["version"]
    digest = hashlib.sha256(version.encode())
    for path in (Path(__file__), *sorted(ASSETS.glob("*.*"))):
        digest.update(path.read_bytes())
    for path in (SOURCE / "ChatGPT", resources / "app.asar", resources / "webview.asar",
                 resources / "codex"):
        stat = path.stat()
        digest.update(str((stat.st_ino, stat.st_size, stat.st_mtime_ns)).encode())
    return version, digest.hexdigest()[:20]


def build(cache, sandbox):
    version, fingerprint = revision()
    target = cache / ("build-" + fingerprint)
    if not target.exists():
        with tempfile.TemporaryDirectory(dir=cache) as temp:
            stage = Path(temp) / "desktop"
            tree = Path(temp) / "unpacked"
            subprocess.run(["cp", "-a", "--reflink=auto", SOURCE, stage], check=True)
            archive = stage / "resources/webview.asar"
            subprocess.run(["/usr/bin/asar", "extract", archive, tree], check=True)
            patch(tree / "webview")
            subprocess.run(["/usr/bin/asar", "pack", tree, archive], check=True)
            if revision() != (version, fingerprint):
                raise ValueError("Desktop files changed during preparation. Run Extra again.")
            stage.rename(target)
    name = "sandbox" if sandbox else "shared"
    print(f"ChatGPT Extra {version} ({name})", flush=True)
    return target


def profile_busy(config):
    lock = config / "Codex/SingletonLock"
    if not lock.is_symlink():
        if lock.exists():
            raise ValueError("Unrecognised desktop profile lock")
        return False
    host, _, pid = os.readlink(lock).rpartition("-")
    if host != socket.gethostname() or not pid.isdecimal():
        return True
    return Path("/proc", pid).exists()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--sandbox", action="store_true", help="Use a separate desktop and Codex profile")
    parser.add_argument("--prepare", action="store_true", help="Build the copy without starting it")
    args = parser.parse_args()
    cache = Path(os.getenv("XDG_CACHE_HOME") or Path.home() / ".cache") / "chatgpt-desktop-extra"
    cache.mkdir(parents=True, exist_ok=True, mode=0o700)
    config = Path(os.getenv("XDG_CONFIG_HOME") or Path.home() / ".config")
    if args.sandbox:
        base = config / "chatgpt-desktop-extra/sandbox"
        base.mkdir(parents=True, exist_ok=True, mode=0o700)
        for key in ("OPENAI_API_KEY", "OPENAI_BASE_URL", "CODEX_API_KEY", "CHATGPT_BASE_URL",
                    "CODEX_SQLITE_HOME", "CODEX_THREAD_ID"):
            os.environ.pop(key, None)
        os.environ.update(XDG_CONFIG_HOME=str(base / "config"), CODEX_HOME=str(base / "codex"),
                          XDG_STATE_HOME=str(base / "state"),
                          XDG_DATA_HOME=str(base / "data"), XDG_CACHE_HOME=str(cache / "sandbox"))
        config = base / "config"
    if not args.prepare and profile_busy(config):
        raise ValueError("This profile is already open. Quit it completely or use the other profile.")
    with (cache / "build.lock").open("a") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        target = build(cache, args.sandbox)
    if not args.prepare:
        if profile_busy(config):
            raise ValueError("This profile was opened during preparation. Quit it and try again.")
        os.chdir(target)
        os.execv(target / "ChatGPT", [str(target / "ChatGPT")])


if __name__ == "__main__":
    try:
        main()
    except (OSError, ValueError, KeyError, subprocess.CalledProcessError) as error:
        message = f"{error}\nOpen /usr/bin/chatgpt to use the standard app."
        print(message, file=sys.stderr)
        if not sys.stderr.isatty() and shutil.which("notify-send") and "DBUS_SESSION_BUS_ADDRESS" in os.environ:
            subprocess.run(["notify-send", "ChatGPT Extra", message], check=False)
        sys.exit(1)
