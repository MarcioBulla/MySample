# Arquitetura do MySample

[Português do Brasil](ARCHITECTURE.md) · [English](../ARCHITECTURE.md) · [Español (Argentina)](../es/ARCHITECTURE.md)

**Estado** — Fases 0–1. O projeto tem histórico Git independente. Domínio `mysample.marciobulla.com`. A aprovação visual da interface é o marco para iniciar as funcionalidades científicas.

## Descoberta local

- Consultamos os guias de [Forgejo](https://docs.marciobulla.com/forgejo/), [Astro](https://docs.marciobulla.com/astro/), [Astro/Vue](https://docs.marciobulla.com/astro-vue/) e [Sites](https://docs.marciobulla.com/sites/) pelo ambiente local. Conferimos os manuais operacionais, o relatório de instalação, as receitas das imagens, o publicador e os workflows do ColdLab.
- Inspecionamos o AutoBootWeb e o projeto Astro/Vue relacionado. Com Serena, localizamos o limite de rede e as funções de conta e sessão no servidor Node. As telas Vue orientam os fluxos de login e segurança. Avaliar o comportamento multiusuário e a configuração de proxy e origem antes de reutilizar validação de mesma origem, cookies HttpOnly com escopo e Secure em produção, sessões opacas com expiração, rotação e revogação, scrypt com limite de tentativas e WebAuthn/TOTP. O arquivo de conta única e o mapa em memória exigem adaptação para armazenamento transacional e reinicializações. A proposta usa middleware Astro, endpoints tipados e permissões verificadas no servidor. Credenciais e código de dispositivos e MQTT ficam fora do projeto.
- A consulta combinada a Forgejo, Astro e autenticação no grafo Graphify do ColdLab encontrou zero nós. O grafo contém principalmente artefatos de documentação gerada. Confirmamos os dados nos arquivos de serviço e no código.
- O `Label.zip` preserva o protótipo independente Eppendorf Label Studio V2. A prévia horizontal, três formatos de estoque (12 × 22/30/40 mm), volumes de tubo (0,5/1,5/2 mL), sobreposição, margem e conceito de raster orientam o módulo Label. A produção usará a regra do UID físico. O ZIP original, os protótipos externos e seus históricos permanecem como referências.

## Aplicação e sistema visual

Na Fase 1, Astro gera rotas estáticas. A interface usa TypeScript, componentes Astro reutilizáveis, tokens CSS e diálogos nativos. Astro e Bun seguem a base do ColdLab. As variáveis CSS concentram superfícies azul-celeste e neutras, estados, espaçamento, tipografia, foco e temas claro e escuro. Controles nativos permitem interação por teclado. Tailwind adicionaria outro vocabulário de estilos. Vue pode ser avaliado para uma ilha interativa com estado científico complexo.

A interface oferece navegação por grupos, o exemplo fictício privado Test/Sample01, editor vazio, módulo Label unificado, catálogo público vazio e prévias de acesso. A barra superior acompanha todo o espaço de trabalho. O Guia apresenta fluxograma SVG, MathML, tabelas, exemplos técnicos e um exemplo de código Mermaid. Diagramas interativos e capturas anotadas podem acompanhar os módulos quando implementados.

Cálculos usa Tabulator para editar temporariamente a tabela de reagentes. O módulo Label mostra os controles de tamanho e rotação acima de uma galeria com etiquetas planas proporcionais e tubos giratórios dos três perfis nominais Eppendorf do `Label.zip`. A lista pode receber outros tipos de frasco no futuro.

## Idiomas

O português do Brasil usa os caminhos originais. Inglês e espanhol da Argentina usam `/en/` e `/es/`. O Astro gera as três versões a partir dos mesmos componentes e catálogos de tradução. O seletor de idioma preserva a página e o contexto da URL. Cada alteração visível deve ser feita nos três idiomas. O subagente Codex `localization` é versionado no projeto e usa Luna com raciocínio médio.

## Etapas

| Fase | Escopo |
| --- | --- |
| 0 | Descoberta local, sistema visual e arquitetura independente |
| 1 | Navegação, formulários, prévias científicas e validação no navegador |
| 2 | Autenticação, autorização e persistência |
| 3 | Grupos, amostras, editor científico e revisões |
| 4 | Modelos, planilhas e cálculos científicos |
| 5 | Label, impressão de etiquetas e scanner |
| 6 | Caracterizações, genealogia e arquivos |
| 7 | Catálogo público e publicação explícita |
| 8 | Hermes e MCP |
| 9 | Implantação em produção, backup e recuperação |

## Opções de backend

Avaliar um monólito modular Astro SSR com o adaptador Node. Endpoints web e MCP devem compartilhar a política de autorização por registro. Comparar PostgreSQL para transações multiusuário concorrentes, SQLite para uso simples no computador local e MariaDB caso um requisito operacional futuro o justifique. Forgejo guarda código e histórico de entrega. Nextcloud pode receber backups. Dados e arquivos científicos têm armazenamento próprio.

O UID físico é um NanoID imutável, gerado criptograficamente, com 16 caracteres de `0123456789ABCDEFGHJKMNPQRSTVWXYZ`. Emissão e unicidade devem ser transacionais, com idempotência em novas tentativas. O Data Matrix codifica apenas o UID. Cada porção física retida separadamente recebe identidade própria. Caracterizações são registros sob demanda, vinculados à amostra analisada. Validar as relações de genealogia e impedir ciclos.

Avaliar snapshots tipados do editor e revisões só por acréscimo, com autor, versão do esquema e datas. Comparar volume privado e armazenamento de objetos. Guardar metadados em SQL, verificar SHA-256, finalizar uploads de forma atômica e autorizar downloads. Garantir consistência entre os backups de SQL e arquivos e testar restauração isolada. O backend controla a publicação e revogação, inclusive de arquivos dependentes, registros derivados e dados de teste. Sugestões do Hermes exigem aprovação humana. O MCP herda as permissões dos registros.

## Pesquisa antes da escolha

- O [Tiptap](https://tiptap.dev/docs/editor/getting-started/overview) oferece núcleo MIT e extensões comerciais opcionais sobre o [ProseMirror MIT](https://github.com/ueberdosis/tiptap/blob/main/packages/pm/THIRD_PARTY_LICENSES.md). Tiptap simplifica a composição de extensões. ProseMirror oferece controle direto de esquema e transações. Testar ida e volta em Markdown, tabelas, figuras, anexos, citações, código, equações e revisão.
- O [Univer](https://univer.ai/about/) oferece células, fórmulas e recálculo no núcleo Apache-2.0. Verificar os limites de XLSX e Pro. JSON nativo e CSV podem atender aos fluxos essenciais. [HyperFormula](https://handsontable.com/docs/hyperformula/guide/licensing) é alternativa de motor, com revisão da licença por versão. Tabulator é candidato para a grade editável de reagentes e pode usar um motor separado. Validar precisão, unidades, dependências, estequiometria fracionária e reprodutibilidade.
- [NiimBlue](https://github.com/MultiMote/niimbluelib) é candidato para Web Bluetooth. Testar navegador, firmware, largura e deslocamento do raster, estoque, orientação e falhas de transporte com a [NIIMBOT D11-H de 300 DPI](https://cdn-reichelt.de/documents/datenblatt/E910/NIIM_D11H-WS_ANL-EN.pdf).

## Forgejo e cadastro no ColdLab

Usar o Runner nativo existente, sob a conta `runner`, com jobs OCI em Podman rootless. O endpoint de controle está no loopback. Os jobs usam o acesso slirp4netns documentado em `10.0.2.2:13000`. Forgejo usa conta rootless própria, PostgreSQL em rede privada e volumes persistentes. Pangolin usa Newt. O Runner usa armazenamento ext4 de 32 GiB, limites de execução, caches nomeados aprovados e sandbox do Chromium. O socket e os segredos de publicação ficam fora das etapas de validação.

O workflow segue os gatilhos de push em `main` e acionamento manual de `sites-demo`. O checkout autenticado seleciona o SHA exato. A imagem imutável com Chromium passou no Runner existente com sandbox ativo.

O cadastro de ID `mysample` criou o vhost para `mysample.marciobulla.com` em `127.0.0.1:18082`, preparou o diretório de releases e provisionou os dois segredos do repositório. O workflow valida os pushes. Um acionamento aprovado em `main` com `publish=true` executa os testes de navegador, empacota a saída com hashes e usa SSH restrito com chave própria e chave de host fixada. O publicador verifica a integridade e troca o ponteiro da release de forma atômica. Consulte `/release.json` para confirmar a revisão. Um serviço Astro SSR futuro exige Quadlet rootless revisado, volumes privados, verificação de saúde, rollback e rota Pangolin aprovada.
