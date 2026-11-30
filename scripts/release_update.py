"""Sign and apply immutable MySample image releases using a pinned Ed25519 key."""

import argparse
import fcntl
import json
import os
from pathlib import Path
import re
import subprocess
import tempfile
import time
from urllib.request import Request, urlopen

REPOSITORY = "MarcioBulla/MySample"
REGISTRY = "ghcr.io/marciobulla/mysample-web"
CURRENT = "localhost/mysample-web:current"
PREVIOUS = "localhost/mysample-web:previous"
SERVICE = "mysample-web.service"
ENDPOINT = "http://127.0.0.1:18085/release.json"
VERSION = re.compile(r"(?:0|[1-9][0-9]*)\.(?:0|[1-9][0-9]*)\.(?:0|[1-9][0-9]*)")


def run(*arguments, **options):
    return subprocess.run(arguments, check=True, **options)


def manifest(version, commit, image):
    if not VERSION.fullmatch(version) or not re.fullmatch(r"[a-f0-9]{40}", commit):
        raise ValueError("Invalid stable version or Git revision")
    if not re.fullmatch(re.escape(REGISTRY) + r"@sha256:[a-f0-9]{64}", image):
        raise ValueError("Expected an immutable MySample GHCR image reference")
    return {"schema": 1, "version": version, "commit": commit, "image": image}


def fetch(url, maximum=65536):
    request = Request(url, headers={"User-Agent": "MySample-release-updater"})
    with urlopen(request, timeout=15) as response:
        body = response.read(maximum + 1)
    if len(body) > maximum:
        raise ValueError("Release asset exceeds the allowed size")
    return body


def load_signed_release(tag, public_key):
    if not tag.startswith("v") or not VERSION.fullmatch(tag[1:]):
        raise ValueError("Expected a stable release tag such as v1.0.0")
    base = f"https://github.com/{REPOSITORY}/releases/download/{tag}"
    with tempfile.TemporaryDirectory(prefix="mysample-release-") as folder:
        payload = Path(folder) / "update-manifest.json"
        signature = Path(folder) / "update-manifest.sig"
        payload.write_bytes(fetch(f"{base}/{payload.name}"))
        signature.write_bytes(fetch(f"{base}/{signature.name}"))
        run("openssl", "pkeyutl", "-verify", "-rawin", "-pubin", "-inkey", str(public_key),
            "-in", str(payload), "-sigfile", str(signature), stdout=subprocess.DEVNULL)
        data = json.loads(payload.read_bytes())
    expected = manifest(tag[1:], data["commit"], data["image"])
    if data != expected:
        raise ValueError("Manifest schema or version does not match the requested release")
    return expected


def live_commit():
    commit = json.loads(fetch(ENDPOINT, maximum=4096))["commit"]
    if not re.fullmatch(r"[a-f0-9]{40}", commit):
        raise ValueError("Unexpected running release revision")
    return commit


def restart_and_check(commit):
    run("systemctl", "--user", "restart", SERVICE)
    for _ in range(15):
        try:
            if live_commit() == commit:
                return
        except (OSError, ValueError, KeyError):
            pass
        time.sleep(1)
    raise RuntimeError(f"Service did not report revision {commit}")


def apply_release(release):
    if os.geteuid() == 0:
        raise ValueError("Run the updater as the rootless service account")
    run("systemctl", "--user", "is-active", "--quiet", SERVICE)
    old_commit = live_commit()
    if old_commit == release["commit"]:
        print(f"Already running {old_commit}", flush=True)
        return
    run("podman", "pull", release["image"])
    run("podman", "tag", CURRENT, PREVIOUS)
    run("podman", "tag", release["image"], CURRENT)
    try:
        restart_and_check(release["commit"])
    except BaseException:
        print(f"Update failed; restoring {old_commit}", flush=True)
        run("podman", "tag", PREVIOUS, CURRENT)
        restart_and_check(old_commit)
        raise
    print(f"Installed {release['version']} ({release['commit']})", flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    modes = parser.add_subparsers(dest="mode", required=True)
    signer = modes.add_parser("sign")
    for name in ("version", "commit", "image", "key", "output"):
        signer.add_argument(f"--{name}", required=True)
    for mode in ("check", "apply"):
        operation = modes.add_parser(mode)
        operation.add_argument("tag")
        operation.add_argument("--public-key", required=True, type=Path)
    args = parser.parse_args()
    if args.mode == "sign":
        folder = Path(args.output)
        folder.mkdir(parents=True, exist_ok=True)
        payload = folder / "update-manifest.json"
        payload.write_text(json.dumps(manifest(args.version, args.commit, args.image), sort_keys=True) + "\n")
        run("openssl", "pkeyutl", "-sign", "-rawin", "-inkey", args.key,
            "-in", str(payload), "-out", str(folder / "update-manifest.sig"))
        return
    release = load_signed_release(args.tag, args.public_key)
    if args.mode == "check":
        print(json.dumps(release, indent=2))
        return
    lock_path = Path(os.environ["XDG_RUNTIME_DIR"]) / "mysample-maintenance.lock"
    with lock_path.open("a") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        apply_release(release)


if __name__ == "__main__":
    try:
        main()
    except (OSError, ValueError, KeyError, RuntimeError, subprocess.CalledProcessError) as error:
        raise SystemExit(str(error)) from None
