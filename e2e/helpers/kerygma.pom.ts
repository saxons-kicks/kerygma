import { expect, type Download, type Page } from '@playwright/test';
import fs from 'node:fs';
import PptxGenJS from 'pptxgenjs';

export class KerygmaApp {
  readonly page: Page;

  constructor(page: Page) {
    this.page = page;
  }

  async gotoHome() {
    await this.page.goto('/');
    await expect(this.page.getByRole('heading', { name: 'Biblioteca de Sermões' })).toBeVisible();
  }

  async navigateTo(tab: 'Sermões' | 'Séries' | 'Igrejas' | 'Bíblia' | 'Backup') {
    const visibleButtons = this.page.getByRole('button', { name: tab, exact: true });
    const count = await visibleButtons.count();
    for (let i = 0; i < count; i++) {
      const btn = visibleButtons.nth(i);
      if (await btn.isVisible()) {
        await btn.click();
        return;
      }
    }
    await visibleButtons.first().click();
  }

  async openFirstSermon() {
    await this.page.getByRole('button', { name: 'Abrir', exact: true }).first().click();
    await expect(this.page.getByRole('button', { name: /Esboço em Blocos/i })).toBeVisible();
  }

  async waitForServiceWorkerReady() {
    await this.page.evaluate(async () => {
      if ('serviceWorker' in navigator) {
        await navigator.serviceWorker.ready;
      }
    });
  }

  async wipeIndexedDb() {
    await this.page.evaluate(async () => {
      await new Promise<void>((resolve, reject) => {
        const req = indexedDB.deleteDatabase('kerygma_db');
        req.onsuccess = () => resolve();
        req.onerror = () => reject(req.error);
        req.onblocked = () => resolve();
      });
    });
  }
}

export async function readDownloadBytes(download: Download): Promise<Uint8Array> {
  const filePath = await download.path();
  if (!filePath) {
    throw new Error(`Download failed for ${download.suggestedFilename()}`);
  }
  return new Uint8Array(fs.readFileSync(filePath));
}

export async function createSyntheticPptxBuffer(title: string, slideTexts: string[], note: string): Promise<Buffer> {
  const pptx = new PptxGenJS();
  pptx.layout = 'LAYOUT_WIDE';
  const cover = pptx.addSlide();
  cover.addText(title, { x: 1, y: 2, w: 11, h: 1.5 });
  cover.addNotes(note);

  for (const txt of slideTexts) {
    const s = pptx.addSlide();
    s.addText(txt, { x: 1, y: 1.5, w: 11, h: 2 });
    s.addNotes(`Nota: ${txt}`);
  }
  const ab = (await pptx.write({ outputType: 'arraybuffer' })) as ArrayBuffer;
  return Buffer.from(ab);
}
