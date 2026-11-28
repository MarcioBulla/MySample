export const sections = [
  { name: 'Área de trabalho', items: [
    ['/', 'Visão geral', 'home'], ['/samples', 'Amostras', 'flask'],
    ['/groups', 'Grupos', 'folder'], ['/templates', 'Modelos', 'layers'],
  ] },
  { name: 'Laboratório', items: [
    ['/calculations', 'Cálculos', 'grid'], ['/labels', 'Label', 'tag'],
    ['/print', 'Imprimir etiqueta', 'printer'], ['/genealogy', 'Genealogia', 'tree'],
  ] },
  { name: 'Recursos', items: [
    ['/guide', 'Guia', 'book'], ['/hermes', 'Hermes', 'spark'],
    ['/catalog', 'Catálogo público', 'globe'],
  ] },
  { name: 'Sistema', items: [['/settings', 'Configurações', 'settings']] },
] as const;

export const guide = [
  ['introduction', 'Introdução'], ['getting-started', 'Primeiros passos'],
  ['architecture', 'Arquitetura'], ['groups-samples', 'Grupos e amostras'],
  ['editor', 'Editor científico'], ['templates', 'Modelos'], ['calculations', 'Cálculos'],
  ['characterizations', 'Caracterizações'], ['genealogy', 'Genealogia'],
  ['label-studio', 'Label'], ['printing', 'Impressão'], ['scanner', 'Scanner'],
  ['privacy', 'Privacidade'], ['files', 'Arquivos científicos'], ['troubleshooting', 'Solução de problemas'],
];

export const settings = [
  ['general', 'Geral', ['Preferências', 'Idioma', 'Aparência']],
  ['account', 'Conta', ['Perfil', 'Autenticação', 'Sessões']],
  ['laboratory', 'Laboratório', ['Identificação de amostras', 'Modelos de etiqueta', 'Impressora', 'Scanner']],
  ['integrations', 'Integrações', ['Hermes', 'MCP', 'Forgejo']],
  ['data', 'Dados', ['Armazenamento', 'Backup', 'Exportação', 'Recuperação']],
] as const;

export const fixture = {
  group: 'Test', name: 'Sample01', code: 'TEST-001', uid: '0123456789ABCDEF',
  groupUrl: '/groups/test', sampleUrl: '/samples/sample01',
};

export const templates = [
  'Amostra genérica', 'Amostra derivada', 'Síntese', 'Processamento', 'Caracterização', 'Cálculo', 'Etiqueta',
];
