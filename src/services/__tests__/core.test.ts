import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import type { BibleDataset, Sermon } from '../../types/models';
import {
  lookupScripture,
  parseExternalBibleJson,
  parseScriptureReference,
  searchBibleText,
} from '../bibleEngine';
import {
  groupImportedSermons,
  parseKerygmaBundleText,
  parseTitleAndVersionFromFilename,
  type ParsedImportedSermon,
} from '../importers';
import { convertSlideToFreeform, estimateSermonMinutes, syncSlidesFromBlocks } from '../slideGenerator';
import { SLIDE_THEMES } from '../../data/themes';

const blivrePath = path.resolve(process.cwd(), 'public/bible/blivre.json');
const blivre = JSON.parse(fs.readFileSync(blivrePath, 'utf-8')) as BibleDataset;

describe('U-01 & U-02: Bible Engine (BLIVRE offline dataset)', () => {
  it('loads all 66 canonical books and 31,103 verses', () => {
    expect(blivre.books.length).toBe(66);
    const total = blivre.books.reduce((acc, b) => acc + b.chapters.reduce((a, c) => a + c.length, 0), 0);
    expect(total).toBe(31103);
  });

  it('parses Portuguese scripture references cleanly including ranges and whole chapters', () => {
    expect(parseScriptureReference('Ml 3:10')).toEqual({
      bookQuery: 'Ml',
      chapter: 3,
      verseStart: 10,
      verseEnd: 10,
    });
    expect(parseScriptureReference('1 Co 12:7-11')).toEqual({
      bookQuery: '1 Co',
      chapter: 12,
      verseStart: 7,
      verseEnd: 11,
    });
    expect(parseScriptureReference('Sl 23')).toEqual({
      bookQuery: 'Sl',
      chapter: 23,
      verseStart: undefined,
      verseEnd: undefined,
    });
    expect(parseScriptureReference('')).toBeNull();
    expect(parseScriptureReference('texto sem numero')).toBeNull();
  });

  it('looks up Malaquias 3:10, João 3:16, Jó 1:1, 1 Co 12:7-11, and handles invalid references safely', () => {
    const ml = lookupScripture(blivre, 'Ml 3:10');
    expect(ml?.referenceLabel).toBe('Malaquias 3:10');
    expect(ml?.combinedText.toLowerCase()).toContain('dízimos');

    const jhn = lookupScripture(blivre, 'Jo 3:16');
    expect(jhn?.referenceLabel).toBe('João 3:16');
    expect(jhn?.combinedText.toLowerCase()).toContain('amou ao mundo');

    const jhnNoAccent = lookupScripture(blivre, 'Joao 3:16');
    expect(jhnNoAccent?.referenceLabel).toBe('João 3:16');

    const job = lookupScripture(blivre, 'Jó 1:1');
    expect(job?.referenceLabel).toBe('Jó 1:1');
    expect(job?.combinedText.toLowerCase()).toContain('uz');

    const range = lookupScripture(blivre, '1 Co 12:7-11');
    expect(range?.verses.length).toBe(5);
    expect(range?.referenceLabel).toBe('1 Coríntios 12:7-11');

    const wholeChapter = lookupScripture(blivre, 'Sl 23');
    expect(wholeChapter?.verses.length).toBe(6);

    expect(lookupScripture(blivre, 'LivroInexistente 1:1')).toBeNull();
    expect(lookupScripture(blivre, 'Ml 99:1')).toBeNull();
  });

  it('searches full-text across offline verses with accent insensitivity', () => {
    const withAccent = searchBibleText(blivre, 'sábado', 20);
    const withoutAccent = searchBibleText(blivre, 'sabado', 20);
    expect(withAccent.length).toBeGreaterThan(5);
    expect(withoutAccent.length).toBe(withAccent.length);
    expect(searchBibleText(blivre, 'a', 10)).toEqual([]);
  });

  it('imports external Bible JSON (Bodruk array format) and rejects malformed JSON', () => {
    const bodrukSample = JSON.stringify([
      { abbrev: 'gn', name: 'Gênesis', chapters: [['No princípio criou Deus os céus e a terra.']] },
    ]);
    const parsed = parseExternalBibleJson(bodrukSample, 'ACF.json');
    expect(parsed.name).toBe('ACF');
    expect(parsed.books.length).toBe(1);
    expect(parsed.books[0].chapters[0][0]).toContain('No princípio');

    expect(() => parseExternalBibleJson('{"invalid": true}', 'bad.json')).toThrow();
  });
});

describe('U-03: Importer filename normalization, version grouping, and bundle validation', () => {
  it('detects version suffixes and groups messy filenames under one sermon', () => {
    expect(parseTitleAndVersionFromFilename('Mordomia Cristã (versão 4).pptx')).toMatchObject({
      baseTitle: 'Mordomia Cristã',
      versionLabel: 'versão 4',
    });
    expect(parseTitleAndVersionFromFilename('Ainda_Que_Nao_Pregacao_Daniel_3 (2).pptx')).toMatchObject({
      baseTitle: 'Ainda Que Nao Pregacao Daniel 3',
      versionLabel: 'Cópia 2',
    });
    expect(parseTitleAndVersionFromFilename('A importância da Família na Vida Cristã-1.pptx')).toMatchObject({
      baseTitle: 'A importância da Família na Vida Cristã',
      versionLabel: 'Revisão 1',
    });
    expect(parseTitleAndVersionFromFilename('TEMA_01 - 14_FEV.pptx.pptx')).toMatchObject({
      baseTitle: 'TEMA 01 - 14 FEV',
      versionLabel: 'Original',
    });

    const mk = (fileName: string, slideCount: number, folder = 'Pregações'): ParsedImportedSermon => {
      const p = parseTitleAndVersionFromFilename(fileName);
      return {
        title: p.baseTitle,
        baseGroupKey: p.baseGroupKey,
        versionLabel: p.versionLabel,
        sourceFileName: fileName,
        sourceFolder: folder,
        blocks: [],
        slides: [],
        slideCount,
        notesCount: 0,
        imagesCount: 0,
      };
    };

    const groups = groupImportedSermons([
      mk('Mordomia Cristã.pptx', 7),
      mk('Mordomia Cristã (versão 2).pptx', 13),
      mk('Mordomia Cristã (versão 3).pptx', 7),
      mk('01-Crucificado.pptx', 17, 'Série - Personagens da Cruz'),
    ]);
    expect(groups.length).toBe(2);
    const mordomia = groups.find((g) => g.title === 'Mordomia Cristã')!;
    expect(mordomia.items.length).toBe(3);
    expect(mordomia.recommendedPrimaryIndex).toBe(1);
    expect(mordomia.seriesName).toBeUndefined();

    const serieItem = groups.find((g) => g.title === '01-Crucificado')!;
    expect(serieItem.seriesName).toBe('Série - Personagens da Cruz');
  });

  it('rejects invalid .kerygma bundles cleanly', () => {
    expect(() => parseKerygmaBundleText('{"format":"wrong"}')).toThrow();
  });
});

describe('U-04 & U-05: Slide Generator, Freeform conversion, and pacing', () => {
  it('syncs slides deterministically from blocks, preserves freeform slides and standalone slides', () => {
    const sermon: Sermon = {
      id: 's1',
      title: 'Teste Mordomia',
      mainScripture: 'Ml 3:10',
      status: 'draft',
      tags: [],
      themeId: SLIDE_THEMES[0].id,
      authorName: 'Mateus',
      targetDurationMin: 30,
      blocks: [
        { id: 'b1', type: 'verse', title: 'Texto', reference: 'Ml 3:10', content: 'Trazei todos os dízimos', generateSlide: true, order: 0 },
        { id: 'b2', type: 'illustration', title: 'História', content: 'Não vira slide', generateSlide: false, order: 1 },
        { id: 'b3', type: 'appeal', title: 'Apelo', content: 'Entregue sua vida hoje', generateSlide: true, order: 2 },
      ],
      slides: [
        { id: 'extra-1', layout: 'title_body', title: 'Slide Avulso', body: 'Mantido', speakerNotes: '' },
      ],
      versions: [],
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
    };

    const slides = syncSlidesFromBlocks(sermon);
    expect(slides.length).toBe(4); // cover + b1 + b3 + extra-1
    expect(slides[0].layout).toBe('cover');
    expect(slides[1].layout).toBe('verse');
    expect(slides[2].layout).toBe('appeal');
    expect(slides[3].id).toBe('extra-1');

    // Convert slide[1] to freeform and re-sync: must keep freeform layout & elements intact
    const free = convertSlideToFreeform(slides[1], SLIDE_THEMES[0]);
    expect(free.layout).toBe('freeform');
    expect((free.elements ?? []).length).toBeGreaterThanOrEqual(2);
    for (const el of free.elements ?? []) {
      expect(el.x).toBeGreaterThanOrEqual(0);
      expect(el.x).toBeLessThanOrEqual(100);
      expect(el.y).toBeGreaterThanOrEqual(0);
      expect(el.y).toBeLessThanOrEqual(100);
    }

    const resynced = syncSlidesFromBlocks({ ...sermon, slides: [slides[0], free, slides[2], slides[3]] });
    expect(resynced[1].layout).toBe('freeform');
    expect(resynced[1].elements).toEqual(free.elements);

    // Pacing scales inversely with wordsPerMinute
    const slow = estimateSermonMinutes(sermon.blocks, 90);
    const fast = estimateSermonMinutes(sermon.blocks, 180);
    expect(slow).toBeGreaterThanOrEqual(fast);
    expect(fast).toBeGreaterThanOrEqual(1);
  });
});
