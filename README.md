# 🧪 MySample

MySample is a standalone Astro application for scientific records. **Input** is the authenticated workspace for organizing records. **Output** is the public catalog for presenting authorized information. Both belong to the same application and Node server. External browser access will use HTTPS through the existing reverse proxy, which forwards to the Node HTTP listener on loopback. The current sample screens use fictional fixtures, and the catalog has no published records.

## ✨ Features

- 🌐 Responsive interface with pt-BR, English and es-AR routes, themes, keyboard-accessible dialogs and contextual Help.
- 🔐 First-administrator setup, sign-in and sign-out, SQLite-backed sessions and protected workspace routes.
- 🧪 The reagent calculator parses formulas for molar mass. Manual molar-mass overrides and batch scaling calculate reagent mass from stoichiometry and purity on a 1 mol, 100% purity basis. Results and worksheets are not saved. Label previews, UID-only Data Matrix and PDF export are also available.
- 🖨️ Bluetooth printing code for the NIIMBOT D11-H, pending validation on a physical printer.
- 📦 Local rootless Podman Quadlet package and signed GitHub release `v0.1.0`.

See [Features](docs/FEATURES.md) for the full inventory and [Work in progress](docs/WIP.md) for detailed implementation gaps. Both documents are also available in [Brazilian Portuguese](docs/pt-BR/FEATURES.md) and [Argentine Spanish](docs/es/FEATURES.md), with corresponding [pt-BR WIP](docs/pt-BR/WIP.md) and [es-AR WIP](docs/es/WIP.md) lists. Read the [architecture](docs/ARCHITECTURE.md), [development roadmap](docs/ROADMAP.md) and [verification evidence](docs/TESTING.md) for system boundaries and audit limits.

## 🚧 Work in progress

1. 🔐 Add account management and backend-enforced roles: administrators can add sample records, while regular users can only view records they are authorized to access.
2. 💾 Persist groups, samples, scientific documents, files, templates and revisions.
3. 🔎 Implement scientific calculations, scanner lookup, catalog publication, search and authorized downloads.
4. 🖨️ Validate discovery, transport, fit and print alignment on a physical NIIMBOT D11-H.
5. 🚀 Verify update, backup and recovery on the intended host, then complete the ColdLab deployment and HTTPS routing after approval.

## 🏗️ Architecture

```mermaid
flowchart LR
  subgraph Clients["Client devices"]
    direction TB
    Browser(["Browser"])
    Printer(["NIIMBOT D11-H<br/>Bluetooth printer<br/>physical validation pending"])
    Browser <-->|"Web Bluetooth"| Printer
  end

  Proxy(["External HTTPS proxy"])

  subgraph App["MySample · Astro application"]
    direction LR
    Node["Node HTTP listener<br/>loopback"]
    Session{"Administrator session?"}
    SignIn(["Sign-in and setup"])
    Input["Input · private workspace<br/>fictional sample records"]
    Output["Output · public catalog<br/>empty catalog<br/>generic preview"]

    Node --> Session
    Session -->|Valid| Input
    Session -->|Missing| SignIn
    Node --> Output
  end

  SQLite[("SQLite<br/>Current: admin + sessions<br/>Planned index:<br/>NanoID · name · search<br/>fields")]
  Browser -->|"HTTPS"| Proxy
  Proxy -->|"HTTP · loopback"| Node
  Node <-->|"account/session state"| SQLite

  classDef browser fill:#e0f2fe,stroke:#0284c7,color:#082f49,stroke-width:2px;
  classDef application fill:#ede9fc,stroke:#7c3aed,color:#2e1065,stroke-width:2px;
  classDef authentication fill:#fef3c7,stroke:#d97706,color:#451a03,stroke-width:2px;
  classDef environment fill:#dcfce7,stroke:#16a34a,color:#052e16,stroke-width:2px;
  classDef storage fill:#ffedd5,stroke:#ea5808,color:#431407,stroke-width:2px;
  classDef hardware fill:#f1f5f9,stroke:#475569,color:#0f172a,stroke-width:2px;

  class Browser browser;
  classDef proxy fill:#f1f5f9,stroke:#64748b,color:#0f172a,stroke-width:2px,stroke-dasharray:5 5;
  class Proxy proxy;
  class Node application;
  class SignIn,Session authentication;
  class Input,Output environment;
  class SQLite storage;
  class Printer hardware;
  style Clients fill:transparent,stroke:#64748b,stroke-width:2px;
  style App fill:transparent,stroke:#64748b,stroke-width:2px;
```

The `/catalog` route is public, but the sign-in screen does not link to the catalog or workspace. Distinct administrator and regular-user roles, record authorization and persistent scientific records are not implemented. The planned SQLite sample index will store a NanoID, sample name and selected searchable fields; this is not implemented yet.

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
