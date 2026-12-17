# Trabalho em andamento

[Português do Brasil](WIP.md) · [English](../WIP.md) · [Español (Argentina)](../es/WIP.md)

Implementações e validações pendentes no checkout auditado. [Recursos](FEATURES.md).

| Status | Significado |
| --- | --- |
| Implementado e validado | O código e as evidências locais observadas ou automatizadas sustentam o escopo descrito. |
| Implementado, validação pendente | Existe um fluxo real de execução, que ainda precisa da verificação indicada. |
| Parcialmente implementado | Parte do comportamento previsto funciona, com lacunas específicas. |
| Placeholder de interface | A tela ou o controle ilustra um fluxo sem a lógica operacional correspondente. |
| Planejado | O comportamento faz parte da direção aprovada, mas ainda não tem um fluxo funcional. |
| Abandonado | Uma direção substituída foi excluída do escopo ativo. O Git mantém seu histórico de desenvolvimento. |

Os protótipos de integração e editoriais anteriores estão **abandonados**. Os dois ambientes fazem parte do mesmo aplicativo independente. Consulte a [arquitetura](ARCHITECTURE.md), o [roteiro](ROADMAP.md) e as [evidências de verificação](TESTING.md).

## Base e design do aplicativo

- **Parcialmente implementado** — Input e Output compartilham a aplicação e o servidor HTTP. A área autenticada usa dados de exemplo e o catálogo ainda precisa do fluxo de publicação.
- **Parcialmente implementado** — Estados de carregamento e erro funcionam em algumas interações, incluindo login e consulta de versão. A Ajuda também mostra estados de exemplo. Os estados de solicitação e recuperação científica dependem de operações reais com dados.
- **Parcialmente implementado** — A busca global filtra uma lista fixa de rotas e dados de exemplo no cliente. A busca científica e a indexação que considera permissões estão planejadas.
- **Parcialmente implementado** — As configurações oferecem preferências de tema e de etiquetas no armazenamento do navegador, além de mostrar informações sobre as versões em execução e publicadas. Várias configurações oferecem apenas prévias explicativas.
- **Implementado, validação pendente** — Verificação manual mais ampla de acessibilidade e de tecnologias assistivas, inclusive em dispositivos reais.

## Autenticação e autorização

- **Parcialmente implementado** — Uma conta de administrador é persistida. Estão planejados um papel de administrador para várias contas e um papel de usuário comum com capacidades definidas.
- **Parcialmente implementado** — A autorização no backend verifica o acesso da sessão às páginas. Faltam políticas por registro, ação, grupo e papel, gerenciamento de permissões e usuários e configurações de conta. As telas de configurações de conta são explicativas.
- **Planejado** — Selecionar componentes ou padrões compatíveis de autenticação do AutoBoot após revisão. O MySample não tem integração em execução nem armazenamento de contas compartilhado. Consulte a [arquitetura](ARCHITECTURE.md).

## Entrada — Grupos

- **Placeholder de interface** — Criar, editar e renomear grupos. Os formulários mostram descrições, seleção de grupo pai e visibilidade. As ações de salvar estão desativadas e nenhum desses campos é persistido ou aplicado.
- **Parcialmente implementado** — A listagem de grupos e a filtragem local usam o dado fictício `Test`. A busca e a filtragem entre grupos salvos estão pendentes.
- **Planejado** — Persistir grupos aninhados, mover amostras, configurar modelos específicos por grupo e permitir exclusão ou arquivamento seguros. O único exemplo padrão é o grupo Test, explicitamente fictício.

## Entrada — Registros de amostras científicas

- **Placeholder de interface** — Criar e editar amostras. O formulário de criação exige a seleção de um grupo antes de habilitar os campos, mas o envio está desativado e o backend não tem um endpoint para validar grupos.
- **Planejado** — Administradores poderão adicionar novos registros de amostras científicas. Usuários comuns terão acesso somente para leitura aos registros que estiverem autorizados a consultar. As regras por papel para essas ações ainda não estão implementadas.
- **Placeholder de interface** — Metadados, autor, data, código legível por pessoas e UID são demonstrados em um dado estático. Não é emitida uma identidade permanente e não há gerenciamento de autoria ou datas.
- **Parcialmente implementado** — Filtragem local dos dados de exemplo e links contextuais para cálculos, etiquetas, caracterizações e arquivos. A busca entre registros salvos e o contexto de registros reais estão pendentes.
- **Planejado** — Persistir documentação e metadados científicos. Adicionar identidade permanente transacional, identidades independentes para duplicatas, histórico de revisões e arquivamento.
- **Planejado** — Começar com um índice de amostras em SQLite que contenha apenas um subconjunto pesquisável de metadados, como NanoID, nome da amostra e campos de busca selecionados. Manter o índice separado dos registros científicos completos e dos anexos.

## Editor científico

- **Planejado** — Sugerir reescritas das notas das amostras e porções para revisão do autor.
- **Planejado** — Traduzir fichas automaticamente, preservando o texto original e a notação científica.
- **Parcialmente implementado** — A demonstração genérica começa com uma área de texto vazia. O texto é temporário. A barra de formatação e o diálogo de seção reutilizável ilustram a interface prevista.
- **Placeholder de interface** — Ações da barra de ferramentas para títulos, formatação, tabelas, equações, figuras, código e referências. Os controles de anexos científicos e conteúdo reutilizável não têm fluxo para salvar ou enviar arquivos.
- **Planejado** — Texto formatado, suporte a Markdown ou exportação, formatação funcional, tabelas, equações matemáticas, fórmulas químicas, imagens, figuras científicas, blocos de código, referências e citações, links internos, anexos científicos, blocos reutilizáveis, componentes científicos incorporados, salvamento automático e revisões.

## Modelos e seções reutilizáveis

- **Placeholder de interface** — Um modelo genérico de amostra e categorias adicionais são listados. Os diálogos de configuração e inserção de modelos têm ações desativadas para salvar, duplicar ou inserir.
- **Planejado** — Armazenar modelos e seções reutilizáveis, validar sua estrutura e aplicá-los explicitamente. Um registro genérico começa limpo e as seções opcionais são adicionadas sob demanda.

## Ferramentas científicas e validação física

- **Parcialmente implementado** — A calculadora de reagentes analisa fórmulas químicas para obter a massa molar. A substituição manual da massa molar e o ajuste percentual do lote calculam a massa do reagente pela proporção estequiométrica e pela pureza, com base em 1 mol com pureza de 100%. Os resultados não são persistidos e não é possível salvar planilhas.
- **Planejado** — Ampliar os cálculos com unidades científicas e avaliação mais abrangente de fórmulas, reaproveitar a planilha da Calculadora em modelos de fichas de amostra.
- **Implementado, validação pendente** — A etiqueta impressa se ajustou ao tubo Eppendorf de 1,5 mL. Validar outros tamanhos, alinhamento, descoberta, firmware e erros de transporte na NIIMBOT D11-H.
- **Placeholder de interface** — A opção Escanear abre o diálogo de câmera/arquivo/UID. Os controles de câmera e arquivo estão desativados e a consulta de UID não tem backend.
- **Placeholder de interface** — Telas de caracterização, amostras derivadas e arquivos científicos. A criação, a validação de relações e o acesso a arquivos dependem da persistência científica.

## Saída — Catálogo e operações

- **Placeholder de interface** — Rota do catálogo, listagem vazia, controles de busca e filtro desativados e prévia genérica de registro sem identificadores de dados privados. Nenhum conteúdo científico autorizado é publicado atualmente.
- **Planejado** — Publicação e revogação explícitas, busca autorizada, apresentação real de registros e downloads. Usar o mesmo backend, banco de dados, armazenamento e política de permissões da Entrada.
- **Implementado, validação pendente** — Atualização e rollback assinados de ponta a ponta no host pretendido, incluindo backup e recuperação do estado.
- **Planejado** — Implantação aprovada no ColdLab e ativação do HTTPS.
