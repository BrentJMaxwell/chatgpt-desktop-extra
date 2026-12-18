"""Exercise cache and archive guards against disposable files and real processes."""
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
import unittest

import archive
from housekeeping import prune


class CacheTests(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.cache = Path(tmp.name)

    def build(self, n):
        root = self.cache / ('build-%020x' % n)
        res = root / 'resources'
        res.mkdir(parents=True)
        shutil.copy('/usr/bin/sleep', root / 'ChatGPT')
        for p in [res / 'codex', res / 'linux-package-metadata.json', root / 'browser_crashpad_handler']:
            p.touch()
        (res / 'webview.asar').write_bytes(b'src="/assets/desktop-extra.js"')
        # The cleanup order must survive coarse filesystem timestamps in CI.
        os.utime(res / 'webview.asar', (1000 + n, 1000 + n))
        return root

    def active(self, root):
        proc = subprocess.Popen([root / 'ChatGPT', '60'])
        self.addCleanup(proc.wait)
        self.addCleanup(proc.terminate)
        return proc.pid

    def test_prune_preserves_running_previous_unknown_and_profile(self):
        old, busy, unknown, previous, current = [self.build(i) for i in range(5)]
        self.active(busy)
        (unknown / 'personal').touch()
        profile = self.cache / 'sandbox'
        profile.mkdir()
        link = self.cache / ('build-' + 'e'*20)
        link.symlink_to(profile)
        pid = self.active(current)
        (current / '.native-picker').touch()
        prune(self.cache, current, pid)
        self.assertTrue(old.exists())
        (current / '.native-picker').unlink()
        prune(self.cache, current, pid)
        self.assertFalse(old.exists())
        for kept in [busy, unknown, previous, current, profile, link]:
            self.assertTrue(kept.exists())

    def test_archive_keeps_unchanged_bytes_and_rejects_corruption(self):
        source = self.cache / 'input/webview/assets'
        source.mkdir(parents=True)
        index = source.parent / 'index.html'
        index.write_text('before')
        (source / 'other.js').write_text('reference')
        bundle = self.cache / 'sample.asar'
        subprocess.run(['asar','pack',source.parent.parent,bundle],check=True)
        def change(web):
            (web / 'index.html').write_text('after')
            return True
        self.assertTrue(archive.selective(bundle, self.cache / 'one/webview', change))
        subprocess.run(['asar','extract',bundle,self.cache / 'readback'],check=True)
        self.assertEqual((self.cache / 'readback/webview/index.html').read_text(), 'after')
        self.assertEqual((self.cache / 'readback/webview/assets/other.js').read_text(), 'reference')
        bad = bundle.read_bytes()[:-1] + b'!'
        bundle.write_bytes(bad)
        with self.assertRaisesRegex(ValueError, 'archive'):
            archive.prepare(bundle, self.cache / 'two/webview', change)
        self.assertEqual(bundle.read_bytes(),bad)
