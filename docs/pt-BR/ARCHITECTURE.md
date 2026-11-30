# Arquitetura do MySample

[Português do Brasil](ARCHITECTURE.md) · [English](../ARCHITECTURE.md) · [Español (Argentina)](../es/ARCHITECTURE.md)

## Implementação atual

O MySample é uma aplicação Astro com dois ambientes. **Input** é a área de trabalho autenticada para registros científicos. As telas de grupos, amostras e editor usam o exemplo fictício `Test / Sample01`. **Output** é o catálogo de informações científicas autorizadas. Hoje ele exibe um catálogo vazio e uma prévia genérica sem identificadores do exemplo. Os dois ambientes usam o mesmo build, componentes, rotas de idiomas e servidor HTTP Node. O acesso externo pelo navegador está previsto para usar HTTPS pelo proxy reverso existente, que encaminhará as requisições ao listener HTTP local do Node pelo loopback. A rota HTTPS ainda depende de aprovação para implantação.

```mermaid
flowchart LR
  subgraph Clients["Client devices"]
    direction TB
    Browser(["Browser"])
    Printer(["NIIMBOT D11-H<br/>Bluetooth printer<br/>physical validation pending"])
    Browser <-->|"Web Bluetooth"| Printer
  end

  Proxy(["External HTTPS proxy"])

  subgraph App["MySample · Astro application"]
    direction LR
    Node["Node HTTP listener<br/>loopback"]
    Session{"Administrator session?"}
    SignIn(["Sign-in and setup"])
    Input["Input · private workspace<br/>fictional sample records"]
    Output["Output · public catalog<br/>empty catalog<br/>generic preview"]

    Node --> Session
    Session -->|Valid| Input
    Session -->|Missing| SignIn
    Node --> Output
  end

  SQLite[("SQLite<br/>Current: admin + sessions<br/>Planned index:<br/>NanoID · name · search<br/>fields")]
  Browser -->|"HTTPS"| Proxy
  Proxy -->|"HTTP · loopback"| Node
  Node <-->|"account/session state"| SQLite

  classDef browser fill:#e0f2fe,stroke:#0284c7,color:#082f49,stroke-width:2px;
  classDef application fill:#ede9fc,stroke:#7c3aed,color:#2e1065,stroke-width:2px;
  classDef authentication fill:#fef3c7,stroke:#d97706,color:#451a03,stroke-width:2px;
  classDef environment fill:#dcfce7,stroke:#16a34a,color:#052e16,stroke-width:2px;
  classDef storage fill:#ffedd5,stroke:#ea5808,color:#431407,stroke-width:2px;
  classDef hardware fill:#f1f5f9,stroke:#475569,color:#0f172a,stroke-width:2px;

  class Browser browser;
  classDef proxy fill:#f1f5f9,stroke:#64748b,color:#0f172a,stroke-width:2px,stroke-dasharray:5 5;
  class Proxy proxy;
  class Node application;
  class SignIn,Session authentication;
  class Input,Output environment;
  class SQLite storage;
  class Printer hardware;
  style Clients fill:transparent,stroke:#64748b,stroke-width:2px;
  style App fill:transparent,stroke:#64748b,stroke-width:2px;
```

| Camada | Comportamento atual e código |
| --- | --- |
| Interface | O Astro gera HTML estático em três idiomas. Componentes, CSS e scripts são compartilhados. O Node serve o build e controla o acesso às rotas. [Configuração Astro](../../app/astro.config.mjs) · [Layout](../../app/src/layouts/Shell.astro) · [Idiomas](../../app/src/i18n.ts) |
| HTTP | A API é formada por `GET /api/auth/status`, `POST /api/auth/setup`, `POST /api/auth/login` e `POST /api/auth/logout`. Entrada, catálogo, prévia e alguns recursos estáticos são acessíveis sem sessão. O servidor exige sessão nas demais páginas. `/release.json` é um artefato do build. A prévia estática do Astro não aplica o controle do Node. [Servidor](../../app/server/index.mjs) |
| Identidade | O SQLite em modo WAL tem `administrator` (uma conta com nome, salt e hash da senha) e `sessions` (hash do token e expiração). Um token em arquivo cria a primeira conta. As senhas usam scrypt. Os cookies usam HttpOnly, SameSite=Strict e Secure em HTTPS. As requisições POST de autenticação verificam origem, host e JSON. Há limites de tentativas por processo no cadastro inicial e no login. [Autenticação](../../app/server/auth.mjs) |
| Dados científicos | As telas usam exemplos estáticos e estado em memória. O navegador guarda tema, barra lateral e preferências de etiqueta e rolo. Esquema científico, permissões por registro, revisões, arquivos e publicação estão planejados. [Exemplos](../../app/src/routes.ts) · [Prévia do editor](../../app/src/components/SampleRecord.astro) |
| Operação | O Quadlet do Podman rootless mapeia o listener HTTP local do Node em `127.0.0.1:18085` para a porta `8080` do contêiner e monta `mysample-state` em `/data`. O acesso local pelo navegador usa HTTP. Após aprovação, o proxy reverso existente receberá HTTPS do navegador e encaminhará a requisição por HTTP ao listener no loopback. A implantação no ColdLab e a rota do proxy ainda dependem de aprovação. As releases do GitHub fornecem manifestos assinados. [Guia Quadlet](QUADLET.md) |

## Compatibilidade com o AutoBoot

No checkout vizinho AutoBootWeb em `17eb796`, `server.mjs` implementa configuração inicial, entrada e sessões, e `deploy/autobootweb-auth.container` executa sua API. O AutoBoot guarda um administrador em JSON privado e mantém sessões em memória. O MySample usa SQLite para a conta e para os hashes dos tokens de sessão. Campos, cookies e implantação diferem. O ciclo do token inicial, o uso de scrypt e a política de cookies podem ser reaproveitados seletivamente após adaptação. A adoção dos fluxos TOTP e passkeys exigiria revisar vínculo de identidade, armazenamento de credenciais, origem e recuperação. As aplicações mantêm contas, credenciais e sessões independentes.

## Arquitetura pretendida

Input e Output compartilham backend, banco científico, armazenamento privado de arquivos, identidade e política de autorização. Input cria e organiza registros. Uma decisão de publicação no backend habilita a respectiva apresentação em Output. Aplique permissões por grupo e perfil em cada operação sobre registros, revisões e arquivos, com acesso negado por padrão. Mantenha exemplos fora da publicação e revogue também o acesso a conteúdo dependente.

Na arquitetura pretendida, administradores poderão adicionar novos registros científicos de amostras. Usuários comuns terão acesso somente para leitura aos registros que estiverem autorizados a consultar. Essas permissões por papel ainda não estão implementadas.

O primeiro passo planejado de persistência é um índice de amostras em SQLite com apenas um subconjunto pesquisável dos metadados, como NanoID, nome e campos selecionados para busca. Mantenha esse índice separado do registro científico completo e de seus anexos. Esse índice ainda não faz parte da implementação atual.

A ficha genérica começa mínima e recebe seções conforme a necessidade. Separe os códigos legíveis dos UIDs físicos imutáveis. Emita UIDs únicos de 16 caracteres Crockford Base32 em transação, preserve a identidade nas edições e emita uma nova para duplicatas ou porções físicas separadas. O Data Matrix carrega apenas o UID. Vincule caracterizações à amostra de origem e impeça ciclos na genealogia. A escolha de banco e armazenamento de anexos depende dos requisitos de concorrência, backup e recuperação.

[Recursos](FEATURES.md) · [Trabalho em andamento](WIP.md) · [Roteiro](ROADMAP.md) · [Verificação](TESTING.md)
