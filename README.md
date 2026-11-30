# MySample

[Português do Brasil](#português-do-brasil) · [English](#english) · [Español (Argentina)](#español-argentina)

## Português do Brasil

MySample reúne documentação científica e fichas de amostras em uma interface Astro. A Fase 1 inclui grupos, modelos, editor, Simulação de Etiqueta, Ajuda e catálogo. Os formulários demonstram os fluxos, e os dados são fictícios.

No ambiente local, o português usa `/`, o inglês usa `/en/` e o espanhol da Argentina usa `/es/`. O seletor no cabeçalho mantém a página atual ao trocar de idioma.

[Arquitetura](docs/pt-BR/ARCHITECTURE.md) · [Validação e capturas](docs/pt-BR/TESTING.md) · [Quadlet](docs/pt-BR/QUADLET.md)

## English

MySample brings scientific documentation and sample records together in an Astro interface. Phase 1 includes groups, templates, an editor, Label Simulation, Help and a catalog. The forms demonstrate workflows using fictional data.

Locally, Brazilian Portuguese uses `/`, English uses `/en/` and Argentine Spanish uses `/es/`. The header language selector keeps you on the current page.

[Architecture](docs/ARCHITECTURE.md) · [Validation and screenshots](docs/TESTING.md) · [Quadlet](docs/QUADLET.md)

## Español (Argentina)

MySample reúne documentación científica y fichas de muestras en una interfaz Astro. La fase 1 incluye grupos, plantillas, un editor, Simulación de etiquetas, Ayuda y un catálogo. Los formularios muestran los flujos con datos ficticios.

En el entorno local, el portugués de Brasil usa `/`, el inglés usa `/en/` y el español de Argentina usa `/es/`. El selector del encabezado conserva la página actual al cambiar de idioma.

[Arquitectura](docs/es/ARCHITECTURE.md) · [Validación y capturas](docs/es/TESTING.md) · [Quadlet](docs/es/QUADLET.md)

[Protótipo publicado · Hosted prototype · Prototipo publicado](https://mysample.marciobulla.com/)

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


## Traduções · Localization · Traducciones

- Mantenha textos e documentação nos três idiomas. Use o subagente `localization` em alterações de conteúdo.
- Keep text and documentation synchronized across all three languages. Use the `localization` subagent for copy changes.
- Mantené los textos y la documentación en los tres idiomas. Usá el subagente `localization` para los cambios de contenido.

[Configuração do subagente · Subagent configuration · Configuración del subagente](.codex/agents/localization.toml)
