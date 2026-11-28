# MySample

[Português do Brasil](#português-do-brasil) · [English](#english) · [Español](#español)

## Português do Brasil

Interface Astro para documentação científica e registro de amostras. O protótipo está em `mysample.marciobulla.com`.

[Arquitetura](docs/pt-BR/ARCHITECTURE.md) · [Validação e capturas](docs/pt-BR/TESTING.md)

## English

Astro interface for scientific documentation and sample records. The prototype is hosted at `mysample.marciobulla.com`.

[Architecture](docs/ARCHITECTURE.md) · [Validation and screenshots](docs/TESTING.md)

## Español

Interfaz Astro para documentación científica y registro de muestras. El prototipo está disponible en `mysample.marciobulla.com`.

[Arquitectura](docs/es/ARCHITECTURE.md) · [Validación y capturas](docs/es/TESTING.md)

## Execução local · Local run · Ejecución local

```sh
cd app
bun install --frozen-lockfile
bun run dev
bun run build
CHROMIUM_PATH=/usr/bin/chromium bun run test
```

- Se o Chromium do sistema estiver indisponível, execute `bunx playwright install chromium` e omita `CHROMIUM_PATH`.
- If system Chromium is unavailable, run `bunx playwright install chromium` and omit `CHROMIUM_PATH`.
- Si Chromium no está instalado en el sistema, ejecuta `bunx playwright install chromium` y omite `CHROMIUM_PATH`.
