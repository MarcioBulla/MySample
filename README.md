# 🧪 MySample

MySample is a standalone Astro application for scientific records. **Input** is the authenticated workspace for organizing records. **Output** provides printable scientific sheets for saved records and their portions. Both belong to the same application and Node server. External browser access will use HTTPS through the existing reverse proxy, which forwards to the Node HTTP listener on loopback.

[Try the interactive demo](https://marciobulla.github.io/MySample/en/) · [Download the sample sheet (PDF)](docs/examples/TEST-DEMO-001.pdf)

The demo opens directly at the workspace without sign-in. Create and edit sample records, try the scanner, and explore two fictional mixed oxide batches with filled synthesis worksheets, furnace ramps and separate inspection and archive notes. Choose **Edit**, **Save**, then **Export PDF**. Demo data is kept in browser local storage and can be cleared with **Reset demo**. The demo does not use SQLite or online chemical lookup. QR links identify the record in the current browser. Locally created records are unavailable on other devices.

## 🚧 Work in progress

1. 🔐 Add multi-user account management and backend-enforced roles: administrators can add sample records, while regular users can only view records they are authorized to access.
2. 💾 Expand persistence to scientific files, templates, revisions and richer record data.
3. 🔎 Validate camera scanning on physical phones and complete publication of authorized records and downloads.
4. 🖨️ Check Bluetooth discovery and transport across browsers and verify alignment on other label sizes.
5. 🚀 Verify update, backup and recovery on the intended host, then complete the ColdLab deployment and HTTPS routing after approval.
6. ✍️ Suggest rewrites for sample and portion notes for the author to review.
7. 🌐 Automatically translate scientific records into the reader’s language while preserving the original text and scientific notation.

## ✨ Features

- 🌐 Responsive interface with pt-BR, English and es-AR routes, themes, keyboard-accessible dialogs and contextual Help. Theme colors and date/time preferences are stored per browser. The sidebar opens by default on wide screens. Use the arrow below the logo to toggle it. It collapses at 1100 px and switches to a drawer at 800 px.
- 🔐 First-administrator setup, SQLite-backed sessions and protected workspace routes. Sign in with username and passkey without a password, or username and password; the password route also requires TOTP when TOTP is enrolled. Before enrolling a factor, username and password are sufficient. WebAuthn requires HTTPS or localhost.
- 🧪 Scientific sample metadata is indexed in SQLite and each record document is persisted as MDX. Printable sheets include an optional browser-stored logo and an authenticated link to the record. PDF validation covered test records with 0, 2 and 24 portions, logo and long-title layout; generated vector codes were digitally decoded at 300 dpi. The reagent calculator prioritizes a bundled, versioned catalog, then cross-references PubChem and NCI/CADD for name or formula lookups. SQLite persists resolved reagent data and lookup caches. Suggestions are applied only after selection; a formula match alone provides composition evidence, not chemical identity. Manual molar-mass overrides and batch scaling calculate mass from stoichiometry and purity on a 1 mol, 100% purity basis. Calculated masses and calculator worksheets are not saved. Label previews, UID-only Data Matrix and PDF export are also available.
- 📷 Scanner uses ZXing-C++ WebAssembly to read photographed Data Matrix labels, QR record links, pasted images, image uploads and manual IDs. Manual lookup suggests samples and portions by ID, name, TAG or LIN. The global search uses RapidFuzz for typo-tolerant name, TAG and LIN matching. Selecting **Look up** opens the record or portion. Camera access requires HTTPS or localhost. Phone camera hardware still needs validation.
- 🖨️ NIIMBOT D11-H label printing. The printed demo label fit a 1.5 mL Eppendorf tube and its Data Matrix was readable from a phone photo.
- 📦 Local rootless Podman Quadlet package and [signed GitHub releases](https://github.com/MarcioBulla/MySample/releases/latest).

See [Features](docs/FEATURES.md) for the full inventory and [Work in progress](docs/WIP.md) for detailed implementation gaps. Both documents are also available in [Brazilian Portuguese](docs/pt-BR/FEATURES.md) and [Argentine Spanish](docs/es/FEATURES.md), with corresponding [pt-BR WIP](docs/pt-BR/WIP.md) and [es-AR WIP](docs/es/WIP.md) lists. Read the [architecture](docs/ARCHITECTURE.md), [development roadmap](docs/ROADMAP.md) and [verification evidence](docs/TESTING.md) for system boundaries and audit limits.

### Sample sheets

Open a saved record and select **Export PDF**. Select a PNG, JPEG, SVG, EPS or PDF logo in **Settings → General → Record printing**. MySample processes and stores the logo in this browser. For a PDF logo, the first page appears in every sheet header. Browser storage and available memory determine the practical size limit. Every A4 page repeats the instance address, a clickable QR link to the main record, the main Data Matrix and the page count. Open the application through its shared HTTPS address before exporting a document intended for other devices. The QR uses the current browser origin and locale. Opening it requires a valid session.

PDF and EPS logo conversion uses [GhostPDL WebAssembly](https://github.com/okathira/ghostpdl-wasm) (AGPL-3.0-or-later). SVGs with text, embedded images, stylesheets or filters use a browser-rendered image in the exported document.

Portions use their existing IDs and keep their own notes until the next portion. The linked record list opens each portion directly. Ramps remain vector charts. Attachments are downloadable in the authenticated reader and listed by filename in the PDF. Unknown MDX components are preserved as inert source. The existing 2 MB MDX size limit applies to the complete record.

## 🏗️ Architecture

```mermaid
flowchart LR
  subgraph Clients["Client devices"]
    direction TB
    Browser(["Browser"])
    Printer(["NIIMBOT D11-H<br/>Bluetooth printer<br/>1.5 mL fit verified"])
    Browser <-->|"Web Bluetooth"| Printer
  end

  Proxy(["External HTTPS proxy"])

  subgraph App["MySample · Astro application"]
    direction LR
    Node["Node HTTP listener<br/>loopback"]
    Session{"Administrator session?"}
    SignIn(["Sign-in and setup"])
    Input["Input · authenticated workspace<br/>MDX sample records"]
    Output["Output · printable record sheets<br/>record and portion views"]

    Node --> Session
    Session -->|Valid| Input
    Session -->|Missing| SignIn
    Input -->|Export PDF| Output
  end

  SQLite[("SQLite<br/>Current: admin, sessions,<br/>versioned reagent catalog/cache<br/>sample and portion index")]
  Node <--> Documents[("MDX documents")]
  Catalog["Bundled reagent catalog<br/>version 1"]
  Browser -->|"HTTPS"| Proxy
  Proxy -->|"HTTP · loopback"| Node
  Node <-->|"account/session + reagent state"| SQLite
  Node <-->|"HTTPS · name/formula lookup"| PubChem["PubChem<br/>Autocomplete + PUG REST"]
  Node <-->|"HTTPS · name/formula resolution"| NCICADD["NCI/CADD<br/>Chemical Identifier Resolver"]
  Catalog -->|"seed and update"| SQLite

  classDef browser fill:#e0f2fe,stroke:#0284c7,color:#082f49,stroke-width:2px;
  classDef application fill:#ede9fc,stroke:#7c3aed,color:#2e1065,stroke-width:2px;
  classDef authentication fill:#fef3c7,stroke:#d97706,color:#451a03,stroke-width:2px;
  classDef environment fill:#dcfce7,stroke:#16a34a,color:#052e16,stroke-width:2px;
  classDef storage fill:#ffedd5,stroke:#ea5808,color:#431407,stroke-width:2px;
  classDef hardware fill:#f1f5f9,stroke:#475569,color:#0f172a,stroke-width:2px;
  classDef provider fill:#f1f5f9,stroke:#64748b,color:#0f172a,stroke-width:2px;

  class Browser browser;
  classDef proxy fill:#f1f5f9,stroke:#64748b,color:#0f172a,stroke-width:2px,stroke-dasharray:5 5;
  class Proxy proxy;
  class Node application;
  class SignIn,Session authentication;
  class Input,Output environment;
  class SQLite,Documents storage;
  class Printer hardware;
  class PubChem provider;
  class NCICADD provider;
  class Catalog provider;
  style Clients fill:transparent,stroke:#64748b,stroke-width:2px;
  style App fill:transparent,stroke:#64748b,stroke-width:2px;
```

The authenticated workspace reads saved MDX documents using the sample and portion index in SQLite. Sample lists show each portion as its own row with its ID, TAG, LIN, date, group, and parent author. The original sample row retains group actions. Account settings provide an optional author name for new records, falling back to the login name when blank. A sheet can include linked portion records, an optional logo saved in the browser, and an authenticated QR link to the record. PDF export was tested with records containing 0, 2 and 24 portions, a long title and the logo; vector codes were digitally decoded at 300 dpi. Multi-user roles and record-level authorization are not implemented, and there is no public catalog route. Account settings let users register/remove passkeys and configure or disable TOTP. Sign in with username and a passkey without entering a password. Username/password sign-in is also available while TOTP is not enabled; when TOTP is enabled, that route requires a current six-digit code. Before enrolling any factor, username and password are sufficient. WebAuthn requires HTTPS or localhost. Registering the first passkey requires the current password; if TOTP is enabled, it also requires a current six-digit TOTP code. For additional passkeys, users can authorize registration with an existing passkey, or with the current password and a current TOTP code when TOTP is enabled. Every registration requires WebAuthn user verification. To enroll TOTP, users with a registered passkey must verify with that passkey; users without a passkey must enter the current password. Both paths require confirmation with a current six-digit code. Changing a password can be authorized with a registered passkey, or with the current password and a current TOTP code when TOTP is enabled. Removing a passkey requires the current password and, when TOTP is enabled, a current six-digit TOTP code. Disabling TOTP requires the current password alone after sign-in; if TOTP is the only enrolled factor and is lost, there is no recovery-code flow. Passkey challenges are single-use, expire after five minutes, and are bound to the signed-in session, origin and relying-party ID. SQLite stores passkey and TOTP data; TOTP secrets are encrypted with AES-256-GCM using a key file in the same persistent data volume. Theme colors and time-zone/date preferences are stored in each browser. Reagent identification prioritizes a bundled versioned catalog and cross-references PubChem/NCI-CADD for other queries; SQLite stores resolved reagent data and lookup caches with a 7-day default TTL, adjustable in **Settings → General → PubChem**. Results are applied to a calculator row only after selection, and a molecular-formula match alone is evidence of composition, not identity.

See [Architecture](docs/ARCHITECTURE.md) for runtime boundaries, the target design and audit limits.

## 📸 Screenshots

Application screenshots were captured in Chromium using the English interface and a temporary account. PDF previews show actual exported sample records. The scanner decoded a phone photo of a printed Data Matrix label and matched `TEST-DEMO-001`. Select an image to see it at full size.

| **Overview** | **Samples and portions** |
| --- | --- |
| ![Application overview](docs/screenshots/0.3.0/overview.png) | ![Samples and portions](docs/screenshots/0.3.0/records.png) |
| **Scientific notebook** | **Global search** |
| ![Scientific notebook with synthesis worksheet and furnace ramp](docs/screenshots/0.3.0/notebook.png) | ![Global search](docs/screenshots/0.3.0/find.png) |
| **PDF · Sample record (page 1)** | **PDF · Portions (page 3)** |
| ![PDF sample record, page 1](docs/screenshots/0.3.0/pdf-record.png) | ![PDF portions, page 3](docs/screenshots/0.3.0/pdf-portions.png) |
| **Scanner result** | **Furnace ramp** |
| ![Data Matrix scanner result](docs/screenshots/0.3.0/scan.png) | ![Furnace ramp](docs/screenshots/0.3.0/thermal-chart.png) |
| **Label simulation** | **Synthesis calculator** |
| ![Label simulation](docs/screenshots/0.3.0/labels.png) | ![Synthesis calculator](docs/screenshots/0.3.0/calculator.png) |
| **General settings** | **Account and security** |
| ![General settings](docs/screenshots/0.3.0/preferences.png) | ![Account and security](docs/screenshots/0.3.0/account.png) |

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

The Astro build generates 120 localized pages. Run the browser suite above to check saved sample sheets and the other application workflows. The Quadlet definitions passed a generator dry run. The local Podman service returns HTTP 200 for sign-in; the v0.1.0 manifest signature verified against the tracked public key. In the local container, PUG REST returned data for Titanium isopropoxide and CID 16211566 for formula `FeH18N3O18`. NCI/CADD timed out from the host and container; provider integration and fallback behavior are covered by fixture-based tests, but live NCI/CADD egress remains unverified. Other label sizes, live update rollback recovery and ColdLab deployment remain untested. See [Testing](docs/TESTING.md) for details.

## 🏷️ Release

The signed [v0.3.0 GitHub release](https://github.com/MarcioBulla/MySample/releases/tag/v0.3.0) includes the public signing key, update manifest, and detached signature. See the [v0.3.0 release notes](docs/releases/0.3.0.md) or the [latest GitHub release](https://github.com/MarcioBulla/MySample/releases/latest).

Project source and history are on [GitHub](https://github.com/MarcioBulla/MySample).
