import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import JSZip from 'jszip';
import PptxGenJS from 'pptxgenjs';
import { jsPDF } from 'jspdf';
import { createId, db, ensureInitialData, nowIso } from '../../db/database';
import { parseFullBackupZip, parseKerygmaBundleText, parsePptxBuffer } from '../importers';
import type { KerygmaBundle, KerygmaFullBackup } from '../../types/models';

async function wipeAllTables() {
  await db.transaction(
    'rw',
    [db.sermons, db.series, db.churches, db.preachingLogs, db.resources, db.settings, db.customBibles],
    async () => {
      await Promise.all([
        db.sermons.clear(),
        db.series.clear(),
        db.churches.clear(),
        db.preachingLogs.clear(),
        db.resources.clear(),
        db.settings.clear(),
        db.customBibles.clear(),
      ]);
    }
  );
}

describe('I-01, I-03, I-04: Dexie Local-First Integration, Backup Round-Trip, and Export Structure', () => {
  beforeEach(async () => {
    await wipeAllTables();
  });

  it('I-01: ensureInitialData seeds defaults with dark theme and is idempotent', async () => {
    await ensureInitialData();
    const firstCounts = {
      sermons: await db.sermons.count(),
      churches: await db.churches.count(),
      resources: await db.resources.count(),
    };
    const settings = await db.settings.get('default');

    expect(settings?.uiTheme).toBe('dark');
    expect(firstCounts.sermons).toBe(1);
    expect(firstCounts.churches).toBe(1);
    expect(firstCounts.resources).toBe(2);

    // Calling again must not duplicate seeded rows
    await ensureInitialData();
    expect(await db.sermons.count()).toBe(1);
    expect(await db.churches.count()).toBe(1);
    expect(await db.resources.count()).toBe(2);
  });

  it('I-03: full .zip backup and .kerygma portable bundle preserve all entities across wipe & restore', async () => {
    await ensureInitialData();
    const ts = nowIso();
    const seriesId = createId();
    await db.series.add({
      id: seriesId,
      title: 'Personagens da Cruz',
      color: '#d97706',
      createdAt: ts,
      updatedAt: ts,
    });

    const sermon = (await db.sermons.toArray())[0];
    const church = (await db.churches.toArray())[0];
    await db.sermons.update(sermon.id, { seriesId });
    await db.preachingLogs.add({
      id: createId(),
      sermonId: sermon.id,
      sermonTitleSnapshot: sermon.title,
      versionLabel: sermon.activeVersionLabel,
      churchId: church.id,
      preachedAt: '2026-12-19',
      occasion: 'Culto Divino (Sábado manhã)',
      durationMinutes: 34,
      postNotes: 'Igreja muito receptiva ao apelo.',
      createdAt: ts,
    });

    // Test portable .kerygma bundle round-trip
    const bundle: KerygmaBundle = {
      format: 'kerygma-sermon-v1',
      exportedAt: ts,
      sermon: (await db.sermons.get(sermon.id))!,
      seriesTitle: 'Personagens da Cruz',
    };
    const parsedBundle = parseKerygmaBundleText(JSON.stringify(bundle));
    expect(parsedBundle.sermon.title).toBe(sermon.title);
    expect(parsedBundle.sermon.slides.length).toBe(sermon.slides.length);

    // Build full backup ZIP identically to exporters.ts
    const backupPayload: KerygmaFullBackup = {
      format: 'kerygma-backup-v1',
      exportedAt: ts,
      sermons: await db.sermons.toArray(),
      series: await db.series.toArray(),
      churches: await db.churches.toArray(),
      preachingLogs: await db.preachingLogs.toArray(),
      resources: await db.resources.toArray(),
      settings: await db.settings.get('default'),
    };
    const zip = new JSZip();
    zip.file('kerygma-backup.json', JSON.stringify(backupPayload));
    const zipBuffer = await zip.generateAsync({ type: 'arraybuffer' });

    // Wipe IndexedDB completely and restore from ZIP
    await wipeAllTables();
    expect(await db.sermons.count()).toBe(0);
    expect(await db.preachingLogs.count()).toBe(0);

    const restored = await parseFullBackupZip(zipBuffer);
    await db.transaction(
      'rw',
      [db.sermons, db.series, db.churches, db.preachingLogs, db.resources, db.settings],
      async () => {
        await db.sermons.bulkPut(restored.sermons);
        await db.series.bulkPut(restored.series);
        await db.churches.bulkPut(restored.churches);
        await db.preachingLogs.bulkPut(restored.preachingLogs);
        await db.resources.bulkPut(restored.resources);
        if (restored.settings) await db.settings.put(restored.settings);
      }
    );

    expect(await db.sermons.count()).toBe(1);
    expect(await db.series.count()).toBe(1);
    expect(await db.churches.count()).toBe(1);
    expect(await db.preachingLogs.count()).toBe(1);
    expect(await db.resources.count()).toBe(2);
    const restoredLog = (await db.preachingLogs.toArray())[0];
    expect(restoredLog.postNotes).toBe('Igreja muito receptiva ao apelo.');
  });

  it('I-04: generated PPTX (with speaker notes) and PDF 16:9 have valid binary structure and round-trip via parsePptxBuffer', async () => {
    const pptx = new PptxGenJS();
    pptx.layout = 'LAYOUT_WIDE';
    const s1 = pptx.addSlide();
    s1.addText('Mordomia Cristã', { x: 1, y: 1, w: 10, h: 1 });
    s1.addNotes('Lembrar de orar antes da leitura bíblica.');
    const s2 = pptx.addSlide();
    s2.addText('Malaquias 3:10', { x: 1, y: 1, w: 10, h: 1 });
    s2.addText('Trazei todos os dízimos à casa do tesouro.', { x: 1, y: 2.5, w: 10, h: 2 });
    s2.addNotes('Ênfase na confiança em Deus.');

    const pptxArrBuf = (await pptx.write({ outputType: 'arraybuffer' })) as ArrayBuffer;
    const reimported = await parsePptxBuffer(pptxArrBuf, 'Mordomia_Teste.pptx');
    expect(reimported.slideCount).toBe(2);
    expect(reimported.notesCount).toBe(2);
    expect(reimported.slides[0].title).toContain('Mordomia Cristã');
    expect(reimported.slides[1].speakerNotes).toContain('confiança em Deus');

    // PDF 16:9 structure check
    const pdf = new jsPDF({ orientation: 'landscape', unit: 'px', format: [1920, 1080] });
    pdf.text('Kerygma Slide 1', 100, 100);
    pdf.addPage([1920, 1080], 'landscape');
    pdf.text('Kerygma Slide 2', 100, 100);
    const pdfBytes = new Uint8Array(pdf.output('arraybuffer'));
    const header = new TextDecoder().decode(pdfBytes.slice(0, 5));
    expect(header).toBe('%PDF-');
    expect(pdfBytes.byteLength).toBeGreaterThan(500);
  });
});
