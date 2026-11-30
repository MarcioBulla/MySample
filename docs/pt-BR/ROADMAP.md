# Roteiro de desenvolvimento

[Português do Brasil](ROADMAP.md) · [English](../ROADMAP.md) · [Español (Argentina)](../es/ROADMAP.md)

Cada fase exige aprovação do pesquisador. As listas de [recursos](FEATURES.md) e de [trabalho em andamento](WIP.md) descrevem o estado atual e as pendências.

| Sequência | Escopo | Evidência de aceitação |
| --- | --- | --- |
| 1. Identidade e acesso | Adicionar perfis de administrador e usuário comum, gerenciamento de contas e política compartilhada no backend. Avaliar reaproveitamento seletivo de código ou padrões do AutoBoot. | Testes de operações permitidas e negadas, ciclo de vida das contas, revogação de sessões e recuperação. |
| 2. Dados científicos | Adicionar esquema e APIs para grupos e amostras privadas, metadados, identidades, movimentação e arquivamento. Quando os exemplos estiverem habilitados, incluir apenas o grupo fictício Test. | Criação, edição, movimentação e arquivamento autorizados, emissão transacional de UID, persistência após reinício e testes de backup e restauração. |
| 3. Editor e conteúdo reutilizável | Manter o editor genérico limpo. Adicionar em etapas blocos opcionais, modelos, anexos, salvamento automático, revisões, caracterizações e genealogia. | Testes de edição e restauração, integridade e controle de acesso a anexos e ausência de ciclos na genealogia. |
| 4. Ferramentas científicas | Adicionar fórmulas e unidades verificadas, decodificação no scanner e consulta por UID. Validar dimensões e comportamento da D11-H física. | Casos de cálculo com resultados esperados, leitura por câmera e imagem de etiquetas conhecidas e medidas de impressões reais. |
| 5. Catálogo | Adicionar publicação explícita, projeções aprovadas, busca e downloads autorizados. Tratar registros dependentes e revogação. | Testes de navegador e backend comprovam que dados privados continuam protegidos e registros aprovados podem ser encontrados e retirados. |
| 6. Operação | Revisar atualizações assinadas, backup e recuperação de estado e a mudança aprovada da rota HTTPS no ColdLab. | Restauração e rollback isolados, verificações HTTP locais e em HTTPS e aprovação do pesquisador antes de mudar a rota. |

[Arquitetura](ARCHITECTURE.md) · [Verificação](TESTING.md)
