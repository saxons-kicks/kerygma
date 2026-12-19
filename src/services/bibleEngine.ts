import type { BibleBook, BibleDataset } from '../types/models';

export interface ParsedScriptureRef {
  bookQuery: string;
  chapter: number;
  verseStart?: number;
  verseEnd?: number;
}

export interface ScriptureLookupResult {
  book: BibleBook;
  chapter: number;
  verseStart: number;
  verseEnd: number;
  referenceLabel: string;
  verses: { number: number; text: string }[];
  combinedText: string;
}

export interface BibleSearchHit {
  bookId: number;
  bookName: string;
  bookAbbrev: string;
  chapter: number;
  verse: number;
  referenceLabel: string;
  text: string;
}

let cachedDefaultBible: BibleDataset | null = null;
let loadingPromise: Promise<BibleDataset> | null = null;

export async function loadDefaultBible(): Promise<BibleDataset> {
  if (cachedDefaultBible) return cachedDefaultBible;
  if (!loadingPromise) {
    loadingPromise = fetch('/bible/blivre.json')
      .then((res) => {
        if (!res.ok) throw new Error(`Falha ao carregar Bíblia offline (${res.status})`);
        return res.json() as Promise<BibleDataset>;
      })
      .then((data) => {
        cachedDefaultBible = data;
        return data;
      });
  }
  return loadingPromise;
}

export function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

const BOOK_ALIASES: Record<string, string[]> = {
  GEN: ['gn', 'gen', 'genesis'],
  EXO: ['ex', 'exo', 'exodo'],
  LEV: ['lv', 'lev', 'levitico'],
  NUM: ['nm', 'num', 'numeros'],
  DEU: ['dt', 'deu', 'deuteronomio'],
  JOS: ['js', 'jos', 'josue'],
  JDG: ['jz', 'jdg', 'juizes'],
  RUT: ['rt', 'rut', 'rute'],
  '1SA': ['1sm', '1sa', '1 samuel', '1samuel', 'i samuel', '1 sm'],
  '2SA': ['2sm', '2sa', '2 samuel', '2samuel', 'ii samuel', '2 sm'],
  '1KI': ['1rs', '1ki', '1 reis', '1reis', 'i reis', '1 rs'],
  '2KI': ['2rs', '2ki', '2 reis', '2reis', 'ii reis', '2 rs'],
  '1CH': ['1cr', '1ch', '1 cronicas', '1cronicas', 'i cronicas', '1 cr'],
  '2CH': ['2cr', '2ch', '2 cronicas', '2cronicas', 'ii cronicas', '2 cr'],
  EZR: ['ed', 'ezr', 'esdras'],
  NEH: ['ne', 'neh', 'neemias'],
  EST: ['et', 'est', 'ester'],
  JOB: ['jo', 'jb', 'job'],
  PSA: ['sl', 'sal', 'psa', 'salmo', 'salmos'],
  PRO: ['pv', 'pro', 'prov', 'proverbios'],
  ECC: ['ec', 'ecc', 'eclesiastes'],
  SNG: ['ct', 'cant', 'cantares', 'cantico', 'canticos'],
  ISA: ['is', 'isa', 'isaias'],
  JER: ['jr', 'jer', 'jeremias'],
  LAM: ['lm', 'lam', 'lamentacoes'],
  EZK: ['ez', 'ezk', 'ezequiel'],
  DAN: ['dn', 'dan', 'daniel'],
  HOS: ['os', 'hos', 'oseias'],
  JOL: ['jl', 'jol', 'joel'],
  AMO: ['am', 'amo', 'amos'],
  OBA: ['ob', 'oba', 'obadias'],
  JON: ['jn', 'jon', 'jonas'],
  MIC: ['mq', 'mic', 'miqueias'],
  NAM: ['na', 'nam', 'naum'],
  HAB: ['hc', 'hab', 'habacuque'],
  ZEP: ['sf', 'zep', 'sofonias'],
  HAG: ['ag', 'hag', 'ageu'],
  ZEC: ['zc', 'zec', 'zacarias'],
  MAL: ['ml', 'mal', 'malaquias'],
  MAT: ['mt', 'mat', 'mateus'],
  MRK: ['mc', 'mrk', 'marcos'],
  LUK: ['lc', 'luk', 'lucas'],
  JHN: ['jo', 'joao', 'jhn'],
  ACT: ['at', 'act', 'atos'],
  ROM: ['rm', 'rom', 'romanos'],
  '1CO': ['1co', '1 corintios', '1corintios', 'i corintios', '1 co'],
  '2CO': ['2co', '2 corintios', '2corintios', 'ii corintios', '2 co'],
  GAL: ['gl', 'gal', 'galatas'],
  EPH: ['ef', 'eph', 'efesios'],
  PHP: ['fp', 'php', 'filipenses'],
  COL: ['cl', 'col', 'colossenses'],
  '1TH': ['1ts', '1th', '1 tessalonicenses', '1tessalonicenses', '1 ts'],
  '2TH': ['2ts', '2th', '2 tessalonicenses', '2tessalonicenses', '2 ts'],
  '1TI': ['1tm', '1ti', '1 timoteo', '1timoteo', '1 tm'],
  '2TI': ['2tm', '2ti', '2 timoteo', '2timoteo', '2 tm'],
  TIT: ['tt', 'tit', 'tito'],
  PHM: ['fm', 'phm', 'filemom', 'filemon'],
  HEB: ['hb', 'heb', 'hebreus'],
  JAS: ['tg', 'jas', 'tiago'],
  '1PE': ['1pe', '1 pedro', '1pedro', 'i pedro', '1 pe'],
  '2PE': ['2pe', '2 pedro', '2pedro', 'ii pedro', '2 pe'],
  '1JN': ['1jo', '1jn', '1 joao', '1joao', 'i joao', '1 jo'],
  '2JN': ['2jo', '2jn', '2 joao', '2joao', 'ii joao', '2 jo'],
  '3JN': ['3jo', '3jn', '3 joao', '3joao', 'iii joao', '3 jo'],
  JUD: ['jd', 'jud', 'judas'],
  REV: ['ap', 'rev', 'apocalipse'],
};

export function parseScriptureReference(input: string): ParsedScriptureRef | null {
  const cleaned = input.trim().replace(/[,;.]+$/, '');
  if (!cleaned) return null;

  // Match e.g. "1 Co 12:7-11", "Ml 3:10", "João 3.16", "Sl 23", "Apocalipse 14:6-12"
  const match = cleaned.match(
    /^([1-3]?\s*[A-Za-zÀ-ÿ]+(?:\s+[A-Za-zÀ-ÿ]+)*?)\s+(\d+)(?:\s*[:.,]\s*(\d+)(?:\s*[-–]\s*(\d+))?)?$/
  );
  if (!match) return null;

  const [, rawBook, rawChapter, rawStart, rawEnd] = match;
  const chapter = Number(rawChapter);
  if (!Number.isInteger(chapter) || chapter < 1) return null;

  const verseStart = rawStart ? Number(rawStart) : undefined;
  const verseEnd = rawEnd ? Number(rawEnd) : verseStart;

  if (verseStart !== undefined && (!Number.isInteger(verseStart) || verseStart < 1)) return null;
  if (verseEnd !== undefined && (!Number.isInteger(verseEnd) || verseEnd < (verseStart ?? 1))) return null;

  return {
    bookQuery: rawBook.trim(),
    chapter,
    verseStart,
    verseEnd,
  };
}

export function findBibleBook(bible: BibleDataset, rawBookQuery: string): BibleBook | null {
  const norm = normalizeText(rawBookQuery);
  const compact = norm.replace(/\s+/g, '');

  // Special disambiguation: "jó" (with accent) vs "jo" (João)
  if (rawBookQuery.trim().toLowerCase() === 'jó') {
    return bible.books.find((b) => b.code === 'JOB') ?? null;
  }
  if (norm === 'jo' || norm === 'joao') {
    return bible.books.find((b) => b.code === 'JHN') ?? null;
  }

  // Exact match on normalized name, abbrev, or code
  for (const book of bible.books) {
    const bName = normalizeText(book.name);
    const bAbbrev = normalizeText(book.abbrev);
    const bCode = normalizeText(book.code);
    if (norm === bName || norm === bAbbrev || norm === bCode || compact === bName.replace(/\s+/g, '')) {
      return book;
    }
  }

  // Alias table match
  for (const book of bible.books) {
    const aliases = BOOK_ALIASES[book.code] ?? [];
    if (aliases.includes(norm) || aliases.includes(compact)) {
      return book;
    }
  }

  // Prefix match
  for (const book of bible.books) {
    const bName = normalizeText(book.name);
    if (bName.startsWith(norm) && norm.length >= 2) {
      return book;
    }
  }

  return null;
}

export function lookupScripture(bible: BibleDataset, input: string): ScriptureLookupResult | null {
  const parsed = parseScriptureReference(input);
  if (!parsed) return null;

  const book = findBibleBook(bible, parsed.bookQuery);
  if (!book) return null;

  const chapterArr = book.chapters[parsed.chapter - 1];
  if (!chapterArr || chapterArr.length === 0) return null;

  const start = parsed.verseStart ? Math.min(parsed.verseStart, chapterArr.length) : 1;
  const end = parsed.verseEnd
    ? Math.min(parsed.verseEnd, chapterArr.length)
    : parsed.verseStart
      ? start
      : Math.min(chapterArr.length, 6);

  const verses: { number: number; text: string }[] = [];
  for (let v = start; v <= end; v++) {
    const text = chapterArr[v - 1];
    if (text) verses.push({ number: v, text });
  }
  if (verses.length === 0) return null;

  const referenceLabel =
    start === end ? `${book.name} ${parsed.chapter}:${start}` : `${book.name} ${parsed.chapter}:${start}-${end}`;

  const combinedText =
    verses.length === 1
      ? verses[0].text
      : verses.map((v) => `${v.number} ${v.text}`).join(' ');

  return {
    book,
    chapter: parsed.chapter,
    verseStart: start,
    verseEnd: end,
    referenceLabel,
    verses,
    combinedText,
  };
}

export function searchBibleText(bible: BibleDataset, query: string, limit = 60): BibleSearchHit[] {
  const normQuery = normalizeText(query);
  if (normQuery.length < 2) return [];

  const terms = normQuery.split(' ').filter((t) => t.length >= 2);
  if (terms.length === 0) return [];

  const hits: BibleSearchHit[] = [];

  for (const book of bible.books) {
    for (let cIdx = 0; cIdx < book.chapters.length; cIdx++) {
      const ch = book.chapters[cIdx];
      for (let vIdx = 0; vIdx < ch.length; vIdx++) {
        const text = ch[vIdx];
        if (!text) continue;
        const normVerse = normalizeText(text);
        let matched = true;
        for (const term of terms) {
          if (!normVerse.includes(term)) {
            matched = false;
            break;
          }
        }
        if (matched) {
          hits.push({
            bookId: book.id,
            bookName: book.name,
            bookAbbrev: book.abbrev,
            chapter: cIdx + 1,
            verse: vIdx + 1,
            referenceLabel: `${book.name} ${cIdx + 1}:${vIdx + 1}`,
            text,
          });
          if (hits.length >= limit) return hits;
        }
      }
    }
  }
  return hits;
}

/**
 * Import external Bible JSON (supports Kerygma native format and Thiago Bodruk format: [{abbrev, name, chapters: string[][]}])
 */
export function parseExternalBibleJson(rawText: string, fileName: string): BibleDataset {
  const parsed = JSON.parse(rawText);
  if (parsed && typeof parsed === 'object' && Array.isArray(parsed.books)) {
    return parsed as BibleDataset;
  }
  if (Array.isArray(parsed) && parsed.length > 0 && Array.isArray(parsed[0]?.chapters)) {
    const cleanName = fileName.replace(/\.json$/i, '');
    const books: BibleBook[] = parsed.map((item: { abbrev?: string; name?: string; chapters: string[][] }, idx: number) => ({
      id: idx + 1,
      code: (item.abbrev ?? `B${idx + 1}`).toUpperCase(),
      name: item.name ?? item.abbrev ?? `Livro ${idx + 1}`,
      abbrev: item.abbrev ?? `L${idx + 1}`,
      chapters: item.chapters.map((ch) => (Array.isArray(ch) ? ch.map((v) => String(v).trim()) : [])),
    }));
    return {
      id: `custom-${Date.now().toString(36)}`,
      name: cleanName,
      abbrev: cleanName.slice(0, 8).toUpperCase(),
      language: 'pt-BR',
      license: 'Importada localmente pelo usuário',
      books,
    };
  }
  throw new Error('Formato JSON de Bíblia não reconhecido. Use formato Kerygma ou array de livros (Bodruk).');
}
