"""Checks for the desktop launch and update boundaries."""
import os
from pathlib import Path
import socket
import tempfile
import unittest
from unittest.mock import patch

import extra


class LaunchTests(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.root = Path(folder.name)
        self.lock = self.root / 'Codex/SingletonLock'
        self.lock.parent.mkdir()

    def test_live_owner_stops_launch_before_build(self):
        self.lock.symlink_to(f'{socket.gethostname()}-{os.getpid()}')
        with patch.dict(os.environ, XDG_CONFIG_HOME=str(self.root), XDG_CACHE_HOME=str(self.root)), \
                patch('sys.argv', ['extra']), patch('extra.build') as build:
            with self.assertRaisesRegex(ValueError, 'already open'):
                extra.main()
            build.assert_not_called()

    def test_foreign_lock_preserved(self):
        self.lock.symlink_to('another-computer-1234')
        self.assertTrue(extra.profile_busy(self.root))
        self.assertTrue(self.lock.is_symlink())

    def test_sandbox_uses_separate_state_even_with_live_shared_profile(self):
        self.lock.symlink_to(f'{socket.gethostname()}-{os.getpid()}')
        with patch.dict(os.environ, XDG_CONFIG_HOME=str(self.root), XDG_CACHE_HOME=str(self.root),
                        OPENAI_API_KEY='test', CODEX_HOME='/shared', CODEX_SQLITE_HOME='/shared'), \
                patch('sys.argv', ['extra', '--sandbox']), patch('extra.build', return_value=self.root), \
                patch('os.chdir'), patch('os.execv') as launch:
            extra.main()
            launch.assert_called_once()
            base = self.root / 'chatgpt-desktop-extra/sandbox'
            self.assertEqual(Path(os.environ['CODEX_HOME']), base / 'codex')
            self.assertEqual(Path(os.environ['XDG_CONFIG_HOME']), base / 'config')
            self.assertNotIn('CODEX_SQLITE_HOME', os.environ)
            self.assertNotIn('OPENAI_API_KEY', os.environ)

    def test_incompatible_picker_cannot_publish_an_incomplete_build(self):
        web = self.root / 'webview'
        assets = web / 'assets/async'
        assets.mkdir(parents=True)
        index = web / 'index.html'
        original = '<body><div id="root"></div></body>'
        index.write_text(original)
        (assets / 'changed.js').write_text(extra.MARKER)
        with self.assertRaisesRegex(ValueError, 'Model menu changed'):
            extra.patch(web)
        self.assertEqual(index.read_text(), original)
        self.assertFalse((web / 'assets/desktop-extra.js').exists())


if __name__ == '__main__':
    unittest.main()
