export const ptBR = {
  app: {
    name: 'Kerygma',
    tagline: 'Sermões, Slides & Púlpito — Offline-First',
  },
  nav: {
    library: 'Sermões',
    series: 'Séries',
    churches: 'Igrejas',
    resources: 'Bíblia & Recursos',
    settings: 'Backup & Config',
  },
  status: {
    idea: 'Ideia',
    draft: 'Rascunho',
    ready: 'Pronto',
  },
  actions: {
    newSermon: 'Novo Sermão',
    importFiles: 'Importar (.pptx / .docx / Pasta)',
    pulpitMode: 'Modo Púlpito',
    presentFullscreen: 'Projetar Tela Cheia',
    saveVersion: 'Salvar Versão',
    export: 'Exportar',
    delete: 'Excluir',
    cancel: 'Cancelar',
    save: 'Salvar',
    close: 'Fechar',
  },
} as const;

export type LocaleKey = 'pt-BR';
export const messages = {
  'pt-BR': ptBR,
};

export function t() {
  return messages['pt-BR'];
}
