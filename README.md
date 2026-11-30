# 🧪 MySample

MySample is a standalone Astro application for scientific records. **Input** is the authenticated workspace for organizing records. **Output** is the public catalog for presenting authorized information. Both belong to the same application and HTTP server. The current sample screens use fictional fixtures, and the catalog has no published records.

## ✨ Features

- 🌐 Responsive interface with pt-BR, English and es-AR routes, themes, keyboard-accessible dialogs and contextual Help.
- 🔐 First-administrator setup, sign-in and sign-out, SQLite-backed sessions and protected workspace routes.
- 🧪 Reagent grid with temporary in-memory editing, label previews, UID-only Data Matrix and PDF export.
- 🖨️ Bluetooth printing code for the NIIMBOT D11-H, pending validation on a physical printer.
- 📦 Local rootless Podman Quadlet package and signed GitHub release `v0.1.0`.

See [Features](docs/FEATURES.md) for the full inventory and [Work in progress](docs/WIP.md) for detailed implementation gaps. Both documents are also available in [Brazilian Portuguese](docs/pt-BR/FEATURES.md) and [Argentine Spanish](docs/es/FEATURES.md), with corresponding [pt-BR WIP](docs/pt-BR/WIP.md) and [es-AR WIP](docs/es/WIP.md) lists. Read the [architecture](docs/ARCHITECTURE.md), [development roadmap](docs/ROADMAP.md) and [verification evidence](docs/TESTING.md) for system boundaries and audit limits.

## 🚧 Work in progress

1. 🔐 Add account management, distinct administrator and regular-user roles, and record-level authorization.
2. 💾 Persist groups, samples, scientific documents, files, templates and revisions.
3. 🔎 Implement scientific calculations, scanner lookup, catalog publication, search and authorized downloads.
4. 🖨️ Validate discovery, transport, fit and print alignment on a physical NIIMBOT D11-H.
5. 🚀 Verify update, backup and recovery on the intended host, then complete the ColdLab deployment and HTTPS routing after approval.

## 🏗️ Architecture

```mermaid
flowchart LR
  Browser --> Node["Node HTTP server"]
  Node --> Login["Public sign-in and setup"]
  Node --> Gate["Single-administrator session gate"]
  Gate --> Input["Private Input workspace<br/>fictional fixtures"]
  Node --> Output["Public Output catalog<br/>empty listing and generic preview"]
  Gate <--> SQLite["SQLite<br/>one administrator and sessions"]
```

The `/catalog` route is public, but the sign-in screen does not link to the catalog or workspace. Distinct administrator and regular-user roles, record authorization and persistent scientific records are not implemented.

See [Architecture](docs/ARCHITECTURE.md) for runtime boundaries, the target design and audit limits.

## 📸 Screenshots

![Fictional demonstration of the MySample desktop workspace](docs/screenshots/overview-desktop.png)

The sample records in this screenshot are fictional.

## 🚀 Local Podman access

From a clean, committed checkout, install the rootless Quadlet package as the service account:

```sh
./mysample install
./mysample status
```

Open the local [sign-in page](http://127.0.0.1:18085/login). On first startup, read the one-time administrator token with `./mysample bootstrap-token` and enter it on the page to create the initial account. The token is removed after use. If upgrading an installation with the previous host port mapping, run `./mysample stop` before `./mysample install` so Podman can recreate the pod.

See the [Quadlet guide](docs/QUADLET.md), [Brazilian Portuguese guide](docs/pt-BR/QUADLET.md) or [Argentine Spanish guide](docs/es/QUADLET.md) for operating details. Local Quadlet use is separate from the pending ColdLab deployment and HTTPS cutover.

## 🧰 Development and validation

```sh
cd app
bun install --frozen-lockfile
bun run dev
```

The Astro development server previews the interface at [http://127.0.0.1:4321/](http://127.0.0.1:4321/). Use the Node backend or Quadlet to test authentication and protected routes.

```sh
cd app
bun run build
CHROMIUM_PATH=/usr/bin/chromium bun run test
cd ..
python3 -B -m unittest discover -s scripts
```

The latest local validation passed the Astro build, 16 browser tests and 3 updater tests, and generated 117 pages. The Quadlet definitions passed a generator dry run. The previously installed Quadlet returned HTTP 200 for the sign-in page, and the v0.1.0 manifest signature verified against the tracked public key. These checks did not validate a new container image build or a ColdLab deployment. Physical printer output and live update rollback recovery remain untested. See [Testing](docs/TESTING.md) for details.

## 🏷️ Release

The signed [v0.1.0 GitHub release](https://github.com/MarcioBulla/MySample/releases/tag/v0.1.0) represents commit `ef864b9`. The published release includes the public signing key, update manifest and detached signature.

Project source and history are on [GitHub](https://github.com/MarcioBulla/MySample).
