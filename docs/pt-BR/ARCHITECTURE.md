# Arquitetura do MySample

[Português do Brasil](ARCHITECTURE.md) · [English](../ARCHITECTURE.md) · [Español (Argentina)](../es/ARCHITECTURE.md)

## Implementação atual

O MySample é uma aplicação Astro com dois ambientes. **Input** é a área de trabalho autenticada para registros científicos. As telas de grupos, amostras e editor usam o exemplo fictício `Test / Sample01`. **Output** é o catálogo de informações científicas autorizadas. Hoje ele exibe um catálogo vazio e uma prévia genérica sem identificadores do exemplo. Os dois ambientes usam o mesmo build, componentes, rotas de idiomas e servidor HTTP Node.

```mermaid
flowchart LR
  AstroBuild["Astro static build"] --> Node["Node HTTP server"]
  Browser --> Node
  Node --> Input["Input workspace"]
  Node --> Output["Output catalog shell"]
  Node --> Auth["Authentication and session gate"]
  Auth --> SQLite["auth.sqlite"]
```

| Camada | Comportamento atual e código |
| --- | --- |
| Interface | O Astro gera HTML estático em três idiomas. Componentes, CSS e scripts são compartilhados. O Node serve o build e controla o acesso às rotas. [Configuração Astro](../../app/astro.config.mjs) · [Layout](../../app/src/layouts/Shell.astro) · [Idiomas](../../app/src/i18n.ts) |
| HTTP | A API é formada por `GET /api/auth/status`, `POST /api/auth/setup`, `POST /api/auth/login` e `POST /api/auth/logout`. Entrada, catálogo, prévia e alguns recursos estáticos são acessíveis sem sessão. O servidor exige sessão nas demais páginas. `/release.json` é um artefato do build. A prévia estática do Astro não aplica o controle do Node. [Servidor](../../app/server/index.mjs) |
| Identidade | O SQLite em modo WAL tem `administrator` (uma conta com nome, salt e hash da senha) e `sessions` (hash do token e expiração). Um token em arquivo cria a primeira conta. As senhas usam scrypt. Os cookies usam HttpOnly, SameSite=Strict e Secure em HTTPS. As requisições POST de autenticação verificam origem, host e JSON. Há limites de tentativas por processo no cadastro inicial e no login. [Autenticação](../../app/server/auth.mjs) |
| Dados científicos | As telas usam exemplos estáticos e estado em memória. O navegador guarda tema, barra lateral e preferências de etiqueta e rolo. Esquema científico, permissões por registro, revisões, arquivos e publicação estão planejados. [Exemplos](../../app/src/routes.ts) · [Prévia do editor](../../app/src/components/SampleRecord.astro) |
| Operação | O Quadlet do Podman rootless mapeia `127.0.0.1:18085` para a porta `8080` do contêiner e monta `mysample-state` em `/data`. As releases do GitHub fornecem manifestos assinados. A implantação e a mudança da rota HTTPS no ColdLab exigem aprovação. [Guia Quadlet](QUADLET.md) |

## Compatibilidade com o AutoBoot

No checkout vizinho AutoBootWeb em `17eb796`, `server.mjs` implementa configuração inicial, entrada e sessões, e `deploy/autobootweb-auth.container` executa sua API. O AutoBoot guarda um administrador em JSON privado e mantém sessões em memória. O MySample usa SQLite para a conta e para os hashes dos tokens de sessão. Campos, cookies e implantação diferem. O ciclo do token inicial, o uso de scrypt e a política de cookies podem ser reaproveitados seletivamente após adaptação. A adoção dos fluxos TOTP e passkeys exigiria revisar vínculo de identidade, armazenamento de credenciais, origem e recuperação. As aplicações mantêm contas, credenciais e sessões independentes.

## Arquitetura pretendida

Input e Output compartilham backend, banco científico, armazenamento privado de arquivos, identidade e política de autorização. Input cria e organiza registros. Uma decisão de publicação no backend habilita a respectiva apresentação em Output. Aplique permissões por grupo e perfil em cada operação sobre registros, revisões e arquivos, com acesso negado por padrão. Mantenha exemplos fora da publicação e revogue também o acesso a conteúdo dependente.

A ficha genérica começa mínima e recebe seções conforme a necessidade. Separe os códigos legíveis dos UIDs físicos imutáveis. Emita UIDs únicos de 16 caracteres Crockford Base32 em transação, preserve a identidade nas edições e emita uma nova para duplicatas ou porções físicas separadas. O Data Matrix carrega apenas o UID. Vincule caracterizações à amostra de origem e impeça ciclos na genealogia. A escolha de banco e armazenamento de anexos depende dos requisitos de concorrência, backup e recuperação.

[Recursos](FEATURES.md) · [Trabalho em andamento](WIP.md) · [Roteiro](ROADMAP.md) · [Verificação](TESTING.md)
