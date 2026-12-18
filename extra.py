#!/usr/bin/python
"""Build a private copy of the installed Linux desktop and launch it."""
import argparse
import errno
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
import time
import archive
from housekeeping import prune
from recovery import HELP, classify

SOURCE = Path("/usr/lib/chatgpt")
APP = Path(__file__).resolve().parent
SOURCE_TREE = (APP / 'tools/assets.mjs').is_file()
ASSETS = APP / ('dist' if SOURCE_TREE else 'ui')
PICKER = APP / 'picker.cjs'
VERSION = "0.6.1"
PROC = Path("/proc")
TAG = '<script type="module" src="/assets/desktop-extra.js"></script>'


def patch(webview):
    index = webview / "index.html"
    html = index.read_text()
    if html.count("</body>") != 1 or TAG in html or 'id="root"' not in html:
        raise ValueError("layout")
    assets = webview / "assets"
    matches = [p for p in assets.rglob("*.js") if b'data-model-picker-list' in p.read_bytes()
               and b'beforeModels' in p.read_bytes()]
    compatible = False
    if len(matches) == 1:
        node = subprocess.run(["/usr/bin/node", PICKER, matches[0]],
                              env={**os.environ, "NODE_PATH": "/usr/lib/node_modules"},
                              stderr=subprocess.PIPE, timeout=45)
        if node.returncode != 2:
            node.check_returncode()
            compatible = True
    for file in ASSETS.iterdir():
        if file.name.startswith(('desktop-extra.', 'extra-')) and file.suffix in ('.js', '.css', '.svg', '.webp'):
            if (assets / file.name).exists():
                raise ValueError('layout')
            shutil.copyfile(file, assets / file.name)
    index.write_text(html.replace("</body>", TAG + "</body>"))
    return compatible


def revision():
    resources = SOURCE / "resources"
    version = json.loads((resources / "linux-package-metadata.json").read_text())["version"]
    digest = hashlib.sha256(version.encode())
    for path in (Path(__file__), Path(archive.__file__), PICKER, *sorted(ASSETS.glob("*.*"))):
        digest.update(path.read_bytes())
    for path in (SOURCE / "ChatGPT", resources / "app.asar", resources / "webview.asar",
                 resources / "codex"):
        stat = path.stat()
        digest.update(str((stat.st_ino, stat.st_size, stat.st_mtime_ns)).encode())
    return version, digest.hexdigest()[:20]


def build(cache, sandbox):
    if SOURCE_TREE:
        subprocess.run(['/usr/bin/node', APP / 'tools/assets.mjs', ASSETS], check=True)
    version, fingerprint = revision()
    target = cache / ("build-" + fingerprint)
    if not target.exists():
        with tempfile.TemporaryDirectory(dir=cache) as temp:
            stage = Path(temp) / "desktop"
            tree = Path(temp) / "unpacked"
            subprocess.run(["/usr/bin/cp", "-a", "--reflink=auto", SOURCE, stage],
                           check=True, stderr=subprocess.PIPE, env={**os.environ, "LC_ALL": "C"})
            bundle = stage / "resources/webview.asar"
            if not archive.prepare(bundle, tree / "webview", patch):
                (stage / ".native-picker").touch()
            if revision() != (version, fingerprint):
                raise ValueError("changed")
            stage.rename(target)
    name = "sandbox" if sandbox else "shared"
    print(f"ChatGPT Extra {version} ({name})", flush=True)
    return target


def profile_state(config):
    """Only Electron may reclaim a stale lock or acquire a new one."""
    lock = config / "Codex/SingletonLock"
    try:
        target = os.readlink(lock)
    except FileNotFoundError:
        return "free"
    except OSError as error:
        raise ValueError("lock" if error.errno == errno.EINVAL else "lock-access") from error

    host, _, pid = target.rpartition("-")
    if not host or not pid.isascii() or not pid.isdecimal() or pid.startswith("0") or len(pid) > 7:
        raise ValueError("lock")
    if host != socket.gethostname():
        raise ValueError("owner")

    process = PROC / pid
    try:
        modified = lock.lstat().st_mtime
        try:
            process.stat()
        except FileNotFoundError:
            return "stale"
        status = (process / "status").read_bytes().splitlines()
        group = next(line.split()[1] for line in status if line.startswith(b"Tgid:"))
        if not group.isdigit():
            raise ValueError
        if group != pid.encode():
            return "stale"
        exe = Path(os.readlink(process / "exe")).name.removesuffix(" (deleted)")
        if exe != "ChatGPT":
            return "stale"

        # Field 22 counts ticks since boot. The name in parentheses can contain ')'.
        fields = (process / "stat").read_bytes().rsplit(b") ", 1)[1].split()
        started = int(fields[19]) / os.sysconf("SC_CLK_TCK")
        boot = time.time() - time.clock_gettime(time.CLOCK_BOOTTIME)
        # Allow for timestamp rounding. A remaining socket can indicate a clock change.
        if modified + 2 < boot + started:
            try:
                (lock.parent / "SingletonSocket").stat()
            except FileNotFoundError:
                return "stale"
        return "busy"
    except (OSError, StopIteration, IndexError, ValueError) as error:
        raise ValueError("owner") from error


def check_profile(config):
    state = profile_state(config)
    if state == "busy":
        raise ValueError("busy")
    return state


def recover(code, args):
    profile = "sandbox" if args.sandbox else "shared"
    try:
        version = json.loads((SOURCE / "resources/linux-package-metadata.json").read_text())["version"]
        if not isinstance(version, str) or not version.replace(".", "").isdigit():
            version = "unknown"
    except (OSError, ValueError, KeyError, TypeError):
        version = "unknown"
    details = f"Extra {VERSION}  ·  ChatGPT {version}  ·  {profile}  ·  {code}"
    message = "\n".join((*HELP[code], details))
    print(message, file=sys.stderr)
    if args.prepare or not (os.getenv("DISPLAY") or os.getenv("WAYLAND_DISPLAY")):
        return "close"
    result = subprocess.run([sys.executable, ASSETS.parent / "recovery.py", code, details, profile])
    if result.returncode == 22:
        os.execv(sys.executable, [sys.executable, __file__, "--sandbox"])
    if result.returncode == 23:
        os.execv(sys.executable, [sys.executable, __file__, *(["--sandbox"] if args.sandbox else [])])
    if result.returncode == 24:
        os.execl("/usr/bin/chatgpt", "/usr/bin/chatgpt")
    if result.returncode not in (20, 21) and shutil.which("kdialog"):
        subprocess.run(["kdialog", "--title", "ChatGPT Extra", "--error", message])
    return "continue" if result.returncode == 21 else "close"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--sandbox", action="store_true", help="Use a separate desktop and Codex profile")
    parser.add_argument("--prepare", action="store_true", help="Build the copy without starting it")
    args = parser.parse_args()
    try:
        launch(args)
    except Exception as error:
        recover(classify(error), args)
        raise SystemExit(1) from None


def launch(args):
    env = os.environ.copy()
    cache = Path(os.getenv("XDG_CACHE_HOME") or Path.home() / ".cache") / "chatgpt-desktop-extra"
    cache.mkdir(parents=True, exist_ok=True, mode=0o700)
    config = Path(os.getenv("XDG_CONFIG_HOME") or Path.home() / ".config")
    if args.sandbox:
        base = config / "chatgpt-desktop-extra/sandbox"
        base.mkdir(parents=True, exist_ok=True, mode=0o700)
        for key in ("OPENAI_API_KEY", "OPENAI_BASE_URL", "CODEX_API_KEY", "CHATGPT_BASE_URL",
                    "CODEX_SQLITE_HOME", "CODEX_THREAD_ID"):
            env.pop(key, None)
        env.update(XDG_CONFIG_HOME=str(base / "config"), CODEX_HOME=str(base / "codex"),
                          XDG_STATE_HOME=str(base / "state"),
                          XDG_DATA_HOME=str(base / "data"), XDG_CACHE_HOME=str(cache / "sandbox"))
        config = base / "config"
    if not args.prepare:
        check_profile(config)
    with (cache / "build.lock").open("a") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        target = build(cache, args.sandbox)
    if (target / ".native-picker").exists():
        if recover("picker", args) != "continue":
            raise SystemExit(2)
    if not args.prepare:
        state = check_profile(config)
        if state == "stale":
            print("Previous session lock found. ChatGPT will check it.", file=sys.stderr)
        proc = subprocess.Popen([target / "ChatGPT"], cwd=target, env=env)
        try:
            if proc.wait(timeout=6):
                raise ValueError("stale" if state == "stale" else "exit")
        except subprocess.TimeoutExpired:
            try:
                with (cache / "build.lock").open("a") as lock:
                    fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
                    if proc.poll() is None and target.name == 'build-' + revision()[1]:
                        prune(cache, target, proc.pid)
            except OSError:
                print("Skipped cache cleanup. A build may be active.", file=sys.stderr)



if __name__ == "__main__":
    main()
