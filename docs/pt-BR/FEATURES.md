# Recursos

[Português do Brasil](FEATURES.md) · [English](../FEATURES.md) · [Español (Argentina)](../es/FEATURES.md)

Recursos disponíveis no checkout auditado. A impressão por Bluetooth tem um fluxo implementado e ainda precisa de validação física.

[Trabalho em andamento](WIP.md) · [Verificação](TESTING.md)

## Base e design do aplicativo

- Aplicativo Astro unificado, componentes de interface compartilhados e tokens de design, barra superior global com Escanear, Novo grupo e Nova amostra, barra lateral recolhível, diálogos e menus contextuais.
- Comportamento em telas de desktop, tablet e dispositivos móveis, temas claro/escuro/sistema, troca de idioma e navegação em pt-BR, en e es-AR.
- Estados vazios, foco pelo teclado e comportamento da tecla Escape, além de verificações automatizadas de acessibilidade em telas representativas.

## Autenticação e autorização

- Configuração inicial do primeiro administrador, login e logout, sessões persistentes em SQLite e proteção de rotas pelo servidor Node. A suíte testa a configuração inicial, origem ou token inválido, login e logout, cookies e redirecionamentos de rota.

## Ferramentas científicas e validação física

- Edição temporária de reagentes com Tabulator, gerenciamento de linhas e entrada numérica conforme o idioma. O analisador de fórmulas calcula a massa molar. A substituição manual da massa molar e o ajuste percentual do lote calculam a massa do reagente pela proporção estequiométrica e pela pureza, com base em 1 mol com pureza de 100%. Os resultados não são persistidos e não é possível salvar planilhas.
- Prévia de etiquetas com três perfis nominais de tubos, rotação, ajuste de tamanho, texto editável, Data Matrix ECC 200 com o UID do dado de exemplo, download em PDF e preferências de impressão locais ao navegador.
- **Implementado, validação pendente** — Conexão Bluetooth e envio para NIIMBOT D11-H. Os testes de navegador simulam o comportamento do dispositivo. Valide descoberta, firmware, erros de transporte, ajuste e alinhamento de impressão em uma impressora física.

## Saída — Catálogo e operações

- Serviço local rootless com Podman, artefatos de release assinados para v0.1.0 e lógica automatizada de verificação e rollback de release com dados de teste. O release publicado e o checkout representam revisões diferentes.
