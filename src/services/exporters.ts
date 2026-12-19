import PptxGenJS from 'pptxgenjs';
import { jsPDF } from 'jspdf';
import JSZip from 'jszip';
import type { KerygmaBundle, KerygmaFullBackup, Sermon } from '../types/models';
import { getThemeById } from '../data/themes';
import { renderSlideToDataUrl } from './slideRenderer';
import { db, nowIso } from '../db/database';

function sanitizeFileName(name: string): string {
  return (
    name
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9 _-]+/g, '')
      .trim()
      .replace(/\s+/g, '_')
      .slice(0, 72) || 'sermao_kerygma'
  );
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function stripHash(hex: string): string {
  return hex.replace(/^#/, '');
}

function safePptxFont(cssFont: string): string {
  return cssFont.toLowerCase().includes('georgia') ? 'Georgia' : 'Arial';
}

/**
 * 1) PPTX Editável (fontes padrão seguras Arial/Georgia + notas do orador)
 */
export async function exportEditablePptx(sermon: Sermon): Promise<void> {
  const theme = getThemeById(sermon.themeId);
  const pptx = new PptxGenJS();
  pptx.layout = 'LAYOUT_WIDE'; // 13.333 x 7.5 in (16:9)
  pptx.author = sermon.authorName || 'Kerygma';
  pptx.title = sermon.title;

  const headingFont = safePptxFont(theme.fontHeading);
  const bodyFont = safePptxFont(theme.fontBody);

  for (let i = 0; i < sermon.slides.length; i++) {
    const s = sermon.slides[i];
    const slide = pptx.addSlide();
    slide.background = { color: stripHash(s.backgroundColor || theme.bgColor) };

    if (s.speakerNotes?.trim()) {
      slide.addNotes(s.speakerNotes);
    }

    if (s.backgroundImage) {
      slide.addImage({ data: s.backgroundImage, x: 0, y: 0, w: '100%', h: '100%' });
    }

    if (s.layout === 'image_full' && s.imageDataUrl) {
      slide.addImage({ data: s.imageDataUrl, x: 0.3, y: 0.2, w: 12.73, h: 7.1, sizing: { type: 'contain', w: 12.73, h: 7.1 } });
      continue;
    }

    if (s.layout === 'freeform' && s.elements) {
      for (const el of s.elements) {
        const x = (el.x / 100) * 13.333;
        const y = (el.y / 100) * 7.5;
        const w = (el.w / 100) * 13.333;
        const h = (el.h / 100) * 7.5;
        if (el.kind === 'image' && el.imageDataUrl) {
          slide.addImage({ data: el.imageDataUrl, x, y, w, h, sizing: { type: 'contain', w, h } });
        } else if (el.kind === 'text' && el.text) {
          slide.addText(el.text, {
            x,
            y,
            w,
            h,
            fontFace: el.fontWeight === 'bold' ? headingFont : bodyFont,
            fontSize: Math.max(12, Math.round((el.fontSize ?? 40) * 0.52)),
            bold: el.fontWeight === 'bold',
            italic: el.fontStyle === 'italic',
            align: el.align ?? 'left',
            color: stripHash(el.color || theme.bodyColor),
            valign: 'top',
          });
        }
      }
      continue;
    }

    // Accent strip at top
    slide.addShape(pptx.ShapeType.rect, {
      x: 0,
      y: 0,
      w: 13.333,
      h: 0.08,
      fill: { color: stripHash(theme.accentColor) },
      line: { type: 'none' },
    });

    if (s.layout === 'cover') {
      slide.addText(s.title, {
        x: 1.0,
        y: 2.0,
        w: 11.333,
        h: 2.0,
        fontFace: headingFont,
        fontSize: 44,
        bold: true,
        color: stripHash(theme.titleColor),
        align: 'center',
        valign: 'middle',
      });
      if (s.subtitle) {
        slide.addText(s.subtitle, {
          x: 1.5,
          y: 4.2,
          w: 10.333,
          h: 0.9,
          fontFace: bodyFont,
          fontSize: 24,
          color: stripHash(theme.accentColor),
          align: 'center',
        });
      }
      if (s.footer) {
        slide.addText(s.footer, {
          x: 2.0,
          y: 6.2,
          w: 9.333,
          h: 0.5,
          fontFace: bodyFont,
          fontSize: 16,
          color: stripHash(theme.mutedColor),
          align: 'center',
        });
      }
    } else if (s.layout === 'verse') {
      slide.addText(`“${s.body}”`, {
        x: 1.1,
        y: 1.1,
        w: 11.133,
        h: 4.3,
        fontFace: headingFont,
        fontSize: 28,
        color: stripHash(theme.titleColor),
        align: 'center',
        valign: 'middle',
      });
      slide.addText(s.title, {
        x: 1.5,
        y: 5.7,
        w: 10.333,
        h: 0.7,
        fontFace: bodyFont,
        fontSize: 24,
        bold: true,
        color: stripHash(theme.accentColor),
        align: 'center',
      });
      if (s.footer) {
        slide.addText(s.footer, {
          x: 1.5,
          y: 6.45,
          w: 10.333,
          h: 0.45,
          fontFace: bodyFont,
          fontSize: 14,
          color: stripHash(theme.mutedColor),
          align: 'center',
        });
      }
    } else if (s.layout === 'quote') {
      slide.addShape(pptx.ShapeType.rect, {
        x: 1.0,
        y: 1.5,
        w: 0.08,
        h: 4.0,
        fill: { color: stripHash(theme.accentColor) },
        line: { type: 'none' },
      });
      slide.addText(`“${s.body}”`, {
        x: 1.4,
        y: 1.5,
        w: 10.8,
        h: 3.8,
        fontFace: headingFont,
        fontSize: 26,
        italic: true,
        color: stripHash(theme.titleColor),
        valign: 'middle',
      });
      slide.addText(`— ${s.footer || s.title}`, {
        x: 1.4,
        y: 5.5,
        w: 10.8,
        h: 0.6,
        fontFace: bodyFont,
        fontSize: 20,
        bold: true,
        color: stripHash(theme.accentColor),
      });
    } else if (s.layout === 'appeal') {
      slide.addText(s.title, {
        x: 1.1,
        y: 1.3,
        w: 11.133,
        h: 1.3,
        fontFace: headingFont,
        fontSize: 36,
        bold: true,
        color: stripHash(theme.accentColor),
        align: 'center',
      });
      slide.addText(s.body, {
        x: 1.3,
        y: 3.0,
        w: 10.733,
        h: 3.0,
        fontFace: bodyFont,
        fontSize: 24,
        color: stripHash(theme.titleColor),
        align: 'center',
        valign: 'middle',
      });
    } else {
      slide.addText(s.title, {
        x: 0.9,
        y: 0.7,
        w: 11.5,
        h: 1.1,
        fontFace: headingFont,
        fontSize: 34,
        bold: true,
        color: stripHash(theme.titleColor),
      });
      const hasImg = Boolean(s.imageDataUrl);
      const bodyW = hasImg ? 7.2 : 11.5;
      const lines =
        s.layout === 'bullets'
          ? s.body
              .split('\n')
              .map((l) => l.trim())
              .filter(Boolean)
              .map((l) => ({
                text: l.replace(/^[-•*]\s+/, ''),
                options: { bullet: true, breakLine: true },
              }))
          : s.body;
      slide.addText(lines, {
        x: 0.9,
        y: 2.1,
        w: bodyW,
        h: 4.7,
        fontFace: bodyFont,
        fontSize: 22,
        color: stripHash(theme.bodyColor),
        valign: 'top',
      });
      if (hasImg && s.imageDataUrl) {
        slide.addImage({
          data: s.imageDataUrl,
          x: 8.5,
          y: 2.1,
          w: 4.0,
          h: 4.5,
          sizing: { type: 'contain', w: 4.0, h: 4.5 },
        });
      }
    }
  }

  await pptx.writeFile({ fileName: `${sanitizeFileName(sermon.title)}_editavel.pptx` });
}

/**
 * 2) PPTX Travado (1080p PNG por slide + notas do orador — IMPOSSÍVEL quebrar fonte na sonoplastia!)
 */
export async function exportLockedPptx(sermon: Sermon): Promise<void> {
  const theme = getThemeById(sermon.themeId);
  const pptx = new PptxGenJS();
  pptx.layout = 'LAYOUT_WIDE';
  pptx.author = sermon.authorName || 'Kerygma';
  pptx.title = `${sermon.title} (Travado)`;

  for (let i = 0; i < sermon.slides.length; i++) {
    const s = sermon.slides[i];
    const dataUrl = await renderSlideToDataUrl(s, theme, i, sermon.slides.length, 'image/png');
    const slide = pptx.addSlide();
    slide.addImage({ data: dataUrl, x: 0, y: 0, w: '100%', h: '100%' });
    if (s.speakerNotes?.trim()) {
      slide.addNotes(s.speakerNotes);
    }
  }

  await pptx.writeFile({ fileName: `${sanitizeFileName(sermon.title)}_travado.pptx` });
}

/**
 * 3) PDF 16:9 Travado (abre idêntico em qualquer computador da igreja)
 */
export async function exportLockedPdf(sermon: Sermon): Promise<void> {
  const theme = getThemeById(sermon.themeId);
  const pdf = new jsPDF({
    orientation: 'landscape',
    unit: 'px',
    format: [1920, 1080],
    hotfixes: ['px_scaling'],
  });

  for (let i = 0; i < sermon.slides.length; i++) {
    const dataUrl = await renderSlideToDataUrl(sermon.slides[i], theme, i, sermon.slides.length, 'image/jpeg', 0.92);
    if (i > 0) pdf.addPage([1920, 1080], 'landscape');
    pdf.addImage(dataUrl, 'JPEG', 0, 0, 1920, 1080);
  }

  pdf.save(`${sanitizeFileName(sermon.title)}_16x9.pdf`);
}

/**
 * 4) HTML Único 100% Offline (abre em qualquer Chrome/Edge sem PowerPoint e sem internet)
 */
export async function exportStandaloneHtml(sermon: Sermon): Promise<void> {
  const theme = getThemeById(sermon.themeId);
  const slideImages: string[] = [];

  for (let i = 0; i < sermon.slides.length; i++) {
    const dataUrl = await renderSlideToDataUrl(sermon.slides[i], theme, i, sermon.slides.length, 'image/jpeg', 0.92);
    slideImages.push(dataUrl);
  }

  const escapedTitle = sermon.title.replace(/[<>&"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c] ?? c));
  const slidesJson = JSON.stringify(slideImages);

  const html = `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>${escapedTitle} — Kerygma Offline</title>
<style>
  *{box-sizing:border-box;margin:0;padding:0}
  html,body{width:100%;height:100%;background:#000;color:#fff;font-family:system-ui,-apple-system,sans-serif;overflow:hidden;user-select:none}
  #stage{width:100vw;height:100vh;display:flex;align-items:center;justify-content:center;position:relative}
  #slideImg{max-width:100vw;max-height:100vh;object-fit:contain;display:block}
  #blackout{position:fixed;inset:0;background:#000;display:none;z-index:20}
  #hud{position:fixed;bottom:16px;left:50%;transform:translateX(-50%);background:rgba(15,23,42,.82);border:1px solid rgba(255,255,255,.16);backdrop-filter:blur(8px);padding:8px 14px;border-radius:999px;display:flex;align-items:center;gap:12px;font-size:14px;opacity:.9;transition:opacity .25s;z-index:30}
  #hud.hidden{opacity:0;pointer-events:none}
  button{background:rgba(255,255,255,.12);border:none;color:#fff;padding:6px 12px;border-radius:999px;cursor:pointer;font-size:13px}
  button:hover{background:rgba(245,158,11,.85);color:#0f172a}
</style>
</head>
<body>
<div id="stage">
  <img id="slideImg" alt="Slide" />
</div>
<div id="blackout"></div>
<div id="hud">
  <button id="prevBtn">◀ Anterior</button>
  <span id="counter">1 / 1</span>
  <button id="nextBtn">Próximo ▶</button>
  <button id="blackBtn">Tela Preta (B)</button>
  <button id="fsBtn">Tela Cheia (F)</button>
</div>
<script>
  const slides = ${slidesJson};
  let idx = 0, black = false, hideTimer = null;
  const img = document.getElementById('slideImg');
  const counter = document.getElementById('counter');
  const blackout = document.getElementById('blackout');
  const hud = document.getElementById('hud');
  function render(){
    if(!slides.length) return;
    img.src = slides[idx];
    counter.textContent = (idx + 1) + ' / ' + slides.length;
  }
  function next(){ if(idx < slides.length - 1){ idx++; render(); } }
  function prev(){ if(idx > 0){ idx--; render(); } }
  function toggleBlack(){ black = !black; blackout.style.display = black ? 'block' : 'none'; }
  function toggleFs(){
    if(!document.fullscreenElement){ document.documentElement.requestFullscreen?.(); }
    else { document.exitFullscreen?.(); }
  }
  function showHud(){
    hud.classList.remove('hidden');
    clearTimeout(hideTimer);
    hideTimer = setTimeout(() => hud.classList.add('hidden'), 3200);
  }
  document.getElementById('prevBtn').onclick = prev;
  document.getElementById('nextBtn').onclick = next;
  document.getElementById('blackBtn').onclick = toggleBlack;
  document.getElementById('fsBtn').onclick = toggleFs;
  window.addEventListener('mousemove', showHud);
  window.addEventListener('keydown', (e) => {
    showHud();
    if(e.key === 'ArrowRight' || e.key === ' ' || e.key === 'PageDown' || e.key === 'Enter'){ e.preventDefault(); next(); }
    else if(e.key === 'ArrowLeft' || e.key === 'PageUp' || e.key === 'Backspace'){ e.preventDefault(); prev(); }
    else if(e.key === 'Home'){ idx = 0; render(); }
    else if(e.key === 'End'){ idx = slides.length - 1; render(); }
    else if(e.key.toLowerCase() === 'b'){ toggleBlack(); }
    else if(e.key.toLowerCase() === 'f'){ toggleFs(); }
  });
  let touchX = 0;
  window.addEventListener('touchstart', (e) => { touchX = e.changedTouches[0].clientX; });
  window.addEventListener('touchend', (e) => {
    const dx = e.changedTouches[0].clientX - touchX;
    if(dx < -40) next(); else if(dx > 40) prev();
  });
  render(); showHud();
</script>
</body>
</html>`;

  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  triggerDownload(blob, `${sanitizeFileName(sermon.title)}_offline.html`);
}

/**
 * 5) Pacote portátil .kerygma (PC ↔ Celular / compartilhar com irmãos)
 */
export function exportKerygmaBundle(sermon: Sermon, seriesTitle?: string): void {
  const bundle: KerygmaBundle = {
    format: 'kerygma-sermon-v1',
    exportedAt: nowIso(),
    sermon,
    seriesTitle,
  };
  const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json;charset=utf-8' });
  triggerDownload(blob, `${sanitizeFileName(sermon.title)}.kerygma`);
}

/**
 * 6) Backup completo .zip de toda a base Kerygma
 */
export async function exportFullBackupZip(): Promise<void> {
  const [sermons, series, churches, preachingLogs, resources, settings] = await Promise.all([
    db.sermons.toArray(),
    db.series.toArray(),
    db.churches.toArray(),
    db.preachingLogs.toArray(),
    db.resources.toArray(),
    db.settings.get('default'),
  ]);

  const payload: KerygmaFullBackup = {
    format: 'kerygma-backup-v1',
    exportedAt: nowIso(),
    sermons,
    series,
    churches,
    preachingLogs,
    resources,
    settings,
  };

  const zip = new JSZip();
  zip.file('kerygma-backup.json', JSON.stringify(payload, null, 2));
  const blob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
  const datePart = new Date().toISOString().slice(0, 10);
  triggerDownload(blob, `kerygma_backup_${datePart}.zip`);
}
