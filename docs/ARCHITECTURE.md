# MySample architecture

[Português do Brasil](pt-BR/ARCHITECTURE.md) · [English](ARCHITECTURE.md) · [Español (Argentina)](es/ARCHITECTURE.md)

## Current implementation

MySample is one Astro application with two environments. **Input** is the authenticated workspace for scientific records. Its current group, sample and editor screens use the fictional `Test / Sample01` fixture. **Output** is the scientific catalog for authorized information. Its current routes show an empty catalog and a generic record preview without fixture identifiers. Both use the same build, components, locale routing and Node server. External browser access is designed to use HTTPS through the existing reverse proxy, which forwards to the Node HTTP listener on loopback; the HTTPS route is still pending deployment approval.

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

| Boundary | Current behavior and source |
| --- | --- |
| Rendering | Astro generates static HTML in three locales. Shared components, CSS tokens and browser scripts provide the UI. The Node server serves the build and applies route access. [Astro configuration](../app/astro.config.mjs) · [Shell](../app/src/layouts/Shell.astro) · [Locale helpers](../app/src/i18n.ts) |
| HTTP | `GET /api/auth/status`, `POST /api/auth/setup`, `POST /api/auth/login` and `POST /api/auth/logout` are the application API. The server allowlists sign-in, catalog/preview and specified static assets, then checks a session for other pages. `/release.json` is a build artifact. Astro preview alone serves static pages and does not enforce the Node gate. [HTTP server](../app/server/index.mjs) |
| Identity | SQLite in WAL mode has `administrator` (one row with username, salt and password hash) and `sessions` (token hash and expiry). A one-time file token bootstraps the account. Passwords use scrypt. Sessions use opaque tokens and HttpOnly, SameSite=Strict cookies with Secure on HTTPS. Auth POSTs check origin, host and JSON. Setup and login have per-process throttling. [Authentication](../app/server/auth.mjs) |
| Scientific data | Static fixtures and in-memory tool state drive the screens. Browser storage holds theme, sidebar, label and roll preferences. Scientific tables, record permissions, revisions, file storage and publication state are planned. [Fixtures](../app/src/routes.ts) · [Editor preview](../app/src/components/SampleRecord.astro) |
| Runtime | Rootless Podman Quadlet maps the Node HTTP listener on host `127.0.0.1:18085` to container port `8080` and mounts `mysample-state` at `/data`. Local browser access uses HTTP. External browser access is designed to use HTTPS through the existing reverse proxy, which forwards HTTP to the loopback listener; this route is pending deployment approval. GitHub releases provide signed update manifests. [Quadlet guide](QUADLET.md) |

## AutoBoot compatibility review

The adjacent AutoBootWeb checkout at `17eb796` implements its bootstrap, sign-in and session policy in `server.mjs` and deploys its API through `deploy/autobootweb-auth.container`. It uses a private JSON file for a single administrator and in-memory sessions. MySample uses a SQLite account and hashed persistent session tokens. The account fields, cookie contract and deployment differ. The setup-token lifecycle, scrypt handling and cookie policy are candidates for selective code or design reuse after adapting them to MySample. AutoBoot also has TOTP and passkey flows. Their adoption would require a separate review of identity binding, credential storage, origin checks and recovery. No accounts, credentials or sessions are shared.

## Target architecture

Input and Output share the same backend, scientific database, private file storage, identity and authorization policy. Administrators can add scientific sample records. Regular users have read-only access to records they are authorized to view. Input creates and organizes records. A backend publication decision exposes an approved projection in Output. SQLite is planned to hold a searchable subset of sample metadata, including a NanoID, sample name and selected search fields. Keep this index distinct from the full scientific record and its attachments. Apply authorization to each record, revision and file operation. Deny access by default, enforce group and role permissions and keep demo records outside publication. Revocation must remove access to the record and its dependent content.

Start Input with a minimal generic record and add sections as needed. Keep human-readable codes and the database NanoID separate from immutable physical UIDs. Issue unique 16-character Crockford Base32 UIDs transactionally, preserve identity on edits and assign new identities to duplicates or separately retained physical portions. Data Matrix carries the physical UID alone. Characterizations link to their source sample, and genealogy must reject cycles. Attachment storage choices depend on concurrency, backup and recovery requirements.

See the [features](FEATURES.md), [work in progress](WIP.md), [development roadmap](ROADMAP.md) and [verification evidence](TESTING.md).
