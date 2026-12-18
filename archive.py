"""Selective repack of plain Electron ASAR archives in a private staging directory."""
import hashlib
import json
import mmap
import shutil
import struct
import subprocess


class Unsupported(Exception):
    """Use Electron's normal extractor for other layouts."""


def entries(tree, prefix=''):
    for name, item in tree['files'].items():
        if name in ('', '.', '..') or '/' in name:
            raise ValueError('layout')
        if 'files' in item:
            yield from entries(item, prefix + name + '/')
        elif set(item) == {'offset', 'size', 'integrity'}:
            yield prefix + name, item
        else:
            raise Unsupported


def digest(data):
    return hashlib.sha256(data).hexdigest()


def selective(archive, web, patch):
    output = archive.with_suffix('.next')
    with archive.open('rb') as src, mmap.mmap(src.fileno(), 0, access=mmap.ACCESS_READ) as data:
        # Chromium Pickle encodes a size record followed by a padded UTF-8 JSON record.
        marker, size, length, count = struct.unpack_from('<IIII', data)
        base = size + 8
        if marker != 4 or size != length + 4 or not 0 <= length - count - 4 < 4 or base > len(data):
            raise Unsupported
        tree = json.loads(data[16:16 + count])
        (web / 'assets').mkdir(parents=True)
        matches = []
        for name, item in entries(tree):
            pos = base + int(item['offset'])
            end = pos + item['size']
            if not base <= pos <= end <= len(data):
                raise ValueError('layout')
            if item['integrity'].get('algorithm') != 'SHA256':
                raise Unsupported
            if digest(memoryview(data)[pos:end]) != item['integrity']['hash']:
                raise ValueError('archive')
            if name == 'webview/index.html':
                (web / 'index.html').write_bytes(data[pos:end])
            elif name.startswith('webview/assets/') and name.endswith('.js') and (
                    data.find(b'data-model-picker-list', pos, end) >= 0 and
                    data.find(b'beforeModels', pos, end) >= 0):
                matches.append((name, pos, end))
        if len(matches) == 1:
            name, pos, end = matches[0]
            target = web.parent / name
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_bytes(data[pos:end])
        compatible = patch(web)
        # Existing offsets stay valid. Append just the changed files and new assets.
        payload = bytearray()
        for path in sorted(web.rglob('*')):
            if not path.is_file():
                continue
            content = path.read_bytes()
            if len(content) >= 4194304:
                raise Unsupported
            checksum = digest(content)
            folder = tree
            for part in path.relative_to(web.parent).parts[:-1]:
                folder = folder['files'][part]
            folder['files'][path.name] = dict(size=len(content), offset=str(len(data)-base+len(payload)),
                integrity=dict(algorithm='SHA256', blockSize=4194304, hash=checksum, blocks=[checksum]))
            payload.extend(content)
        raw = json.dumps(tree, separators=(',', ':'), ensure_ascii=False).encode()
        body = raw + bytes(-len(raw) % 4)
        prefix = struct.pack('<IIII', 4, len(body)+8, len(body)+4, len(raw)) + body
        with output.open('xb') as dest:
            dest.write(prefix)
            dest.write(memoryview(data)[base:])
            dest.write(payload)
        with output.open('rb') as dest, mmap.mmap(dest.fileno(), 0, access=mmap.ACCESS_READ) as result:
            if (result[:len(prefix)] != prefix or result[-len(payload):] != payload or
                    digest(memoryview(result)[len(prefix):-len(payload)]) != digest(memoryview(data)[base:])):
                raise ValueError('archive')
    subprocess.run(['/usr/bin/asar', 'list', output], check=True,
                   stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)
    output.replace(archive)
    return compatible


def prepare(archive, web, patch):
    try:
        return selective(archive, web, patch)
    except Unsupported:
        if web.exists():
            shutil.rmtree(web)
        subprocess.run(['/usr/bin/asar', 'extract', archive, web.parent], check=True, stderr=subprocess.PIPE)
        compatible = patch(web)
        subprocess.run(['/usr/bin/asar', 'pack', web.parent, archive], check=True, stderr=subprocess.PIPE)
        return compatible
