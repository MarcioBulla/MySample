# Recursos

[Português do Brasil](FEATURES.md) · [English](../FEATURES.md) · [Español (Argentina)](../es/FEATURES.md)

Recursos disponíveis no checkout auditado. A impressão por Bluetooth tem um fluxo implementado e ainda precisa de validação física.

[Trabalho em andamento](WIP.md) · [Verificação](TESTING.md)

## Base e design do aplicativo

- Aplicativo Astro unificado, componentes de interface compartilhados e tokens de design, barra superior global com Escanear, Novo grupo e Nova amostra, barra lateral recolhível, diálogos e menus contextuais.
- Comportamento em telas de desktop, tablet e dispositivos móveis, temas claro/escuro/sistema, cores personalizáveis para temas claro/escuro e preto OLED, troca de idioma e navegação em pt-BR, en e es-AR. Cores do tema e fuso horário/data ficam salvos em cada navegador.
- Estados vazios, foco pelo teclado e comportamento da tecla Escape, além de verificações automatizadas de acessibilidade em telas representativas.

## Autenticação e autorização

- Configuração inicial do primeiro administrador, sessões persistentes em SQLite e proteção de rotas pelo servidor Node. Entre com usuário e passkey sem senha. Também é possível entrar com usuário e senha quando o TOTP não está ativado; quando está, esse caminho requer um código TOTP atual de seis dígitos. Antes de cadastrar qualquer fator, usuário e senha bastam. Em Configurações → Conta, é possível cadastrar/remover passkeys e gerenciar TOTP. A troca de senha pode ser autorizada com uma passkey cadastrada ou, se o TOTP estiver ativo, com a senha atual e um código TOTP atual. WebAuthn exige HTTPS ou localhost. Para cadastrar a primeira passkey, é preciso informar a senha atual; se o TOTP estiver ativo, também é necessário um código TOTP atual. Passkeys adicionais podem ser cadastradas com uma assinatura de uma passkey existente ou, se o TOTP estiver ativo, com a senha atual e um código TOTP atual. Todo cadastro exige verificação WebAuthn do usuário. Para cadastrar TOTP, quem já tem passkey precisa confirmar com essa passkey; quem não tem passkey precisa informar a senha atual. Nos dois casos, é preciso confirmar com um código atual de seis dígitos. Remover uma passkey exige a senha atual e, se o TOTP estiver ativo, um código TOTP atual. É possível desativar o TOTP apenas com a senha atual depois de entrar; se o TOTP for o único fator cadastrado e for perdido, não há códigos de recuperação. Dados de passkey/TOTP são armazenados no SQLite; o segredo TOTP é cifrado com AES-256-GCM e uma chave em arquivo no mesmo volume persistente de dados.

## Ferramentas científicas e validação física

- Edição temporária de reagentes com Tabulator, gerenciamento de linhas e entrada numérica conforme o idioma. Correspondências exatas no catálogo integrado e versionado no código-fonte têm prioridade; outras buscas por nome ou fórmula cruzam PubChem e NCI/CADD. O SQLite persiste dados de reagentes resolvidos e caches de consulta com validade configurável (7 dias por padrão, ajustável em Configurações → PubChem). As sugestões só são aplicadas após a seleção; correspondências apenas pela fórmula indicam composição, não identidade química. O analisador de fórmulas calcula a massa molar. A substituição manual da massa molar e o ajuste percentual do lote calculam a massa do reagente pela estequiometria e pela pureza, com base em 1 mol e pureza de 100%. Os resultados calculados não são persistidos e não é possível salvar planilhas.
- Prévia de etiquetas com três perfis nominais de tubos, rotação, ajuste de tamanho, texto editável, Data Matrix ECC 200 com o UID do dado de exemplo, download em PDF e preferências de impressão locais ao navegador.
- **Implementado, validação pendente** — Conexão Bluetooth e envio para NIIMBOT D11-H. Os testes de navegador simulam o comportamento do dispositivo. Valide descoberta, firmware, erros de transporte, ajuste e alinhamento de impressão em uma impressora física.

## Fichas de amostra e operações

- Fichas e grupos de amostras autenticados. Os metadados das amostras e os identificadores de porções são indexados no SQLite; os documentos das fichas são persistidos como MDX. As fichas para impressão incluem logo opcional salvo no navegador e QR codes com links que exigem autenticação para abrir a ficha. A exportação PDF foi testada com registros contendo 0, 2 e 24 porções, título longo e logo; os códigos vetoriais foram decodificados digitalmente a 300 dpi. Também foram verificadas a persistência após recarregar e os links autenticados.
- Serviço local rootless com Podman, artefatos de release assinados para v0.1.0 e lógica automatizada de verificação e rollback de release com dados de teste. O release publicado e o checkout representam revisões diferentes.
