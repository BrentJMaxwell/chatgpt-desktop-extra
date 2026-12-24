import hashlib
import io
import unittest
from unittest.mock import patch

from tools import mirror


class MirrorTest(unittest.TestCase):
    def test_binary_upload_declares_byte_length(self):
        payload = b"\x00\xffabc"
        with patch.object(mirror, "run", return_value="{}") as run:
            mirror.api("https://uploads.github.com/example", "POST", data=payload)
        args = run.call_args.args
        self.assertIn(("-H", "Content-Length: 5"), list(zip(args, args[1:])))
        self.assertEqual(run.call_args.kwargs["data"], payload)

    def test_bad_draft_does_not_block_next_release(self):
        page = b'[{"tag_name":"v2.0.0","draft":false},{"tag_name":"v1.0.0","draft":false}]'
        with patch.object(mirror, "urlopen", side_effect=[io.BytesIO(page), io.BytesIO(b"[]")]), \
                patch.object(mirror, "run", return_value='[[{"tag_name":"v1.0.0","draft":true}]]'), \
                patch.object(mirror, "copy_release", side_effect=[ValueError(), None]) as copy:
            with self.assertRaisesRegex(SystemExit, "v1.0.0"):
                mirror.main()
            self.assertEqual([c.args[0]["tag_name"] for c in copy.call_args_list],
                             ["v1.0.0", "v2.0.0"])

    def test_publish_only_after_verified_uploads_and_resume(self):
        files = {"a.zip": b"recipe", "a.pkg.tar.zst": b"package"}
        files["SHA256SUMS"] = "".join(
            f"{hashlib.sha256(data).hexdigest()}  {name}\n"
            for name, data in files.items()).encode()
        source = dict(tag_name="v1.2.3", name="Release", body="Notes", prerelease=True,
                      assets=[dict(name=n, size=len(b)) for n, b in files.items()])
        draft = dict(source, id=9, draft=True, assets=[])
        with patch.object(mirror, "download", side_effect=lambda t, n: files[n]), \
                patch.object(mirror, "ensure_tag"), patch.object(mirror, "api") as api:
            api.return_value = draft
            with self.assertRaises(ValueError):
                mirror.copy_release(source, draft)
            self.assertFalse(any(c.kwargs.get("draft") is False for c in api.call_args_list))
            draft["assets"] = [dict(name=n, digest="sha256:" + hashlib.sha256(b).hexdigest())
                               for n, b in files.items()]
            api.reset_mock()
            mirror.copy_release(source, draft)
            self.assertEqual(api.call_count, 2)
            self.assertEqual(api.call_args.kwargs, {"draft": False, "make_latest": "legacy"})
            files["a.zip"] = b"broken"
            api.reset_mock()
            with self.assertRaises(ValueError):
                mirror.copy_release(source, draft)
            api.assert_not_called()
