# MySample architecture

[Português do Brasil](pt-BR/ARCHITECTURE.md) · [English](ARCHITECTURE.md) · [Español (Argentina)](es/ARCHITECTURE.md)

**Status** — Phases 0–1. Independent project and Git history. Reserved hostname: `mysample.marciobulla.com`. The local shell is the approval checkpoint for scientific functionality.

## Local discovery

- Read the [ColdLab Forgejo](https://docs.marciobulla.com/forgejo/), [Astro](https://docs.marciobulla.com/astro/), [Astro/Vue](https://docs.marciobulla.com/astro-vue/) and [Sites](https://docs.marciobulla.com/sites/) guides from the local execution environment. Cross-checked the service runbooks, installation report, image recipes, publisher and workflows in the adjacent ColdLab checkout.
- Inspected AutoBootWeb and its Astro/Vue sibling. Serena identified the network boundary, account and session functions in AutoBoot's Node server. Its login and account-security Vue views provide flow references. Reuse same-origin checks, scoped HttpOnly cookies with Secure in production, expiring opaque sessions, revocation and rotation, rate-limited scrypt verification, and WebAuthn/TOTP patterns after evaluating multi-user behavior and proxy/origin handling. The single-account file and in-memory map require adaptations for transactional storage and restart survival. Use Astro middleware and typed endpoints with server-side grants. Keep credentials and device/MQTT code outside MySample.
- Queried the existing ColdLab Graphify graph. The combined query for Forgejo, Astro and authentication yielded no matching nodes. The report is weighted toward built documentation assets. Used real service and source files for verification.
- `Label.zip` is the preserved standalone Eppendorf Label Studio V2 prototype. Its horizontal preview, three stock sizes (12 × 22/30/40 mm), tube volumes (0.5/1.5/2 mL), overlap controls, safety margin and raster concept inform Label. The production UID constraint supersedes the prototype's free-form ASCII serial. The prototype remains independent and its bytes are preserved. Other projects' prototypes and histories remain external references.

## Application and visual system

Astro emits static routes in Phase 1. TypeScript, reusable Astro components, shared CSS tokens and native dialogs implement the interface. Astro and Bun fit the baselines already used in ColdLab. CSS variables centralize sky-blue and neutral surfaces, semantic states, spacing, type, focus and light/dark colors. Native controls support keyboard interaction. Tailwind would add a parallel styling vocabulary for the current design. Vue is a candidate for a later interactive island if a state-heavy scientific control benefits from it.

The shell includes group navigation, a private fictional Test/Sample01 example, a blank editor, a unified Label workspace, a dedicated public layout with an empty catalog, and UI previews for access states. Top-bar actions are available throughout the workspace. The Guide renders a flowchart SVG, MathML, tables and technical examples. Mermaid source is shown as an example. Interactive Mermaid and future annotated screenshots can accompany the implemented tools.

Calculations uses Tabulator for temporary reagent data entry. The Label workspace shows the stock and rotation controls above a gallery of proportional flat labels and rotating tubes of three nominal Eppendorf profiles from `Label.zip`. Future container types can extend the profile list.

## Localization

Brazilian Portuguese uses the original paths. English and Argentine Spanish use `/en/` and `/es/`. Astro renders all three from shared components and translation catalogs. The language selector retains the current page and URL context. Keep each user-facing change synchronized across all three languages. The `localization` Codex agent is versioned with the project and uses Luna at medium reasoning.

## Roadmap

| Phase | Scope |
| --- | --- |
| 0 | Local discovery, design system and standalone architecture |
| 1 | Navigation, forms, scientific module previews and browser validation |
| 2 | Authentication, authorization and persistence |
| 3 | Groups, samples, scientific editor and revisions |
| 4 | Templates, spreadsheets and scientific calculations |
| 5 | Label, Print Label and scanner |
| 6 | Characterizations, genealogy and file management |
| 7 | Public catalog and explicit publication |
| 8 | Hermes and MCP |
| 9 | Production deployment, backup and recovery |

## Backend candidates

Evaluate a modular Astro SSR monolith using the Node adapter. Put web endpoints and MCP behind the same record-authorization policy. Evaluate PostgreSQL for concurrent multi-user transactions and SQLite for simple workstation use. MariaDB remains an SQL option if a future operational requirement supports it. Forgejo stores the source and delivery history. Nextcloud can hold backups. Use separately managed scientific data and file storage.

A physical UID is an immutable, cryptographically generated NanoID of exactly 16 characters from `0123456789ABCDEFGHJKMNPQRSTVWXYZ`. Enforce uniqueness and issuance within a transaction, with idempotency under retries. Data Matrix carries only that UID. A separately retained physical portion receives its own identity. Characterizations are on-demand records linked to their subject. For genealogy, maintain checked edges with an acyclicity invariant.

Consider typed editor snapshots and append-only revisions with actor, schema version and timestamps. Evaluate a private filesystem volume and an object store for scientific files. Keep file metadata in SQL with SHA-256, atomic upload finalization and authorization at download. Design consistent backups across SQL and file storage and test isolated recovery. Enforce explicit publication and revocation on the backend, including dependent files, derived records and test data. Hermes changes require human approval. MCP queries inherit scientific record permissions.

## Research before selection

- [Tiptap](https://tiptap.dev/docs/editor/getting-started/overview) layers an MIT core and optional commercial extensions on [MIT ProseMirror](https://github.com/ueberdosis/tiptap/blob/main/packages/pm/THIRD_PARTY_LICENSES.md). Tiptap reduces extension assembly. ProseMirror gives direct schema and transaction control. Test Markdown round trips, tables, figures, attachment references, citations, code, equation nodes and revisions before choosing.
- [Univer](https://univer.ai/about/) covers cells, formulas and recalculation in its Apache-2.0 core. Review XLSX and Pro boundaries, or use native JSON and CSV where sufficient. [HyperFormula](https://handsontable.com/docs/hyperformula/guide/licensing) is a headless alternative whose specific release needs licensing review. Tabulator is a candidate for an editable reagent grid, coupled with a separately evaluated formula engine as needed. Validate precision, units, dependencies, fractional stoichiometry and fixture reproducibility independently of the rendering library.
- [NiimBlue](https://github.com/MultiMote/niimbluelib) is a candidate for Web Bluetooth. Exercise the supported browser, exact firmware, raster width/offset, stock/orientation, and transport errors on the actual [NIIMBOT D11-H at 300 DPI](https://cdn-reichelt.de/documents/datenblatt/E910/NIIM_D11H-WS_ANL-EN.pdf).

## Forgejo validation and ColdLab registration

Use the existing single native Forgejo Runner under its dedicated `runner` Linux user and isolated rootless Podman OCI jobs. The host control endpoint is loopback. Jobs use the documented slirp4netns path `10.0.2.2:13000`. Forgejo itself uses a separate rootless account, PostgreSQL on a private network and persistent volumes. Pangolin ingress uses Newt. The Runner's backing ext4 mount is 32 GiB, with bounded workloads, approved named caches and sandboxed Chromium provisions. Keep socket and deployment secrets out of validation jobs.

The validation workflow follows the `sites-demo` push-to-`main` and manual triggers and the ColdLab exact-SHA authenticated checkout convention. It uses the existing browser-enabled pinned runner image for Chromium tests. The initial push run passed on the existing Runner with sandboxed Chromium. Keep capacity, limits, network and storage intact.

Existing static Astro delivery builds a checksummed archive and sends it to the restricted SSH publisher using a per-site identity and pinned host key. A later Astro SSR deployment needs a reviewed rootless service Quadlet, private persistent volumes, health checks, versioned rollback and an approved Pangolin route. The Phase 1 static site was registered with the existing ColdLab helper under site ID `mysample`. The vhost at `127.0.0.1:18082` accepts `mysample.marciobulla.com`. Registration provisioned the two repository deployment secrets and created an empty releases directory. Pushes validate the shell. An approved manual dispatch of the same workflow on `main` with `publish=true` publishes the verified static output through the dedicated SSH key. Forgejo passes the build through the browser suite before packaging it. The publisher verifies asset integrity and atomically changes the release pointer. The externally configured domain is verified with `/release.json`.
