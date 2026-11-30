# Quadlet deployment

[Português do Brasil](pt-BR/QUADLET.md) · [English](QUADLET.md) · [Español (Argentina)](es/QUADLET.md)

**Status:** the local Quadlet package is available; migration to ColdLab is pending. This guide documents the checkout's installer and the later cutover boundary.

## Current package layout

- The package runs rootless under the systemd user manager with a Podman pod named `mysample` and a container named `mysample-web`.
- The container is published only on `127.0.0.1:18085`. Confirm this port is available in ColdLab before a future authorized cutover. Port `18082` is already used by the shared Nginx Sites service; leave that route unchanged until then.
- Web Bluetooth requires a secure browser context. A future authorized cutover can route the existing HTTPS proxy to the loopback service. The ColdLab migration and proxy change are still pending.

## Local commands

Run these from the MySample checkout as the rootless service account:

```sh
./mysample install
./mysample rollback
./mysample status
./mysample logs
./mysample stop
```

If MySample was already installed with a previous host port, run `./mysample stop` before `./mysample install`. This stops the existing pod so Podman can recreate it with the updated port mapping.

`install` requires a checkout with no tracked changes. It archives and builds the checked-out Git revision before restarting the service, saves the current image as the rollback image, installs the Quadlet files under `${XDG_CONFIG_HOME:-$HOME/.config}/containers/systemd`, reloads the user systemd manager and restarts `mysample-web.service`. Untracked files are not included in the build. `rollback` restores the saved image and restarts the service. `status`, `logs` and `stop` inspect or manage the user-level units.

After installation, check the local service and the revision it serves:

```sh
curl -fsS http://127.0.0.1:18085/release.json
```

The JSON `commit` should match the Git revision used for the image.

## Authentication

On first startup, the backend generates a private, one-time administrator bootstrap token at `/data/bootstrap-token`. As the rootless service account, read it with the package helper and use it in the interface to create the first administrator account:

```sh
./mysample bootstrap-token
```

The equivalent direct container command is:

```sh
podman exec mysample-web cat /data/bootstrap-token
```

The token is removed after it is used. Account passwords are stored as scrypt hashes. Login sessions are stored in SQLite on the persistent `mysample-state` volume. Private pages require authentication; the catalog remains public. The interface provides login and logout. Passkeys and TOTP are not included in this increment.

## Signed releases

The public GitHub repository hosts the MySample source. Signed release [v0.1.0](https://github.com/MarcioBulla/MySample/releases/tag/v0.1.0) was published on 2026-11-30 for commit `ef864b9`. Its assets include the Ed25519 public key, signed update manifest and detached signature. The manual workflow at `.github/workflows/release.yaml` publishes only when its `publish` input is explicitly enabled; the default is `false`. The workflow uses the `mysample-releases` environment, with the private signing key stored as `MYSAMPLE_RELEASE_PRIVATE_KEY` and the matching public key in `MYSAMPLE_RELEASE_PUBLIC_KEY`. The v0.1.0 GHCR image was verified as publicly pullable before publication.

The host keeps its own trusted public key file. Pin and review that PEM key independently before using a release; do not fetch trust material from the same release being verified. From the MySample checkout, check a tag and then explicitly apply it:

```sh
./mysample check-update v0.1.0 --public-key /abs/file.pem
./mysample update v0.1.0 --public-key /abs/file.pem
```

`check-update` verifies the release signature and image digest without applying the update. `update` verifies both again, saves the current image for rollback, installs the tagged image and restarts the service, then checks service health. If health validation fails, it restores the saved image and recovers the prior service. Review the tag and key before running either command. These commands do not deploy to ColdLab automatically and there is no automatic update process.

## Review before installation

Review the Git diff before installation. GitHub is the project's source repository. The local Quadlet install and ColdLab deployment are separate paths. Preserve MySample's independent Git history.

The ColdLab migration is a separate pending step. Before an authorized cutover, confirm `127.0.0.1:18085` is available and validate the HTTPS proxy path. If the image needs to be reverted, run `./mysample rollback`. If a cutover has already been authorized and the public route needs to be reverted, point the existing route back to the Sites service at `127.0.0.1:18082`. Do not change either route before that review and approval.
