"""Prune only known, unused desktop copies under build.lock after startup."""
from contextlib import ExitStack
import mmap
import os
import re
import shutil


def remove_idle(folder):
    # Linux denies write access to running executables (ETXTBSY). No truncation
    # or writes. Keep descriptors open to exclude new executions during removal.
    with ExitStack() as stack:
        for name in ('ChatGPT', 'resources/codex', 'browser_crashpad_handler'):
            fd = os.open(folder / name, os.O_WRONLY | os.O_NOFOLLOW)
            stack.callback(os.close, fd)
        with (folder / 'resources/webview.asar').open('rb') as f:
            with mmap.mmap(f.fileno(), 0, access=mmap.ACCESS_READ) as data:
                if data.find(b'src="/assets/desktop-extra.js"') < 0:
                    return
        shutil.rmtree(folder)


def prune(cache, target, pid):
    cache, target = cache.resolve(), target.resolve()
    if target.parent != cache or (target / '.native-picker').exists():
        return
    if not (target / 'ChatGPT').samefile(f'/proc/{pid}/exe'):
        return
    old = []
    allowed = {p.name for p in target.iterdir()} | {'.native-picker'}
    for folder in cache.glob('build-*'):
        if (folder == target or not re.fullmatch('build-[a-f0-9]{20}', folder.name)
                or folder.is_symlink() or not folder.is_dir() or folder.stat().st_uid != os.getuid()
                or (folder / 'resources').is_symlink() or any(p.name not in allowed for p in folder.iterdir())):
            continue
        if all((folder / part).is_file() for part in (
                'ChatGPT', 'resources/linux-package-metadata.json', 'resources/webview.asar')):
            old.append(folder)
    old.sort(key=lambda d: (d / 'resources/webview.asar').stat().st_mtime_ns, reverse=True)
    previous = next((d for d in old if not (d / '.native-picker').exists()), None)
    for folder in old:
        if folder != previous:
            try:
                remove_idle(folder)
            except (OSError, ValueError):
                continue  # Busy, inaccessible or unrecognised. Keep it.
