"""Checks for the desktop launch and update boundaries."""
import os
import errno
import subprocess
from types import SimpleNamespace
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
                patch('sys.argv', ['extra']), patch('extra.build') as build, patch('extra.recover') as help:
            with self.assertRaises(SystemExit):
                extra.main()
            self.assertEqual(help.call_args.args[0], 'busy')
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
                patch('subprocess.Popen') as launch:
            launch.return_value.wait.side_effect = subprocess.TimeoutExpired('ChatGPT', 6)
            extra.main()
            launch.assert_called_once()
            base = self.root / 'chatgpt-desktop-extra/sandbox'
            env = launch.call_args.kwargs['env']
            self.assertEqual(Path(env['CODEX_HOME']), base / 'codex')
            self.assertEqual(Path(env['XDG_CONFIG_HOME']), base / 'config')
            self.assertNotIn('CODEX_SQLITE_HOME', env)
            self.assertNotIn('OPENAI_API_KEY', env)
            self.assertEqual(os.environ['CODEX_HOME'], '/shared')

    def test_incompatible_picker_keeps_original_chunk_and_themes(self):
        web = self.root / 'webview'
        assets = web / 'assets/async'
        assets.mkdir(parents=True)
        index = web / 'index.html'
        original = '<body><div id="root"></div></body>'
        index.write_text(original)
        source = 'const menu = {"data-model-picker-list":true, beforeModels:1}'
        chunk = assets / 'changed.js'
        chunk.write_text(source)
        self.assertFalse(extra.patch(web))
        self.assertEqual(chunk.read_text(), source)
        self.assertIn(extra.TAG, index.read_text())
        self.assertTrue((web / 'assets/desktop-extra.js').exists())

    def test_prepare_reports_partial_support_without_starting_any_ui(self):
        (self.root / '.native-picker').touch()
        with patch.dict(os.environ, XDG_CACHE_HOME=str(self.root)), \
                patch('extra.build', return_value=self.root), patch('subprocess.Popen') as start, \
                patch('sys.stderr') as stderr, self.assertRaises(SystemExit) as exit:
            extra.launch(SimpleNamespace(prepare=True, sandbox=False))
        self.assertEqual(exit.exception.code, 2)
        self.assertIn('picker', str(stderr.write.call_args_list))
        start.assert_not_called()

    def test_guidance_for_subprocess_and_os_errors(self):
        self.assertEqual(extra.classify(subprocess.CalledProcessError(1, 'asar', stderr=b'ENOSPC')), 'space')
        self.assertEqual(extra.classify(OSError(errno.EDQUOT, 'quota')), 'space')
        self.assertEqual(extra.classify(PermissionError()), 'access')
        self.assertEqual(extra.classify(FileNotFoundError()), 'missing')
        self.assertEqual(extra.classify(subprocess.TimeoutExpired('asar', 30)), 'archive')
        self.assertEqual(extra.classify(RuntimeError('sensitive details')), 'other')

    def test_desktop_crash_offers_guidance(self):
        with patch.dict(os.environ, XDG_CACHE_HOME=str(self.root), XDG_CONFIG_HOME=str(self.root)), \
                patch('extra.build', return_value=self.root), patch('subprocess.Popen') as app:
            app.return_value.wait.return_value = -11
            with self.assertRaisesRegex(ValueError, 'exit'):
                extra.launch(SimpleNamespace(prepare=False, sandbox=False))


if __name__ == '__main__':
    unittest.main()
