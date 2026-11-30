# MySample · 0.1.0

[Português do Brasil](#português-do-brasil) · [English](#english) · [Español (Argentina)](#español-argentina)

## Português do Brasil

MySample é uma aplicação web independente para documentação científica e fichas de amostras. A versão 0.1.0 reúne grupos, modelos, editor de amostras, simulação de etiquetas, Ajuda e catálogo público. Os formulários e registros de demonstração usam dados fictícios.

- **Acesso:** login e logout; páginas privadas protegidas e catálogo público.
- **Etiquetas:** prévias de etiquetas planas e tubos, configurações de tamanho e rotação e suporte de impressão Bluetooth na NIIMBOT D11-H.
- **Cálculos:** grade editável de reagentes em memória, sem persistência nesta versão.
- **Idiomas:** português do Brasil em `/`, inglês em `/en/` e espanhol da Argentina em `/es/`; o seletor preserva a página atual.
- **Arquitetura:** Node serve o build do Astro e protege as páginas privadas. SQLite persiste o administrador e as sessões no volume Podman `mysample-state`.

### Primeiro acesso

Inicie o pacote Quadlet e leia o token de bootstrap como a conta rootless do serviço com `./mysample bootstrap-token`. Informe o token na interface para criar a primeira conta de administrador; ele é removido após o uso. Consulte o [guia Quadlet](docs/pt-BR/QUADLET.md) para instalação, autenticação, releases e operação local.

O código e o histórico do projeto estão no [GitHub](https://github.com/MarcioBulla/MySample).

## English

MySample is an independent web application for scientific documentation and sample records. Version 0.1.0 brings together groups, templates, a sample editor, label simulation, Help and a public catalog. Demo forms and records use fictional data.

- **Access:** login and logout, protected private pages and a public catalog.
- **Labels:** flat-label and tube previews, size and rotation settings, and Bluetooth printing support for the NIIMBOT D11-H.
- **Calculations:** an editable in-memory reagent grid, with no persistence in this version.
- **Languages:** Brazilian Portuguese at `/`, English at `/en/` and Argentine Spanish at `/es/`; the selector keeps the current page.
- **Architecture:** Node serves the Astro build and protects private pages. SQLite stores the administrator account and sessions on the Podman `mysample-state` volume.

### First access

Start the Quadlet package and read the bootstrap token as the rootless service account with `./mysample bootstrap-token`. Enter it in the interface to create the first administrator account; the token is removed after use. See the [Quadlet guide](docs/QUADLET.md) for installation, authentication, releases and local operations.

The project source and Git history are on [GitHub](https://github.com/MarcioBulla/MySample).

## Español (Argentina)

MySample es una aplicación web independiente para documentación científica y fichas de muestras. La versión 0.1.0 reúne grupos, plantillas, editor de muestras, simulación de etiquetas, Ayuda y catálogo público. Los formularios y registros de demostración usan datos ficticios.

- **Acceso:** inicio y cierre de sesión, páginas privadas protegidas y catálogo público.
- **Etiquetas:** vistas previas planas y en tubos, ajustes de tamaño y rotación, e impresión por Bluetooth en la NIIMBOT D11-H.
- **Cálculos:** tabla editable de reactivos en memoria, sin persistencia en esta versión.
- **Idiomas:** portugués de Brasil en `/`, inglés en `/en/` y español de Argentina en `/es/`; el selector conserva la página actual.
- **Arquitectura:** Node sirve el build de Astro y protege las páginas privadas. SQLite guarda la cuenta de administración y las sesiones en el volumen Podman `mysample-state`.

### Primer acceso

Iniciá el paquete Quadlet y leé el token de bootstrap desde la cuenta sin privilegios del servicio con `./mysample bootstrap-token`. Ingresalo en la interfaz para crear la primera cuenta de administrador; el token se elimina después de usarlo. Consultá la [guía Quadlet](docs/es/QUADLET.md) para instalación, autenticación, releases y operación local.

El código y el historial del proyecto están en [GitHub](https://github.com/MarcioBulla/MySample).

## Execução local · Local run · Ejecución local

```sh
cd app
bun install --frozen-lockfile
bun run dev
```

[Abra a interface local · Open the local interface · Abrí la interfaz local](http://127.0.0.1:4321/)

## Validação · Validation · Validación

```sh
cd app
bun run build
CHROMIUM_PATH=/usr/bin/chromium bun run test
```

- Se o Chromium do sistema estiver indisponível, execute `bunx playwright install chromium` e omita `CHROMIUM_PATH`.
- If system Chromium is unavailable, run `bunx playwright install chromium` and omit `CHROMIUM_PATH`.
- Si Chromium no está instalado en el sistema, ejecutá `bunx playwright install chromium` y omití `CHROMIUM_PATH`.
