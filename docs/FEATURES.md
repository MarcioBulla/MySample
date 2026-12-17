# Features

[Português do Brasil](pt-BR/FEATURES.md) · [English](FEATURES.md) · [Español (Argentina)](es/FEATURES.md)

Features available in the audited checkout. Bluetooth printing has a working code path and still needs physical validation.

[Work in progress](WIP.md) · [Verification](TESTING.md)

## Application foundation and design

- Unified Astro application, shared UI components and design tokens, global top bar with Scan, New Group and New Sample, collapsible sidebar, dialogs and contextual menus.
- Desktop, tablet and mobile viewport behavior, light/dark/system themes, customizable light/dark colors and OLED black, locale switching and navigation in pt-BR, en and es-AR. Theme colors, date/time zone preferences, and other browser preferences are local to each browser.
- Empty states, keyboard focus and Escape behavior, and automated accessibility checks on representative views.

## Authentication and authorization

- First-administrator bootstrap, persistent SQLite sessions and route protection through the Node server. Sign in with username and passkey without a password. Username/password sign-in is also available while TOTP is not enabled; when TOTP is enabled, that route requires a current six-digit code. Before enrolling any factor, username and password are sufficient. In Account settings, users can register/remove passkeys and manage TOTP. Password changes can be authorized with a registered passkey, or with the current password and a current TOTP code when TOTP is enabled. WebAuthn requires HTTPS or localhost. Registering the first passkey requires the current password; if TOTP is enabled, it also requires a current six-digit TOTP code. Additional passkeys can be registered with an assertion from an existing passkey, or with the current password and a current TOTP code when TOTP is enabled. Every registration requires WebAuthn user verification. To enroll TOTP, users with a registered passkey must verify with that passkey; users without one must enter the current password. Both paths require confirmation with a current six-digit code. Passkey removal requires the current password and, when TOTP is enabled, a current six-digit TOTP code. TOTP can be disabled with the current password alone after sign-in; if TOTP is the only enrolled factor and is lost, there are no recovery codes. Passkey and TOTP data are stored in SQLite; TOTP secrets are encrypted at rest with AES-256-GCM and a key file in the same persistent data volume.

## Scientific tools and physical validation

- Temporary Tabulator reagent editing, row management and locale-aware numeric input. Exact matches in the bundled, source-versioned catalog are prioritized; other name or formula lookups cross-reference PubChem and NCI/CADD. SQLite persists resolved reagent data and lookup caches with configurable validity (7 days by default, adjustable in Settings → PubChem). Candidates are applied only after selection, and formula-only matches indicate composition rather than chemical identity. The formula parser calculates molar mass. Manual overrides and batch scaling calculate reagent mass from stoichiometry and purity on a 1 mol, 100% purity basis. Calculated results are not persisted and worksheets cannot be saved.
- Label preview with three nominal tube profiles, rotation, sizing, editable label text, ECC 200 Data Matrix containing the fixture UID, PDF download and browser-local print preferences.
- **Implemented with validation pending** — NIIMBOT D11-H Bluetooth connection and send path. Browser tests use simulated device behavior. Validate discovery, firmware, transport errors, fit and print alignment on a physical printer.

## Sample sheets and operations

- Authenticated sample records and groups. Sample metadata and portion identifiers are indexed in SQLite; record documents are persisted as MDX. Printable sheets include an optional browser-stored logo and authenticated QR links to records. PDF export was tested with records containing 0, 2 and 24 portions, a long title and the logo; vector codes were digitally decoded at 300 dpi. Persistence across reloads and authenticated links were also verified.
- Local rootless Podman service, signed release assets for v0.1.0, and automated release verification/rollback logic with test fixtures. The published release and checkout represent different revisions.
