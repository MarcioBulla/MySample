# MySample · 0.1.0

MySample is an independent web application for scientific documentation and sample records. Version 0.1.0 brings together groups, templates, a sample editor, label simulation, Help and a public catalog. Demo forms and records use fictional data.

- **Access:** the application includes sign-in and protected workspace pages. The sign-in and account setup screens do not provide shortcuts to the catalog or workspace. The public catalog remains available at `/catalog`.
- **Labels:** flat-label and tube previews, size and rotation settings, and Bluetooth printing support for the NIIMBOT D11-H.
- **Calculations:** an editable in-memory reagent grid, with no persistence in this version.
- **Languages:** Brazilian Portuguese at `/`, English at `/en/` and Argentine Spanish at `/es/`; the selector keeps the current page.
- **Architecture:** Node serves the Astro build and protects private pages. SQLite stores account credentials and sessions on the Podman `mysample-state` volume.

## Work in progress

- [ ] Add distinct administrator and regular-user roles.
- [ ] Add persistence for scientific records.
- [ ] Verify Bluetooth printing on a real NIIMBOT D11-H.
- [ ] Complete the ColdLab deployment and HTTPS routing after approval.

## Local Quadlet instance

When the Quadlet package is running, open the [local MySample sign-in page](http://127.0.0.1:18085/login). On first startup, retrieve the one-time bootstrap token as the rootless service account with `./mysample bootstrap-token`, then enter it on the sign-in page to create the initial administrator account. The token is removed after use.

The current prototype supports creation of the initial administrator. Distinct administrator and regular-user roles are planned.

If MySample is already installed with the previous host port mapping, run `./mysample stop` before `./mysample install`. This stops the existing pod so Podman can recreate it with the updated mapping for `127.0.0.1:18085`.

See the [Quadlet guide](docs/QUADLET.md) for installation, authentication, releases and local operations. Localized copies are available in [Brazilian Portuguese](docs/pt-BR/QUADLET.md) and [Argentine Spanish](docs/es/QUADLET.md).

## Development

```sh
cd app
bun install --frozen-lockfile
bun run dev
```

The Astro development server is available at [http://127.0.0.1:4321/](http://127.0.0.1:4321/).

## Validation

```sh
cd app
bun run build
CHROMIUM_PATH=/usr/bin/chromium bun run test
```

If system Chromium is unavailable, run `bunx playwright install chromium` and omit `CHROMIUM_PATH`. The latest recorded browser suite passed all 16 tests. The Quadlet configuration passed a generator dry run.

The project source and Git history are on [GitHub](https://github.com/MarcioBulla/MySample).
