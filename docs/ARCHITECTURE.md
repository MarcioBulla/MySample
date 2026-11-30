# MySample architecture

[Português do Brasil](pt-BR/ARCHITECTURE.md) · [English](ARCHITECTURE.md) · [Español (Argentina)](es/ARCHITECTURE.md)

## Current implementation

MySample is one Astro application with two environments. **Input** is the authenticated workspace for scientific records. Its current group, sample and editor screens use the fictional `Test / Sample01` fixture. **Output** is the scientific catalog for authorized information. Its current routes show an empty catalog and a generic record preview without fixture identifiers. Both use the same build, components, locale routing and Node HTTP server.

```mermaid
flowchart LR
  AstroBuild["Astro static build"] --> Node["Node HTTP server"]
  Browser --> Node
  Node --> Input["Input workspace"]
  Node --> Output["Output catalog shell"]
  Node --> Auth["Authentication and session gate"]
  Auth --> SQLite["auth.sqlite"]
```

| Boundary | Current behavior and source |
| --- | --- |
| Rendering | Astro generates static HTML in three locales. Shared components, CSS tokens and browser scripts provide the UI. The Node server serves the build and applies route access. [Astro configuration](../app/astro.config.mjs) · [Shell](../app/src/layouts/Shell.astro) · [Locale helpers](../app/src/i18n.ts) |
| HTTP | `GET /api/auth/status`, `POST /api/auth/setup`, `POST /api/auth/login` and `POST /api/auth/logout` are the application API. The server allowlists sign-in, catalog/preview and specified static assets, then checks a session for other pages. `/release.json` is a build artifact. Astro preview alone serves static pages and does not enforce the Node gate. [HTTP server](../app/server/index.mjs) |
| Identity | SQLite in WAL mode has `administrator` (one row with username, salt and password hash) and `sessions` (token hash and expiry). A one-time file token bootstraps the account. Passwords use scrypt. Sessions use opaque tokens and HttpOnly, SameSite=Strict cookies with Secure on HTTPS. Auth POSTs check origin, host and JSON. Setup and login have per-process throttling. [Authentication](../app/server/auth.mjs) |
| Scientific data | Static fixtures and in-memory tool state drive the screens. Browser storage holds theme, sidebar, label and roll preferences. Scientific tables, record permissions, revisions, file storage and publication state are planned. [Fixtures](../app/src/routes.ts) · [Editor preview](../app/src/components/SampleRecord.astro) |
| Runtime | Rootless Podman Quadlet maps host `127.0.0.1:18085` to container `8080` and mounts `mysample-state` at `/data`. GitHub releases provide signed update manifests. The ColdLab deployment and HTTPS cutover require approval. [Quadlet guide](QUADLET.md) |

## AutoBoot compatibility review

The adjacent AutoBootWeb checkout at `17eb796` implements its bootstrap, sign-in and session policy in `server.mjs` and deploys its API through `deploy/autobootweb-auth.container`. It uses a private JSON file for a single administrator and in-memory sessions. MySample uses a SQLite account and hashed persistent session tokens. The account fields, cookie contract and deployment differ. The setup-token lifecycle, scrypt handling and cookie policy are candidates for selective code or design reuse after adapting them to MySample. AutoBoot also has TOTP and passkey flows. Their adoption would require a separate review of identity binding, credential storage, origin checks and recovery. No accounts, credentials or sessions are shared.

## Target architecture

Input and Output share the same backend, scientific database, private file storage, identity and authorization policy. Input creates and organizes records. A backend publication decision exposes an approved projection in Output. Apply authorization to each record, revision and file operation. Deny access by default, enforce group and role permissions and keep demo records outside publication. Revocation must remove access to the record and its dependent content.

Start Input with a minimal generic record and add sections as needed. Keep human-readable codes separate from immutable physical UIDs. Issue unique 16-character Crockford Base32 UIDs transactionally, preserve identity on edits and assign new identities to duplicates or separately retained physical portions. Data Matrix carries the UID alone. Characterizations link to their source sample, and genealogy must reject cycles. Scientific database and attachment storage choices depend on concurrency, backup and recovery requirements.

See the [features](FEATURES.md), [work in progress](WIP.md), [development roadmap](ROADMAP.md) and [verification evidence](TESTING.md).
