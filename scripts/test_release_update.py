import json
from pathlib import Path
import subprocess
import tempfile
import unittest
from unittest.mock import patch

from scripts import release_update as updater

COMMIT = "a" * 40
OLD_COMMIT = "b" * 40
IMAGE = f"{updater.REGISTRY}@sha256:{'c' * 64}"


class ReleaseUpdateTest(unittest.TestCase):
    def test_accepts_only_stable_versions_and_expected_digest_registry(self):
        self.assertEqual(updater.manifest("1.0.0", COMMIT, IMAGE)["schema"], 1)
        for version, commit, image in [
            ("01.0.0", COMMIT, IMAGE),
            ("1.0.0-beta", COMMIT, IMAGE),
            ("1.0.0", "main", IMAGE),
            ("1.0.0", COMMIT, f"{updater.REGISTRY}:latest"),
            ("1.0.0", COMMIT, IMAGE.replace("mysample-web", "other")),
        ]:
            with self.subTest(version=version, commit=commit, image=image):
                with self.assertRaises(ValueError):
                    updater.manifest(version, commit, image)

    def test_verifies_signature_and_rejects_modified_manifest(self):
        with tempfile.TemporaryDirectory() as folder:
            private = Path(folder) / "signing.pem"
            public = Path(folder) / "public.pem"
            payload = Path(folder) / "update-manifest.json"
            signature = Path(folder) / "update-manifest.sig"
            updater.run("openssl", "genpkey", "-algorithm", "Ed25519", "-out", str(private))
            updater.run("openssl", "pkey", "-in", str(private), "-pubout", "-out", str(public))
            release = updater.manifest("1.0.0", COMMIT, IMAGE)
            payload.write_text(json.dumps(release))
            updater.run("openssl", "pkeyutl", "-sign", "-rawin", "-inkey", str(private),
                        "-in", str(payload), "-out", str(signature))
            with patch.object(updater, "fetch", side_effect=lambda url: (Path(folder) / url.split("/")[-1]).read_bytes()):
                self.assertEqual(updater.load_signed_release("v1.0.0", public), release)
                payload.write_text(json.dumps({**release, "commit": OLD_COMMIT}))
                with self.assertRaises(subprocess.CalledProcessError):
                    updater.load_signed_release("v1.0.0", public)

    def test_rolls_back_after_unhealthy_update(self):
        release = updater.manifest("1.0.0", COMMIT, IMAGE)
        with patch.object(updater.os, "geteuid", return_value=1000), \
             patch.object(updater, "live_commit", return_value=OLD_COMMIT), \
             patch.object(updater, "run") as run, \
             patch.object(updater, "restart_and_check", side_effect=[RuntimeError("unhealthy"), None]) as restart:
            with self.assertRaisesRegex(RuntimeError, "unhealthy"):
                updater.apply_release(release)
            run.assert_any_call("podman", "tag", updater.PREVIOUS, updater.CURRENT)
            restart.assert_called_with(OLD_COMMIT)
