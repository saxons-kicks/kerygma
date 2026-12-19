import Dexie, { type EntityTable } from 'dexie';
import type {
  AppSettings,
  BibleDataset,
  Church,
  PreachingLog,
  ResourceItem,
  Series,
  Sermon,
} from '../types/models';
import { DEFAULT_OCCASIONS_IASD } from '../data/themes';

export class KerygmaDB extends Dexie {
  sermons!: EntityTable<Sermon, 'id'>;
  series!: EntityTable<Series, 'id'>;
  churches!: EntityTable<Church, 'id'>;
  preachingLogs!: EntityTable<PreachingLog, 'id'>;
  resources!: EntityTable<ResourceItem, 'id'>;
  settings!: EntityTable<AppSettings, 'id'>;
  customBibles!: EntityTable<BibleDataset, 'id'>;

  constructor() {
    super('kerygma_db');
    this.version(1).stores({
      sermons: 'id, title, status, seriesId, updatedAt, *tags',
      series: 'id, title, updatedAt',
      churches: 'id, name, city, district',
      preachingLogs: 'id, sermonId, churchId, preachedAt',
      resources: 'id, type, title, *tags',
      settings: 'id',
      customBibles: 'id, name, abbrev',
    });
  }
}

export const db = new KerygmaDB();

export function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function nowIso(): string {
  return new Date().toISOString();
}

export async function ensureInitialData(): Promise<void> {
  const existingSettings = await db.settings.get('default');
  if (!existingSettings) {
    await db.settings.put({
      id: 'default',
      locale: 'pt-BR',
      uiTheme: 'dark',
      preacherName: '',
      defaultContext: 'iasd',
      wordsPerMinute: 130,
      defaultThemeId: 'sanctuary-dark',
      activeBibleId: 'blivre',
      occasions: DEFAULT_OCCASIONS_IASD,
    });
  }

  const sermonCount = await db.sermons.count();
  const churchCount = await db.churches.count();
  const resourceCount = await db.resources.count();

  // Seed one welcoming example only on completely fresh install
  if (sermonCount === 0 && churchCount === 0 && resourceCount === 0) {
    const ts = nowIso();
    const churchId = createId();
    await db.churches.add({
      id: churchId,
      name: 'Igreja Central (Exemplo)',
      city: 'Sua Cidade',
      district: 'Distrito Central',
      audienceProfile: 'Público misto — famílias, jovens e idosos. Culto Divino de ~35 min.',
      notes: 'Sonoplastia usa PowerPoint em 16:9. Levar PDF travado como plano B.',
      presetContext: 'iasd',
      createdAt: ts,
      updatedAt: ts,
    });

    await db.resources.bulkAdd([
      {
        id: createId(),
        type: 'quote',
        title: 'Mordomia é o reconhecimento do senhorio de Deus',
        content:
          'Todas as coisas pertencem a Deus. Os homens podem ignorar Suas reivindicações. Enquanto Ele benignamente lhes concede Suas bênçãos, podem utilizá-las para fins egoístas; mas serão chamados a prestar contas de sua mordomia.',
        source: 'Conselhos Sobre Mordomia (Referência de estudo)',
        tags: ['Mordomia', 'Fidelidade'],
        createdAt: ts,
        updatedAt: ts,
      },
      {
        id: createId(),
        type: 'illustration',
        title: 'O Administrador da Fazenda',
        content:
          'Um administrador não acorda achando que a fazenda é dele — ele cuida com excelência porque confia no Dono e ama o propósito daquela terra. Mordomia cristã começa quando trocamos a mentalidade de proprietário pela alegria de sermos confiados por Deus.',
        source: 'Ilustração prática',
        tags: ['Mordomia', 'Propósito'],
        createdAt: ts,
        updatedAt: ts,
      },
    ]);

    const b1 = createId();
    const b2 = createId();
    const b3 = createId();
    const b4 = createId();
    const b5 = createId();
    const b6 = createId();

    const sampleBlocks = [
      {
        id: b1,
        type: 'opening' as const,
        title: 'Dono ou Administrador?',
        content:
          'No mundo secular, mordomia é apenas gerir bens alheios. Na Bíblia, mordomia é estilo de vida: reconhecer que tempo, talentos, templo (saúde) e tesouros vêm das mãos de um Pai generoso.',
        generateSlide: true,
        order: 0,
      },
      {
        id: b2,
        type: 'verse' as const,
        title: 'O Fundamento da Fidelidade',
        reference: 'Salmos 24:1',
        content: 'Do SENHOR é a terra e a sua plenitude, o mundo e os que nele habitam.',
        generateSlide: true,
        order: 1,
      },
      {
        id: b3,
        type: 'point' as const,
        title: '1. Mordomia não começa no bolso — começa no altar',
        content:
          '- Antes de pedir ofertas, Deus entregou Seu Filho.\n- Fidelidade é resposta de gratidão, nunca moeda de troca.\n- Quem entrega o coração não sofre para entregar o resto.',
        generateSlide: true,
        order: 2,
      },
      {
        id: b4,
        type: 'verse' as const,
        title: 'A Promessa de Confiança',
        reference: 'Malaquias 3:10',
        content:
          'Trazei todos os dízimos à casa do tesouro, para que haja mantimento na minha casa, e depois fazei prova de mim nisto, diz o SENHOR dos exércitos, se eu não vos abrir as janelas do céu, e não derramar sobre vós uma bênção tal até que não haja lugar suficiente para a recolherdes.',
        generateSlide: true,
        order: 3,
      },
      {
        id: b5,
        type: 'illustration' as const,
        title: 'Ilustração: O Administrador da Fazenda',
        content:
          'Contar a história do administrador que cuida com alegria do que pertence ao Senhor. Conectar com a rotina semanal da igreja.',
        generateSlide: false,
        order: 4,
      },
      {
        id: b6,
        type: 'appeal' as const,
        title: 'Coloque Deus em Primeiro Lugar Hoje',
        content:
          'Entregue hoje sua agenda, seus dons e sua confiança nas mãos de quem nunca falhou. O Senhor cuida de quem decide honrá-Lo primeiro.',
        generateSlide: true,
        order: 5,
      },
    ];

    await db.sermons.add({
      id: createId(),
      title: 'Mordomia Cristã: Administradores da Graça',
      subtitle: 'Sermão de exemplo — edite, exporte ou importe sua pasta Pregações',
      status: 'ready',
      mainScripture: 'Malaquias 3:10',
      tags: ['Mordomia', 'Fidelidade', 'Gratidão'],
      themeId: 'sanctuary-dark',
      authorName: 'Exemplo Kerygma',
      targetDurationMin: 30,
      blocks: sampleBlocks,
      slides: [
        {
          id: createId(),
          layout: 'cover',
          title: 'Mordomia Cristã: Administradores da Graça',
          subtitle: 'Malaquias 3:10',
          body: '',
          footer: 'Kerygma',
          speakerNotes: 'Boas-vindas e oração inicial antes de abrir o tema.',
        },
        {
          id: createId(),
          blockId: b1,
          layout: 'title_body',
          title: 'Dono ou Administrador?',
          body: sampleBlocks[0].content,
          speakerNotes: sampleBlocks[0].content,
        },
        {
          id: createId(),
          blockId: b2,
          layout: 'verse',
          title: 'Salmos 24:1',
          body: sampleBlocks[1].content,
          footer: 'Bíblia Livre (BLIVRE)',
          speakerNotes: 'Ler pausadamente e enfatizar: tudo pertence ao Senhor.',
        },
        {
          id: createId(),
          blockId: b3,
          layout: 'bullets',
          title: sampleBlocks[2].title,
          body: sampleBlocks[2].content,
          speakerNotes: sampleBlocks[2].content,
        },
        {
          id: createId(),
          blockId: b4,
          layout: 'verse',
          title: 'Malaquias 3:10',
          body: sampleBlocks[3].content,
          footer: 'Bíblia Livre (BLIVRE)',
          speakerNotes: 'Destacar o convite único de Deus: "fazei prova de Mim".',
        },
        {
          id: createId(),
          blockId: b6,
          layout: 'appeal',
          title: sampleBlocks[5].title,
          body: sampleBlocks[5].content,
          speakerNotes: 'Fazer o apelo final convidando a igreja para oração de consagração.',
        },
      ],
      versions: [
        {
          id: createId(),
          label: 'v1 — Culto Divino (30min)',
          notes: 'Versão inicial de exemplo',
          createdAt: ts,
          themeId: 'sanctuary-dark',
          blocksSnapshot: sampleBlocks,
          slidesSnapshot: [],
        },
      ],
      activeVersionLabel: 'v1 — Culto Divino (30min)',
      createdAt: ts,
      updatedAt: ts,
    });
  }
}
