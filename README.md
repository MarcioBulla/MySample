# MySample

Local Astro shell for scientific documentation and sample records. The reserved production hostname is `mysample.marciobulla.com`.

```sh
cd app
bun install --frozen-lockfile
bun run dev
bun run build
CHROMIUM_PATH=/usr/bin/chromium bun run test
```

Use `bunx playwright install chromium` when no system Chromium executable is available.
