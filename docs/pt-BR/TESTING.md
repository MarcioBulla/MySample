# Validação da interface

[Português do Brasil](TESTING.md) · [English](../TESTING.md) · [Español (Argentina)](../es/TESTING.md)

Na validação local mais recente, em 30/11/2026, o build do Astro, os 16 testes de navegador do Playwright e os 3 testes Python do atualizador de releases passaram. Foram geradas 117 páginas. Os arquivos Quadlet passaram por uma execução de teste do gerador. Uma verificação visual, somente de leitura, confirmou que a tela de entrada e o catálogo público vazio renderizaram com HTTP 200. A instância Quadlet local, construída anteriormente, respondeu com HTTP 200 em `/login`; isso verificou a imagem existente, não uma imagem construída a partir do checkout atual. A assinatura do manifesto publicado da v0.1.0 foi verificada com a chave pública Ed25519 versionada no repositório. Um novo build da imagem de contêiner e a implantação no ColdLab não foram validados. A impressão em uma NIIMBOT D11-H física e a recuperação de rollback durante uma atualização ativa não foram testadas.

Na validação anterior da interface, em 29/11/2026, passaram 12 testes de navegador e o Astro gerou 114 páginas, 38 por idioma. O Playwright usou Chromium 158.0.8127.88, Node 26.13.1 e Bun 1.4.5. A verificação automatizada de acessibilidade aplicou axe nas regras A e AA das WCAG 2 e 2.1 em telas representativas e em um diálogo. A tabela abaixo registra a cobertura daquela execução.

| Verificação anterior | Resultado histórico |
| --- | --- |
| Visualização Astro | Inicialização, rotas renderizadas, links internos, fragmentos e diálogos |
| Idiomas | Troca de idioma na mesma página com parâmetros e fragmento preservados, inclusive no celular |
| Marca | Logo SVG e favicon no ambiente de trabalho, no celular e no catálogo |
| Navegação | Barra lateral retrátil, Guia em Área de Trabalho, Configurações no menu do perfil, filtros, busca global e prévias de acesso |
| Diálogos | Escanear, Novo grupo e Nova amostra, Escape, retorno de foco, padrão privado e grupo obrigatório |
| Layout e tema | Celular, tablet e desktop, menu móvel e preferência persistente de tema claro, escuro ou do sistema |
| Bancada | Proporções da etiqueta, área sobreposta, galeria de três tubos e rotação em Label, além do catálogo público vazio |
| Tabulator | Edição local, números decimais, gerenciamento de linhas e botões traduzidos |
| Acessibilidade | Telas representativas, um diálogo e modo escuro |

## Reproduzir

```sh
cd app
bun install --frozen-lockfile
CHROMIUM_PATH=/usr/bin/chromium MYSAMPLE_SCREENSHOTS=../docs/screenshots bun run test
```

Para usar o Chromium gerenciado, execute `bunx playwright install chromium` e omita `CHROMIUM_PATH`. A execução histórica nº 1 do antigo workflow no Forgejo passou no commit `5b3b617` em 1 min 35 s. Dispositivos móveis físicos, tecnologia assistiva, hardware, controles de acesso de produção e recuperação de rollback durante uma atualização ativa exigem verificação própria.

## Capturas

- [Visão geral](../screenshots/overview-desktop.png) e [tema escuro](../screenshots/overview-dark.png)
- [Navegação móvel](../screenshots/navigation-mobile.png) e [lista no celular](../screenshots/samples-mobile.png)
- [Diálogo Nova amostra](../screenshots/new-sample-dialog.png) e [ficha científica](../screenshots/sample-record.png)
- [Cálculos](../screenshots/calculations.png)
- [Galeria Label](../screenshots/label.png)
- [Guia](../screenshots/guide.png) e [catálogo público](../screenshots/catalog.png)
