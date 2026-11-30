export const sections = [
  { name: 'Área de trabalho', items: [
    ['/', 'Visão geral', 'home'], ['/samples', 'Amostras', 'flask'],
    ['/groups', 'Grupos', 'folder'], ['/templates', 'Modelos', 'layers'],
    ['/guide', 'Ajuda', 'book'],
  ] },
  { name: 'Ferramentas', items: [
    ['/calculations', 'Cálculos', 'grid'], ['/labels', 'Etiqueta', 'tag'],
    ['/genealogy', 'Genealogia', 'tree'],
  ] },
] as const;

export const secondarySearchItems = [
  ['/hermes', 'Hermes', 'spark'],
  ['/catalog', 'Catálogo público', 'globe'],
  ['/settings', 'Configurações', 'settings'],
] as const;

export const guide = [
  ['introduction', 'Introdução'], ['getting-started', 'Primeiros passos'],
  ['architecture', 'Arquitetura'], ['groups-samples', 'Grupos e amostras'],
  ['editor', 'Editor científico'], ['templates', 'Modelos'], ['calculations', 'Cálculos'],
  ['characterizations', 'Caracterizações'], ['genealogy', 'Genealogia'],
  ['label-studio', 'Simulação de Etiqueta'], ['printing', 'Impressão'], ['scanner', 'Scanner'],
  ['updates', 'Atualizações do sistema'], ['privacy', 'Privacidade'], ['files', 'Arquivos científicos'], ['troubleshooting', 'Solução de problemas'],
];

export const settings = [
  ['general', 'Geral', ['Preferências', 'Idioma', 'Aparência']],
  ['account', 'Conta', ['Perfil', 'Autenticação', 'Sessões']],
  ['laboratory', 'Laboratório', ['Identificação de amostras', 'Scanner']],
  ['labels', 'Etiquetas', []],
  ['updates', 'Atualizações', []],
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
