# Application shell validation

[Português do Brasil](pt-BR/TESTING.md) · [English](TESTING.md) · [Español (Argentina)](es/TESTING.md)

The final local run on 2026-11-29 passed all twelve browser tests. Astro 7.4.10 built 114 routes, 38 per language. Playwright ran against Chromium 158.0.8127.88 with Node 26.13.1 and Bun 1.4.5. The automated accessibility checks applied axe WCAG 2 and 2.1 A/AA rules to representative views and a modal.

| Check | Result |
| --- | --- |
| Astro preview startup and 114 rendered routes | Passed |
| Language switch retains page, query and fragment, including on mobile | Passed |
| Shared SVG logo and favicon in workspace, mobile and catalog | Passed |
| Collapsible sidebar, Guide under Workspace, profile menu Settings and test record filters | Passed |
| Scan, New Group and New Sample dialogs, Escape/focus return, private defaults and required group selection | Passed |
| Global search, account menu and access-state previews | Passed |
| Compact sidebar and persisted light/dark/system selection | Passed |
| 320, 390, 768 and 1024 px layouts, mobile navigation and 1440 px desktop | Passed |
| Physical label proportions, overlap areas, three tube previews and rotation, MCP placeholder, and empty public catalog | Passed |
| Internal links, page fragments and dialog targets | Passed |
| Tabulator editing, decimal formats, row management and locale-specific controls | Passed |
| axe checks on representative views, dialog and dark mode | Passed |

## Reproduce

```sh
cd app
bun install --frozen-lockfile
CHROMIUM_PATH=/usr/bin/chromium MYSAMPLE_SCREENSHOTS=../docs/screenshots bun run test
```

For managed Chromium, run `bunx playwright install chromium` and omit `CHROMIUM_PATH`. Local Playwright uses its default Chromium sandbox behavior. The Forgejo job explicitly enables Chromium's sandbox. [Run #1](https://git.marciobulla.com/MarcioBulla/MySample/actions/runs/1) passed on push to main at commit `5b3b617` in 1 minute 35 seconds. The shell checks viewport sizes, keyboard behavior and automated accessibility rules. Physical mobile devices, assistive technology, hardware, and production access controls remain outside this verification.

## Screenshots

- [Overview](screenshots/overview-desktop.png) and [dark theme](screenshots/overview-dark.png)
- [Mobile navigation](screenshots/navigation-mobile.png) and [mobile listing](screenshots/samples-mobile.png)
- [New sample dialog](screenshots/new-sample-dialog.png) and [sample record](screenshots/sample-record.png)
- [Calculation layout](screenshots/calculations.png)
- [Label gallery](screenshots/label.png)
- [Guide](screenshots/guide.png) and [public catalog](screenshots/catalog.png)
