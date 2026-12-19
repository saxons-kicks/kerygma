import type { BlockType, SermonBlock, SlideTheme } from '../types/models';

export const SLIDE_THEMES: SlideTheme[] = [
  {
    id: 'sanctuary-dark',
    name: 'Santuário Escuro',
    description: 'Alto contraste elegante para projetores de igreja',
    bgColor: '#0f172a',
    bgGradientEnd: '#1e293b',
    surfaceColor: '#1e293b',
    titleColor: '#f8fafc',
    bodyColor: '#e2e8f0',
    accentColor: '#f59e0b',
    mutedColor: '#94a3b8',
    fontHeading: 'Georgia, serif',
    fontBody: 'Arial, sans-serif',
    isDark: true,
  },
  {
    id: 'editorial-light',
    name: 'Editorial Claro',
    description: 'Fundo marfim suave com tipografia limpa e acolhedora',
    bgColor: '#f8f6f1',
    bgGradientEnd: '#efeae0',
    surfaceColor: '#ffffff',
    titleColor: '#1c1917',
    bodyColor: '#334155',
    accentColor: '#b45309',
    mutedColor: '#64748b',
    fontHeading: 'Georgia, serif',
    fontBody: 'Arial, sans-serif',
    isDark: false,
  },
  {
    id: 'deep-navy',
    name: 'Azul Profundo',
    description: 'Clássico para cultos solenes e séries doutrinárias',
    bgColor: '#0b1d3a',
    bgGradientEnd: '#15325e',
    surfaceColor: '#173766',
    titleColor: '#ffffff',
    bodyColor: '#dbeafe',
    accentColor: '#38bdf8',
    mutedColor: '#93c5fd',
    fontHeading: 'Arial, sans-serif',
    fontBody: 'Arial, sans-serif',
    isDark: true,
  },
  {
    id: 'warm-papyrus',
    name: 'Papiro Quente',
    description: 'Tons terrosos ideais para histórias bíblicas e estudos',
    bgColor: '#29211b',
    bgGradientEnd: '#3f3126',
    surfaceColor: '#3c2f25',
    titleColor: '#fef3c7',
    bodyColor: '#f5e6d3',
    accentColor: '#f59e0b',
    mutedColor: '#d6bfa8',
    fontHeading: 'Georgia, serif',
    fontBody: 'Arial, sans-serif',
    isDark: true,
  },
  {
    id: 'olive-calm',
    name: 'Oliva Sereno',
    description: 'Verde profundo tranquilo para mordomia, família e devocionais',
    bgColor: '#13261f',
    bgGradientEnd: '#1f3c31',
    surfaceColor: '#1e3a2f',
    titleColor: '#f0fdf4',
    bodyColor: '#dcfce7',
    accentColor: '#fbbf24',
    mutedColor: '#86efac',
    fontHeading: 'Georgia, serif',
    fontBody: 'Arial, sans-serif',
    isDark: true,
  },
  {
    id: 'graphite-minimal',
    name: 'Minimalista Grafite',
    description: 'Preto fosco moderno para culto jovem e projeção em LED',
    bgColor: '#111111',
    bgGradientEnd: '#1c1c1e',
    surfaceColor: '#1f1f22',
    titleColor: '#ffffff',
    bodyColor: '#e4e4e7',
    accentColor: '#eab308',
    mutedColor: '#a1a1aa',
    fontHeading: 'Arial, sans-serif',
    fontBody: 'Arial, sans-serif',
    isDark: true,
  },
];

export function getThemeById(themeId?: string): SlideTheme {
  return SLIDE_THEMES.find((t) => t.id === themeId) ?? SLIDE_THEMES[0];
}

export const BLOCK_TYPE_META: Record<
  BlockType,
  { label: string; shortLabel: string; colorClass: string; defaultSlide: boolean; placeholder: string }
> = {
  opening: {
    label: 'Abertura / Introdução',
    shortLabel: 'Abertura',
    colorClass: 'bg-sky-100 text-sky-800 border-sky-200',
    defaultSlide: true,
    placeholder: 'Contextualize o tema, faça uma pergunta envolvente ou conecte com o cotidiano da igreja...',
  },
  verse: {
    label: 'Versículo Bíblico',
    shortLabel: 'Versículo',
    colorClass: 'bg-amber-100 text-amber-900 border-amber-200',
    defaultSlide: true,
    placeholder: 'Digite a referência acima (ex.: Ml 3:10) para puxar o texto offline ou escreva a passagem...',
  },
  point: {
    label: 'Ponto Principal',
    shortLabel: 'Ponto',
    colorClass: 'bg-indigo-100 text-indigo-800 border-indigo-200',
    defaultSlide: true,
    placeholder: 'Desenvolva o argumento principal. Linhas iniciadas com "- " viram tópicos limpos no slide.',
  },
  quote: {
    label: 'Citação / Texto de Apoio',
    shortLabel: 'Citação',
    colorClass: 'bg-purple-100 text-purple-800 border-purple-200',
    defaultSlide: true,
    placeholder: 'Cole ou insira uma citação (ex.: Ellen G. White, comentário bíblico, autor cristão)...',
  },
  illustration: {
    label: 'Ilustração / História',
    shortLabel: 'Ilustração',
    colorClass: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    defaultSlide: false,
    placeholder: 'Conte uma história real, metáfora ou exemplo prático para fixar o ponto na mente dos ouvintes...',
  },
  application: {
    label: 'Aplicação Prática',
    shortLabel: 'Aplicação',
    colorClass: 'bg-teal-100 text-teal-800 border-teal-200',
    defaultSlide: true,
    placeholder: 'Como a igreja vive essa verdade de segunda a sexta? Liste passos concretos...',
  },
  appeal: {
    label: 'Conclusão & Apelo',
    shortLabel: 'Apelo',
    colorClass: 'bg-rose-100 text-rose-800 border-rose-200',
    defaultSlide: true,
    placeholder: 'Resuma a mensagem central e faça o convite final de decisão e oração...',
  },
  note: {
    label: 'Nota Privada do Orador',
    shortLabel: 'Nota',
    colorClass: 'bg-slate-100 text-slate-700 border-slate-200',
    defaultSlide: false,
    placeholder: 'Lembretes só para você no Modo Púlpito (pausas, dinâmica, observações — não vira slide)...',
  },
};

export interface SermonTemplate {
  id: string;
  name: string;
  description: string;
  targetDurationMin: number;
  createBlocks: () => Omit<SermonBlock, 'id'>[];
}

export const SERMON_TEMPLATES: SermonTemplate[] = [
  {
    id: 'expository',
    name: 'Expositivo (Texto-base)',
    description: 'Fidelidade ao texto bíblico: contexto, 3 verdades extraídas da passagem, aplicação e apelo.',
    targetDurationMin: 35,
    createBlocks: () => [
      { type: 'opening', title: 'Introdução & Contexto', content: '', generateSlide: true, order: 0 },
      { type: 'verse', title: 'Leitura Bíblica Principal', reference: '', content: '', generateSlide: true, order: 1 },
      { type: 'point', title: '1. O que o texto revela sobre Deus', content: '', generateSlide: true, order: 2 },
      { type: 'point', title: '2. O que o texto revela sobre nós', content: '', generateSlide: true, order: 3 },
      { type: 'illustration', title: 'Ilustração Central', content: '', generateSlide: false, order: 4 },
      { type: 'application', title: '3. Como viver isso hoje', content: '', generateSlide: true, order: 5 },
      { type: 'appeal', title: 'Apelo & Oração Final', content: '', generateSlide: true, order: 6 },
    ],
  },
  {
    id: 'thematic',
    name: 'Temático (3 Pontos)',
    description: 'Ideal para temas como Mordomia, Família, Profecia, Esperança ou Culto Jovem.',
    targetDurationMin: 30,
    createBlocks: () => [
      { type: 'opening', title: 'Gancho Inicial', content: '', generateSlide: true, order: 0 },
      { type: 'verse', title: 'Texto-Chave', reference: '', content: '', generateSlide: true, order: 1 },
      { type: 'point', title: 'Ponto 1 — O Princípio', content: '', generateSlide: true, order: 2 },
      { type: 'point', title: 'Ponto 2 — O Conflito', content: '', generateSlide: true, order: 3 },
      { type: 'quote', title: 'Citação de Apoio', author: '', content: '', generateSlide: true, order: 4 },
      { type: 'point', title: 'Ponto 3 — A Resposta em Cristo', content: '', generateSlide: true, order: 5 },
      { type: 'appeal', title: 'Decisão de Hoje', content: '', generateSlide: true, order: 6 },
    ],
  },
  {
    id: 'narrative',
    name: 'Narrativo / Biográfico',
    description: 'Perfeito para séries de personagens bíblicos (ex.: Personagens da Cruz, Daniel, Davi).',
    targetDurationMin: 35,
    createBlocks: () => [
      { type: 'opening', title: 'Cenário da História', content: '', generateSlide: true, order: 0 },
      { type: 'verse', title: 'A Cena Bíblica', reference: '', content: '', generateSlide: true, order: 1 },
      { type: 'point', title: 'A Tensão / A Crise', content: '', generateSlide: true, order: 2 },
      { type: 'point', title: 'A Virada da Graça', content: '', generateSlide: true, order: 3 },
      { type: 'application', title: 'Onde Nós Estamos Nessa História?', content: '', generateSlide: true, order: 4 },
      { type: 'appeal', title: 'Convite Final', content: '', generateSlide: true, order: 5 },
    ],
  },
  {
    id: 'bible-study',
    name: 'Estudo Bíblico / Quarta',
    description: 'Formato didático com perguntas, textos paralelos e síntese clara.',
    targetDurationMin: 25,
    createBlocks: () => [
      { type: 'opening', title: 'Pergunta do Estudo', content: '', generateSlide: true, order: 0 },
      { type: 'verse', title: 'Texto 1', reference: '', content: '', generateSlide: true, order: 1 },
      { type: 'verse', title: 'Texto 2', reference: '', content: '', generateSlide: true, order: 2 },
      { type: 'point', title: 'Resumo Doutrinário', content: '', generateSlide: true, order: 3 },
      { type: 'application', title: 'Compromisso Prático', content: '', generateSlide: true, order: 4 },
    ],
  },
  {
    id: 'blank',
    name: 'Em Branco',
    description: 'Comece livremente montando seus próprios blocos.',
    targetDurationMin: 30,
    createBlocks: () => [
      { type: 'opening', title: 'Abertura', content: '', generateSlide: true, order: 0 },
    ],
  },
];

export const DEFAULT_OCCASIONS_IASD = [
  'Culto Divino (Sábado manhã)',
  'Culto Jovem (JA)',
  'Pôr do Sol (Sexta)',
  'Culto de Quarta',
  'Culto de Domingo',
  'Semana de Oração',
  'Escola Sabatina',
  'Pequeno Grupo',
  'Evento / Congresso',
];

export const DEFAULT_OCCASIONS_GENERAL = [
  'Culto de Celebração',
  'Culto de Jovens',
  'Culto de Ensino / Estudo',
  'Célula / Pequeno Grupo',
  'Conferência / Retiro',
  'Devocional',
];
