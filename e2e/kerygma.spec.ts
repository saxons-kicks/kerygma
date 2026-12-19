import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import JSZip from 'jszip';
import { KerygmaApp, createSyntheticPptxBuffer, readDownloadBytes } from './helpers/kerygma.pom';

test.describe('Kerygma v1.0 — Portfolio QA E2E Suite', () => {
  test('E2E-01: Default Dark Theme, toggle persistence, zero console errors, and axe-core accessibility audit', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    const app = new KerygmaApp(page);
    await app.gotoHome();

    // Opens directly in dark mode
    await expect(page.locator('html')).toHaveClass(/dark/);

    // Full WCAG accessibility & contrast check in Dark Theme (no critical/serious violations)
    const darkScan = await new AxeBuilder({ page }).analyze();
    const criticalDark = darkScan.violations.filter((v) => v.impact === 'critical' || v.impact === 'serious');
    expect(criticalDark, JSON.stringify(criticalDark, null, 2)).toEqual([]);

    // Toggle to Light Theme via Settings (works uniformly across Desktop and Mobile)
    await app.navigateTo('Backup');
    await page.getByRole('button', { name: 'Tema Claro', exact: true }).click();
    await expect(page.locator('html')).not.toHaveClass(/dark/);

    // Reload and confirm Light Theme persisted
    await page.reload();
    await expect(page.locator('html')).not.toHaveClass(/dark/);

    // Switch back to Dark Theme
    await app.navigateTo('Backup');
    await page.getByRole('button', { name: 'Tema Escuro', exact: true }).click();
    await expect(page.locator('html')).toHaveClass(/dark/);

    expect(errors).toEqual([]);
  });

  test('E2E-02: Create sermon from template, offline Bible lookup (Ml 3:10), resource insert, and slide sync', async ({
    page,
  }) => {
    const app = new KerygmaApp(page);
    await app.gotoHome();

    await page.getByRole('button', { name: /Novo Sermão/i }).click();
    await page.getByPlaceholder(/Mordomia Cristã/i).fill('Fidelidade no Santuário');
    await page.getByPlaceholder(/Malaquias 3:10/i).fill('Ml 3:10');
    await page.getByRole('button', { name: /Temático/i }).click();
    await page.getByRole('button', { name: /Criar e Abrir Editor/i }).click();

    await expect(page.getByRole('button', { name: /Esboço em Blocos/i })).toBeVisible();

    // Fill verse reference and fetch offline BLIVRE text
    const refInput = page.getByPlaceholder(/Referência \(ex\.: Ml 3:10/i).first();
    await refInput.fill('Ml 3:10');
    await page.getByRole('button', { name: /Buscar Bíblia/i }).first().click();

    await expect(page.locator('textarea').filter({ hasText: /dízimos/i }).first()).toBeVisible();

    // Insert reusable resource into outline
    await page.getByRole('button', { name: /Inserir do Banco de Citações/i }).click();
    await page.getByRole('button', { name: /O Administrador da Fazenda/i }).click();
    await expect(page.getByText(/inserido no esboço/i)).toBeVisible();

    // Verify slides studio synced cover + slides
    await page.getByRole('button', { name: /Estúdio de Slides/i }).click();
    await expect(page.getByText(/Slide 1 de/i)).toBeVisible();
  });

  test('E2E-03: Slide Studio theme switch, Freeform mode editing, and non-blank Canvas rendering', async ({
    page,
  }) => {
    const app = new KerygmaApp(page);
    await app.gotoHome();
    await app.openFirstSermon();

    await page.getByRole('button', { name: /Estúdio de Slides/i }).click();
    await page.getByRole('button', { name: 'Azul Profundo' }).click();

    // Wait for 16:9 canvas to paint and assert non-empty image data
    const canvasDataLen = await page.evaluate(async () => {
      await new Promise((r) => setTimeout(r, 250));
      const c = document.querySelector('canvas');
      return c ? c.toDataURL('image/png').length : 0;
    });
    expect(canvasDataLen).toBeGreaterThan(2000);

    // Switch active slide to Freeform Mode, add text element, then revert
    await page.getByRole('button', { name: /Ativar Modo Livre/i }).click();
    await expect(page.getByRole('button', { name: /\+ Texto/i })).toBeVisible();
    await page.getByRole('button', { name: /\+ Texto/i }).click();
    await expect(page.getByText(/Modo Livre — Elemento/i)).toBeVisible();

    await page.getByRole('button', { name: /Automático/i }).click();
    await expect(page.getByRole('button', { name: /Ativar Modo Livre/i })).toBeVisible();
  });

  test('E2E-04: Internal versions snapshot save and restore with auto-backup', async ({ page }) => {
    const app = new KerygmaApp(page);
    await app.gotoHome();
    await app.openFirstSermon();

    await page.getByRole('button', { name: /Versões/i }).click();
    await page.getByPlaceholder(/Culto Jovem 20min/i).fill('Culto Jovem 20min');
    await page.getByRole('button', { name: /Salvar Snapshot Agora/i }).click();
    await expect(page.getByText('Culto Jovem 20min').first()).toBeVisible();

    // Restore first saved version (accept browser confirm dialog)
    page.once('dialog', (dialog) => dialog.accept());
    await page.getByRole('button', { name: 'Restaurar' }).first().click();
    await expect(page.getByText(/Auto-backup antes de/i)).toBeVisible();
  });

  test('E2E-05: Fail-safe exports (Locked PPTX, PDF 16:9, Editable PPTX, Offline HTML, .kerygma)', async ({
    page,
    context,
  }, testInfo) => {
    // Run full 5-artifact export validation on Desktop (download verification is platform-independent)
    test.skip(testInfo.project.name !== 'desktop-chromium', 'Export byte verification runs on desktop project');

    const app = new KerygmaApp(page);
    await app.gotoHome();
    await app.openFirstSermon();
    await page.getByRole('button', { name: /Exportar & Histórico/i }).click();

    // 1. Locked PPTX (1080p PNGs + speaker notes)
    const [lockedDl] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: /PPTX Travado \(1080p\)/i }).click(),
    ]);
    const lockedBytes = await readDownloadBytes(lockedDl);
    const lockedZip = await JSZip.loadAsync(lockedBytes);
    const lockedPngs = Object.keys(lockedZip.files).filter((f) => f.startsWith('ppt/media/') && f.endsWith('.png'));
    expect(lockedPngs.length).toBeGreaterThanOrEqual(4);

    // 2. PDF 16:9
    const [pdfDl] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: /PDF 16:9 Travado/i }).click(),
    ]);
    const pdfBytes = await readDownloadBytes(pdfDl);
    expect(new TextDecoder().decode(pdfBytes.slice(0, 5))).toBe('%PDF-');

    // 3. Editable PPTX
    const [editDl] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: /PPTX Editável/i }).click(),
    ]);
    const editBytes = await readDownloadBytes(editDl);
    const editZip = await JSZip.loadAsync(editBytes);
    expect(Object.keys(editZip.files).some((f) => f.includes('ppt/slides/slide1.xml'))).toBe(true);

    // 4. Standalone Offline HTML — open downloaded HTML completely offline and test ArrowRight + Blackout (B)
    const [htmlDl] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: /HTML Único Offline/i }).click(),
    ]);
    const htmlContent = new TextDecoder().decode(await readDownloadBytes(htmlDl));
    expect(htmlContent).toContain('data:image/jpeg;base64,');

    const offlinePage = await context.newPage();
    await context.setOffline(true);
    await offlinePage.setContent(htmlContent);
    await expect(offlinePage.locator('#counter')).toContainText('1 /');
    await offlinePage.keyboard.press('ArrowRight');
    await expect(offlinePage.locator('#counter')).toContainText('2 /');
    await offlinePage.keyboard.press('b');
    await expect(offlinePage.locator('#blackout')).toBeVisible();
    await context.setOffline(false);
    await offlinePage.close();

    // 5. Portable .kerygma bundle
    const [bundleDl] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: /Exportar Pacote Portátil/i }).click(),
    ]);
    const bundleText = new TextDecoder().decode(await readDownloadBytes(bundleDl));
    const parsedBundle = JSON.parse(bundleText);
    expect(parsedBundle.format).toBe('kerygma-sermon-v1');
    expect(parsedBundle.sermon.slides.length).toBeGreaterThanOrEqual(4);
  });

  test('E2E-06: Batch import of multi-version .pptx files unifies duplicates into one sermon', async ({ page }) => {
    const app = new KerygmaApp(page);
    await app.gotoHome();

    const v1 = await createSyntheticPptxBuffer('Sermão da Graça', ['Ponto 1'], 'Nota v1');
    const v2 = await createSyntheticPptxBuffer('Sermão da Graça', ['Ponto 1', 'Ponto 2', 'Apelo'], 'Nota v2');

    await page.getByRole('button', { name: /Importar \(\.pptx/i }).click();
    const fileInput = page.locator('input[type="file"][accept*=".pptx"]');
    await fileInput.setInputFiles([
      { name: 'Sermao_da_Graca.pptx', mimeType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', buffer: v1 },
      { name: 'Sermao_da_Graca (versão 2).pptx', mimeType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', buffer: v2 },
    ]);

    await expect(page.getByText(/2 versões unificadas/i)).toBeVisible();
    await page.getByRole('button', { name: /Importar 1 Sermão/i }).click();
    await expect(page.getByText(/Sermao da Graca/i).first()).toBeVisible();
  });

  test('E2E-07: Churches, Preaching Log repetition alert, and Library "Inéditos" filter', async ({ page }) => {
    const app = new KerygmaApp(page);
    await app.gotoHome();

    // Create a second sermon so we can verify unpublished filtering cleanly
    await page.getByRole('button', { name: /Novo Sermão/i }).click();
    await page.getByPlaceholder(/Mordomia Cristã/i).fill('Sermão Inédito de Esperança');
    await page.getByRole('button', { name: /Criar e Abrir Editor/i }).click();
    await app.navigateTo('Igrejas');

    // Create church
    await page.getByRole('button', { name: /Nova Igreja/i }).click();
    await page.getByPlaceholder(/IASD Jardim Europa/i).fill('IASD Jardim Esperança');
    await page.getByRole('button', { name: /Salvar Igreja/i }).click();
    await expect(page.getByRole('heading', { level: 2, name: 'IASD Jardim Esperança' })).toBeVisible();

    // Register first preaching of Mordomia Cristã explicitly in this church
    await page.getByRole('button', { name: /\+ Registrar pregação aqui/i }).click();
    await page
      .locator('form select')
      .first()
      .selectOption({ label: 'Mordomia Cristã: Administradores da Graça' });
    await page.getByRole('button', { name: /Salvar Registro/i }).click();
    await expect(page.getByText(/Já pregados nesta igreja \(1\)/i)).toBeVisible();

    // Attempt registering same sermon in same church -> repetition alert MUST appear
    await page.getByRole('button', { name: /\+ Registrar pregação aqui/i }).click();
    await page
      .locator('form select')
      .first()
      .selectOption({ label: 'Mordomia Cristã: Administradores da Graça' });
    await expect(page.getByText(/Atenção — já pregado nesta igreja!/i)).toBeVisible();
    await page.getByRole('button', { name: 'Cancelar' }).click();

    // Library "Inéditos em: IASD Jardim Esperança" hides preached sermon and keeps fresh sermon
    await app.navigateTo('Sermões');
    const churchFilter = page.locator('select').first();
    await churchFilter.selectOption({ label: 'Inéditos em: IASD Jardim Esperança' });
    await expect(page.getByText('Sermão Inédito de Esperança')).toBeVisible();
    await expect(page.getByText('Mordomia Cristã: Administradores da Graça')).toHaveCount(0);
  });

  test('E2E-08: Pulpit Mode (timer, font scale, independent dark/light, slide cue) and Fullscreen Presenter', async ({
    page,
  }) => {
    const app = new KerygmaApp(page);
    await app.gotoHome();

    // Open Pulpit Mode directly from Library card
    await page.getByRole('button', { name: 'Púlpito', exact: true }).first().click();
    await expect(page.getByText(/Concluir & Registrar/i)).toBeVisible();

    // Toggle font scale LG -> XL
    await page.getByRole('button', { name: 'LG', exact: true }).click();
    await expect(page.getByRole('button', { name: 'XL', exact: true })).toBeVisible();

    // Toggle Pulpit Mode's own Light theme independently of global Dark Theme
    await page.getByTitle('Alternar tema escuro/claro').click();
    await expect(page.locator('div.fixed.inset-0').first()).toHaveClass(/bg-\[#fbfaf7\]/);

    // Click slide cue marker
    const slideCue = page.getByRole('button', { name: /SLIDE 2/i }).first();
    if (await slideCue.isVisible()) {
      await slideCue.click();
    }

    // Finish & Log opens Preaching Log modal
    await page.getByRole('button', { name: /Concluir & Registrar/i }).click();
    await expect(page.getByRole('heading', { name: 'Registrar Pregação' })).toBeVisible();
    await page.getByRole('button', { name: 'Cancelar' }).click();

    // Test Fullscreen Presenter keyboard navigation
    await app.openFirstSermon();
    await page.getByRole('button', { name: /Tela Cheia/i }).click();
    await expect(page.getByText(/^1 \/ \d+$/)).toBeVisible();
    await page.keyboard.press('ArrowRight');
    await expect(page.getByText(/^2 \/ \d+$/)).toBeVisible();
    await page.keyboard.press('b');
    await expect(page.getByText(/Tela preta/i)).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('button', { name: /Esboço em Blocos/i })).toBeVisible();
  });

  test('E2E-09: Real PWA Offline capability (Service Worker reload + offline Bible lookup)', async ({
    page,
    context,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    const app = new KerygmaApp(page);
    await app.gotoHome();
    await app.waitForServiceWorkerReady();

    // Load Bible once so precache/cache is warm, then cut network completely
    await app.navigateTo('Bíblia');
    await expect(page.getByText(/Tradução ativa:/i)).toBeVisible();

    await context.setOffline(true);

    // Reload entire PWA with ZERO network
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { name: 'Biblioteca de Sermões' })).toBeVisible();

    // Use offline Bible search without network
    await app.navigateTo('Bíblia');
    await page.getByPlaceholder(/Digite referência/i).fill('Rm 8:28');
    await expect(page.getByText(/Romanos 8:28/i).first()).toBeVisible();

    await context.setOffline(false);
    expect(errors).toEqual([]);
  });

  test('E2E-10: Full .zip Backup export, IndexedDB wipe, and restore round-trip', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop-chromium', 'Backup download/upload check runs on desktop project');

    const app = new KerygmaApp(page);
    await app.gotoHome();

    // Create a distinct church so we can prove restore brought back non-default data
    await app.navigateTo('Igrejas');
    await page.getByRole('button', { name: /Nova Igreja/i }).click();
    await page.getByPlaceholder(/IASD Jardim Europa/i).fill('IASD Backup Verificado');
    await page.getByRole('button', { name: /Salvar Igreja/i }).click();

    // Export full backup ZIP
    await app.navigateTo('Backup');
    const [zipDl] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: /Exportar Backup Completo/i }).click(),
    ]);
    const zipBytes = await readDownloadBytes(zipDl);
    expect(zipBytes.byteLength).toBeGreaterThan(300);

    // Wipe IndexedDB and reload -> custom church should be gone
    await app.wipeIndexedDb();
    await page.reload();
    await app.navigateTo('Igrejas');
    await expect(page.getByText('IASD Backup Verificado')).toHaveCount(0);

    // Restore from exported ZIP -> custom church returns!
    await app.navigateTo('Backup');
    page.once('dialog', (d) => d.accept());
    const restoreInput = page.locator('input[type="file"][accept=".zip"]');
    await restoreInput.setInputFiles({
      name: 'kerygma_backup_test.zip',
      mimeType: 'application/zip',
      buffer: Buffer.from(zipBytes),
    });

    await expect(page.getByText(/Backup restaurado/i)).toBeVisible();
    await app.navigateTo('Igrejas');
    await expect(page.getByText('IASD Backup Verificado').first()).toBeVisible();
  });
});
