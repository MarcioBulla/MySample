# Application shell validation

[Português do Brasil](pt-BR/TESTING.md) · [English](TESTING.md) · [Español (Argentina)](es/TESTING.md)

The latest local validation on 2026-11-30 passed the Astro build, all 16 Playwright browser tests, all 3 Python release-updater tests and rendered 117 pages. The Quadlet definitions passed a generator dry run. A read-only browser smoke check visually inspected the sign-in page and empty public catalog, both returning HTTP 200. The previously built local Quadlet instance returned HTTP 200 at `/login`; this checked the existing image, not an image built from the current worktree. The published v0.1.0 manifest signature verified against the tracked Ed25519 public key. A new container image build and ColdLab deployment were not validated. Printing on a physical NIIMBOT D11-H and live update rollback recovery were not exercised.

The earlier shell validation on 2026-11-29 passed 12 browser tests and generated 114 routes, 38 per language. Playwright used Chromium 158.0.8127.88, Node 26.13.1 and Bun 1.4.5. Its automated accessibility checks applied axe WCAG 2 and 2.1 A/AA rules to representative views and a modal. The table below records that earlier run's coverage.

| Earlier check | Historical result |
| --- | --- |
| Astro preview startup and 114 rendered routes | Passed |
| Language switch retains page, query and fragment, including on mobile | Passed |
| Shared SVG logo and favicon in workspace, mobile and catalog | Passed |
| Collapsible sidebar, Guide under Workspace, profile menu Settings and test record filters | Passed |
| Scan, New Group and New Sample dialogs, Escape/focus return, private defaults and required group selection | Passed |
| Global search, account menu and access-state previews | Passed |
| Compact sidebar and persisted light/dark/system selection | Passed |
| 320, 390, 768 and 1024 px layouts, mobile navigation and 1440 px desktop | Passed |
| Physical label proportions, overlap areas, three tube previews and rotation, and empty public catalog | Passed |
| Internal links, page fragments and dialog targets | Passed |
| Tabulator editing, decimal formats, row management and locale-specific controls | Passed |
| axe checks on representative views, dialog and dark mode | Passed |

## Reproduce

```sh
cd app
bun install --frozen-lockfile
CHROMIUM_PATH=/usr/bin/chromium MYSAMPLE_SCREENSHOTS=../docs/screenshots bun run test
```

For managed Chromium, run `bunx playwright install chromium` and omit `CHROMIUM_PATH`. Local Playwright uses its default Chromium sandbox behavior. The former Forgejo workflow's historical run #1 passed at commit `5b3b617` in 1 minute 35 seconds. The shell checks viewport sizes, keyboard behavior and automated accessibility rules. Physical mobile devices, assistive technology, hardware, production access controls and live updater rollback remain outside this verification.

## Screenshots

- [Overview](screenshots/overview-desktop.png) and [dark theme](screenshots/overview-dark.png)
- [Mobile navigation](screenshots/navigation-mobile.png) and [mobile listing](screenshots/samples-mobile.png)
- [New sample dialog](screenshots/new-sample-dialog.png) and [sample record](screenshots/sample-record.png)
- [Calculation layout](screenshots/calculations.png)
- [Label gallery](screenshots/label.png)
- [Guide](screenshots/guide.png) and [public catalog](screenshots/catalog.png)
