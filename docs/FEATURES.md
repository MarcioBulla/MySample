# Features

[Português do Brasil](pt-BR/FEATURES.md) · [English](FEATURES.md) · [Español (Argentina)](es/FEATURES.md)

Features available in the audited checkout. Bluetooth printing has a working code path and still needs physical validation.

[Work in progress](WIP.md) · [Verification](TESTING.md)

## Application foundation and design

- Unified Astro application, shared UI components and design tokens, global top bar with Scan, New Group and New Sample, collapsible sidebar, dialogs and contextual menus.
- Desktop, tablet and mobile viewport behavior, light/dark/system themes, locale switching and navigation in pt-BR, en and es-AR.
- Empty states, keyboard focus and Escape behavior, and automated accessibility checks on representative views.

## Authentication and authorization

- First-administrator bootstrap, sign-in/out, persistent SQLite sessions and route protection through the Node server. The suite exercises setup, invalid origin/token, sign-in/out, cookies and route redirects.

## Scientific tools and physical validation

- Temporary Tabulator reagent editing, row management and locale-aware numeric input. Tests cover the grid without a scientific formula engine.
- Label preview with three nominal tube profiles, rotation, sizing, editable label text, ECC 200 Data Matrix containing the fixture UID, PDF download and browser-local print preferences.
- **Implemented with validation pending** — NIIMBOT D11-H Bluetooth connection and send path. Browser tests use simulated device behavior. Validate discovery, firmware, transport errors, fit and print alignment on a physical printer.

## Output — Catalog and operations

- Local rootless Podman service, signed release assets for v0.1.0, and automated release verification/rollback logic with test fixtures. The published release and checkout represent different revisions.
