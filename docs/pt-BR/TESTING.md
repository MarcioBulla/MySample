# Validação da interface

[Português do Brasil](TESTING.md) · [English](../TESTING.md) · [Español (Argentina)](../es/TESTING.md)

Em 29/11/2026, os 12 testes passaram no Chromium. O Astro gerou 114 páginas, 38 por idioma.

A suíte Playwright usa Chromium e valida a saída estática do Astro. A verificação automatizada de acessibilidade usa axe nas regras A e AA das WCAG 2 e 2.1 em telas representativas e em um diálogo.

| Verificação | Cobertura |
| --- | --- |
| Visualização Astro | Inicialização, rotas renderizadas, links internos, fragmentos e diálogos |
| Idiomas | Troca de idioma na mesma página com parâmetros e fragmento preservados, inclusive no celular |
| Marca | Logo SVG e favicon no ambiente de trabalho, no celular e no catálogo |
| Navegação | Barra lateral retrátil, Guia em Área de Trabalho, Configurações no menu do perfil, filtros, busca global e prévias de acesso |
| Diálogos | Escanear, Novo grupo e Nova amostra, Escape, retorno de foco, padrão privado e grupo obrigatório |
| Layout e tema | Celular, tablet e desktop, menu móvel e preferência persistente de tema claro, escuro ou do sistema |
| Bancada | Proporções da etiqueta, área sobreposta, galeria de três tubos e rotação em Label, prévia MCP e catálogo público vazio |
| Tabulator | Edição local, números decimais, gerenciamento de linhas e botões traduzidos |
| Acessibilidade | Telas representativas, um diálogo e modo escuro |

## Reproduzir

```sh
cd app
bun install --frozen-lockfile
CHROMIUM_PATH=/usr/bin/chromium MYSAMPLE_SCREENSHOTS=../docs/screenshots bun run test
```

Para usar o Chromium gerenciado, execute `bunx playwright install chromium` e omita `CHROMIUM_PATH`. O Forgejo ativa explicitamente o sandbox do Chromium. A [execução nº 1](https://git.marciobulla.com/MarcioBulla/MySample/actions/runs/1) passou no commit `5b3b617` em 1 min 35 s. Dispositivos físicos, tecnologia assistiva e controles de acesso de produção exigem verificação própria.

## Capturas

- [Visão geral](../screenshots/overview-desktop.png) e [tema escuro](../screenshots/overview-dark.png)
- [Navegação móvel](../screenshots/navigation-mobile.png) e [lista no celular](../screenshots/samples-mobile.png)
- [Diálogo Nova amostra](../screenshots/new-sample-dialog.png) e [ficha científica](../screenshots/sample-record.png)
- [Cálculos](../screenshots/calculations.png)
- [Galeria Label](../screenshots/label.png)
- [Guia](../screenshots/guide.png) e [catálogo público](../screenshots/catalog.png)
