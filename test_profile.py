"""Profile decisions use disposable locks and Linux process records."""
import os
from pathlib import Path
import socket
import tempfile
import time
from types import SimpleNamespace
import unittest
from unittest.mock import patch

import extra


class ProfileTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.lock = self.root / 'Codex/SingletonLock'
        self.lock.parent.mkdir()
        self.target = f'{socket.gethostname()}-4197'
        self.lock.symlink_to(self.target)
        self.proc = self.root / 'proc/4197'
        self.proc.mkdir(parents=True)
        self.enterContext(patch.object(extra, 'PROC', self.proc.parent))
        self.enterContext(patch.dict(os.environ, XDG_CONFIG_HOME=str(self.root), XDG_CACHE_HOME=str(self.root)))
        self.args = SimpleNamespace(prepare=False, sandbox=False)

    def owner(self, exe='/usr/lib/chatgpt/ChatGPT', tgid=4197, start=0):
        (self.proc / 'status').write_text(f'Name:\tChatGPT\nTgid:\t{tgid}\n')
        (self.proc / 'exe').symlink_to(exe)
        ticks = int(start * os.sysconf('SC_CLK_TCK'))
        (self.proc / 'stat').write_text('4197 (name ) here) S ' + '0 ' * 18 + str(ticks))

    def test_live_owner_stops_before_build(self):
        self.owner()
        with patch('extra.build') as build, patch('extra.recover') as help, patch('sys.argv', ['extra']):
            with self.assertRaises(SystemExit):
                extra.main()
            self.assertEqual(help.call_args.args[0], 'busy')
            build.assert_not_called()

    def test_clock_jump_with_existing_socket(self):
        self.owner()
        os.utime(self.lock, (1, 1), follow_symlinks=False)
        (self.lock.parent / 'SingletonSocket').touch()
        self.assertEqual(extra.profile_state(self.root), 'busy')

    def test_stale_startup_failure(self):
        self.owner('/usr/bin/python')
        with patch('extra.build', return_value=self.root), patch('subprocess.Popen') as start:
            start.return_value.wait.return_value = 1
            with self.assertRaisesRegex(ValueError, 'stale'):
                extra.launch(self.args)
        self.assertEqual(os.readlink(self.lock), self.target)

    def test_reused_thread_even_in_chatgpt(self):
        self.owner(tgid=4157)
        self.assertEqual(extra.profile_state(self.root), 'stale')

    def test_other_process_with_same_display_name(self):
        self.owner('/usr/bin/python')
        self.assertEqual(extra.profile_state(self.root), 'stale')

    def test_pre_boot_lock_reused_by_chatgpt(self):
        self.owner()
        os.utime(self.lock, (1, 1), follow_symlinks=False)
        self.assertEqual(extra.profile_state(self.root), 'stale')

    def test_same_boot_pid_reuse(self):
        with patch('extra.time.clock_gettime', return_value=100):
            self.owner(start=80)
            old = time.time() - 40
            os.utime(self.lock, (old, old), follow_symlinks=False)
            self.assertEqual(extra.profile_state(self.root), 'stale')

    def test_deleted_cached_executable_still_busy(self):
        self.owner('/cache/build-old/ChatGPT (deleted)')
        self.assertEqual(extra.profile_state(self.root), 'busy')

    def test_abandoned_lock_passed_intact_to_desktop(self):
        self.proc.rmdir()
        with patch('extra.build', return_value=self.root), patch('subprocess.Popen') as start:
            start.return_value.wait.return_value = 0
            extra.launch(self.args)
            start.assert_called_once()
        self.assertEqual(os.readlink(self.lock), self.target)

    def test_new_owner_during_build(self):
        self.proc.rmdir()
        def build(*args):
            self.proc.mkdir()
            self.owner()
            return self.root
        with patch('extra.build', build), patch('subprocess.Popen') as start:
            with self.assertRaisesRegex(ValueError, 'busy'):
                extra.launch(self.args)
            start.assert_not_called()

    def test_missing_process_metadata_is_uncertain(self):
        with self.assertRaisesRegex(ValueError, 'owner'):
            extra.profile_state(self.root)

    def test_unreadable_lock(self):
        with patch('os.readlink', side_effect=PermissionError()), self.assertRaisesRegex(ValueError, 'lock-access'):
            extra.profile_state(self.root)

    def test_bad_lock_does_not_launch(self):
        for target in [None, 'bad', self.target + '/1', socket.gethostname() + '-0']:
            self.lock.unlink()
            if target:
                self.lock.symlink_to(target)
            else:
                self.lock.touch()
            with self.subTest(target=target), self.assertRaisesRegex(ValueError, '^lock$'):
                extra.launch(self.args)
