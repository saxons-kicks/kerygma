import JSZip from 'jszip';
import type {
  KerygmaBundle,
  KerygmaFullBackup,
  Sermon,
  SermonBlock,
  SermonVersion,
  Slide,
} from '../types/models';
import { createId, nowIso } from '../db/database';
import { normalizeText } from './bibleEngine';

export interface ParsedImportedSermon {
  title: string;
  baseGroupKey: string;
  versionLabel: string;
  sourceFileName: string;
  sourceFolder?: string;
  blocks: SermonBlock[];
  slides: Slide[];
  slideCount: number;
  notesCount: number;
  imagesCount: number;
}

export interface BatchImportGroup {
  groupKey: string;
  title: string;
  seriesName?: string;
  items: ParsedImportedSermon[];
  recommendedPrimaryIndex: number;
}

/**
 * Normalizes messy filenames like:
 * - "Mordomia Cristã (versão 4).pptx" -> baseTitle "Mordomia Cristã", versionLabel "versão 4"
 * - "Ainda_Que_Nao_Pregacao_Daniel_3 (2).pptx" -> baseTitle "Ainda Que Nao Pregacao Daniel 3", versionLabel "Cópia 2"
 * - "TEMA_01 - 14_FEV.pptx.pptx" -> baseTitle "TEMA 01 - 14 FEV", versionLabel "Original"
 * - "A importância da Família na Vida Cristã-1.pptx" -> baseTitle "A importância da Família na Vida Cristã", versionLabel "Revisão 1"
 */
export function parseTitleAndVersionFromFilename(fileName: string): {
  baseTitle: string;
  baseGroupKey: string;
  versionLabel: string;
} {
  // Strip repeated extensions like .pptx.pptx or .docx
  let stem = fileName.replace(/(\.(pptx|docx|ppt|pps|kerygma))+$/i, '').trim();
  let versionLabel = 'Original';

  // Match "(versão 2)", "(v2)", "(2)"
  const parenVersion = stem.match(/\s*\((vers[aã]o\s*\d+|v\s*\d+|\d+)\)\s*$/i);
  if (parenVersion) {
    const raw = parenVersion[1].trim();
    versionLabel = /^\d+$/.test(raw) ? `Cópia ${raw}` : raw;
    stem = stem.slice(0, parenVersion.index).trim();
  }

  // Match trailing "-1", "-2" (only single/double digit copy suffix)
  const dashCopy = stem.match(/[-_](\d{1,2})$/);
  if (dashCopy && versionLabel === 'Original') {
    versionLabel = `Revisão ${dashCopy[1]}`;
    stem = stem.slice(0, dashCopy.index).trim();
  }

  // Clean underscores and trailing hyphens
  const baseTitle = stem.replace(/_/g, ' ').replace(/\s*-\s*$/, '').replace(/\s+/g, ' ').trim() || 'Sermão Importado';
  const baseGroupKey = normalizeText(baseTitle);

  return { baseTitle, baseGroupKey, versionLabel };
}

function extractXmlParagraphs(xml: string, paragraphTagPattern: string, textTagPattern: string): string[] {
  const paragraphs: string[] = [];
  const pRegex = new RegExp(`<${paragraphTagPattern}[^>]*>([\\s\\S]*?)</${paragraphTagPattern}>`, 'g');
  const tRegex = new RegExp(`<${textTagPattern}[^>]*>([\\s\\S]*?)</${textTagPattern}>`, 'g');

  let pMatch: RegExpExecArray | null;
  while ((pMatch = pRegex.exec(xml)) !== null) {
    const pContent = pMatch[1];
    const parts: string[] = [];
    let tMatch: RegExpExecArray | null;
    tRegex.lastIndex = 0;
    while ((tMatch = tRegex.exec(pContent)) !== null) {
      parts.push(decodeXmlEntities(tMatch[1]));
    }
    const line = parts.join('').replace(/\s+/g, ' ').trim();
    if (line) paragraphs.push(line);
  }
  return paragraphs;
}

function decodeXmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, dec) => String.fromCharCode(Number(dec)));
}

function parseRelsXml(xml: string): { id: string; type: string; target: string }[] {
  const rels: { id: string; type: string; target: string }[] = [];
  const regex = /<Relationship\b([^>]+)\/?>/g;
  let m: RegExpExecArray | null;
  while ((m = regex.exec(xml)) !== null) {
    const attrs = m[1];
    const id = attrs.match(/Id="([^"]+)"/)?.[1] ?? '';
    const type = attrs.match(/Type="([^"]+)"/)?.[1] ?? '';
    const target = attrs.match(/Target="([^"]+)"/)?.[1] ?? '';
    if (id && target) rels.push({ id, type, target });
  }
  return rels;
}

function resolvePptxPath(baseDir: string, target: string): string {
  if (target.startsWith('/')) return target.slice(1);
  const parts = [...baseDir.split('/').filter(Boolean), ...target.split('/')];
  const resolved: string[] = [];
  for (const part of parts) {
    if (part === '..') resolved.pop();
    else if (part !== '.' && part !== '') resolved.push(part);
  }
  return resolved.join('/');
}

function guessMimeFromPath(path: string): string | null {
  const lower = path.toLowerCase();
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
  if (lower.endsWith('.webp')) return 'image/webp';
  if (lower.endsWith('.gif')) return 'image/gif';
  return null;
}

async function bytesToBase64DataUrl(bytes: Uint8Array, mime: string): Promise<string> {
  const buffer = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(buffer).set(bytes);
  const blob = new Blob([buffer], { type: mime });
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () =>
      reject(reader.error ?? new Error('Falha ao converter imagem para base64'));
    reader.onload = () => resolve(String(reader.result));
    reader.readAsDataURL(blob);
  });
}

/**
 * Parses a real .pptx buffer (ArrayBuffer or Uint8Array) including:
 * - slide texts (title + body)
 * - speaker notes (ppt/notesSlides/notesSlide*.xml)
 * - primary slide images (ppt/media/*) — supporting image-only slide decks with speaker notes!
 */
export async function parsePptxBuffer(
  data: ArrayBuffer | Uint8Array,
  fileName: string,
  sourceFolder?: string
): Promise<ParsedImportedSermon> {
  const zip = await JSZip.loadAsync(data);
  const { baseTitle, baseGroupKey, versionLabel } = parseTitleAndVersionFromFilename(fileName);

  const slideFiles = Object.keys(zip.files)
    .filter((name) => /^ppt\/slides\/slide\d+\.xml$/i.test(name))
    .sort((a, b) => {
      const na = Number(a.match(/slide(\d+)\.xml/i)?.[1] ?? 0);
      const nb = Number(b.match(/slide(\d+)\.xml/i)?.[1] ?? 0);
      return na - nb;
    });

  const blocks: SermonBlock[] = [];
  const slides: Slide[] = [];
  let notesCount = 0;
  let imagesCount = 0;

  for (let i = 0; i < slideFiles.length; i++) {
    const slidePath = slideFiles[i];
    const slideXml = await zip.files[slidePath].async('string');
    const paragraphs = extractXmlParagraphs(slideXml, 'a:p', 'a:t');

    // Inspect slide relationships for notesSlide and embedded images
    const relsPath = slidePath.replace('ppt/slides/', 'ppt/slides/_rels/') + '.rels';
    let speakerNotes = '';
    let primaryImageDataUrl: string | undefined;

    if (zip.files[relsPath]) {
      const relsXml = await zip.files[relsPath].async('string');
      const rels = parseRelsXml(relsXml);

      // Extract notesSlide text
      const notesRel = rels.find((r) => r.type.toLowerCase().includes('notesslide'));
      if (notesRel) {
        const notesPath = resolvePptxPath('ppt/slides', notesRel.target);
        if (zip.files[notesPath]) {
          const notesXml = await zip.files[notesPath].async('string');
          const noteLines = extractXmlParagraphs(notesXml, 'a:p', 'a:t').filter(
            // Ignore bare slide number placeholders in notes
            (line) => !/^\d+$/.test(line)
          );
          if (noteLines.length > 0) {
            speakerNotes = noteLines.join('\n');
            notesCount++;
          }
        }
      }

      // Pick largest raster image linked directly from the slide (skip tiny icons when possible, cap at 15MB)
      const imageRels = rels.filter((r) => r.type.toLowerCase().includes('/image'));
      let bestBytes: Uint8Array | null = null;
      let bestMime: string | null = null;

      for (const imgRel of imageRels) {
        const imgPath = resolvePptxPath('ppt/slides', imgRel.target);
        const mime = guessMimeFromPath(imgPath);
        if (!mime || !zip.files[imgPath]) continue;
        const bytes = await zip.files[imgPath].async('uint8array');
        if (bytes.byteLength > 15 * 1024 * 1024) continue;
        if (!bestBytes || bytes.byteLength > bestBytes.byteLength) {
          bestBytes = bytes;
          bestMime = mime;
        }
      }

      if (bestBytes && bestMime) {
        primaryImageDataUrl = await bytesToBase64DataUrl(bestBytes, bestMime);
        imagesCount++;
      }
    }

    const slideTitle = paragraphs[0] || (i === 0 ? baseTitle : `Slide ${i + 1}`);
    const slideBody = paragraphs.slice(1).join('\n');
    const isImageOnlySlide = paragraphs.length === 0 && Boolean(primaryImageDataUrl);

    if (i === 0 && !isImageOnlySlide) {
      slides.push({
        id: createId(),
        layout: 'cover',
        title: slideTitle,
        subtitle: slideBody,
        body: '',
        footer: '',
        speakerNotes,
        backgroundImage: primaryImageDataUrl,
      });
      if (speakerNotes) {
        blocks.push({
          id: createId(),
          type: 'opening',
          title: slideTitle,
          content: speakerNotes,
          generateSlide: false,
          order: blocks.length,
        });
      }
      continue;
    }

    const blockId = createId();
    const combinedBlockContent = speakerNotes || slideBody || (isImageOnlySlide ? '[Slide visual importado]' : '');

    blocks.push({
      id: blockId,
      type: i === 0 ? 'opening' : i === slideFiles.length - 1 ? 'appeal' : 'point',
      title: slideTitle,
      content: combinedBlockContent,
      generateSlide: true,
      order: blocks.length,
    });

    slides.push({
      id: createId(),
      blockId,
      layout: isImageOnlySlide ? 'image_full' : slideBody.includes('\n') ? 'bullets' : 'title_body',
      title: isImageOnlySlide ? `Slide ${i + 1}` : slideTitle,
      body: slideBody,
      speakerNotes: speakerNotes || slideBody,
      imageDataUrl: primaryImageDataUrl,
    });
  }

  return {
    title: baseTitle,
    baseGroupKey,
    versionLabel,
    sourceFileName: fileName,
    sourceFolder,
    blocks,
    slides,
    slideCount: slides.length,
    notesCount,
    imagesCount,
  };
}

/**
 * Parses a .docx Word script (e.g., Roteiros/*.docx) into structured SermonBlocks + auto-slides.
 */
export async function parseDocxBuffer(
  data: ArrayBuffer | Uint8Array,
  fileName: string,
  sourceFolder?: string
): Promise<ParsedImportedSermon> {
  const zip = await JSZip.loadAsync(data);
  const { baseTitle, baseGroupKey, versionLabel } = parseTitleAndVersionFromFilename(fileName);

  const docFile = zip.files['word/document.xml'];
  if (!docFile) {
    throw new Error(`Arquivo .docx inválido: ${fileName}`);
  }
  const xml = await docFile.async('string');
  const paragraphs = extractXmlParagraphs(xml, 'w:p', 'w:t');

  const blocks: SermonBlock[] = [];
  const slides: Slide[] = [
    {
      id: createId(),
      layout: 'cover',
      title: baseTitle,
      subtitle: 'Importado de roteiro (.docx)',
      body: '',
      footer: '',
    },
  ];

  // Group paragraphs into logical blocks (short heading-like lines start a new block)
  let currentTitle = 'Introdução';
  let currentLines: string[] = [];

  const flushBlock = () => {
    const content = currentLines.join('\n').trim();
    if (!content && blocks.length > 0) return;
    const blockId = createId();
    const idx = blocks.length;
    blocks.push({
      id: blockId,
      type: idx === 0 ? 'opening' : 'point',
      title: currentTitle,
      content,
      generateSlide: Boolean(content),
      order: idx,
    });
    if (content) {
      slides.push({
        id: createId(),
        blockId,
        layout: 'title_body',
        title: currentTitle,
        body: content.length > 420 ? `${content.slice(0, 417)}...` : content,
        speakerNotes: content,
      });
    }
    currentLines = [];
  };

  for (const p of paragraphs) {
    const looksLikeHeading =
      p.length <= 75 &&
      !p.endsWith('.') &&
      (p === p.toUpperCase() || /^\d+[.)\-]\s+/.test(p) || /^(introdu|ponto|conclus|apelo|tema|texto)/i.test(p));

    if (looksLikeHeading && currentLines.length > 0) {
      flushBlock();
      currentTitle = p;
    } else if (looksLikeHeading && blocks.length === 0 && currentLines.length === 0) {
      currentTitle = p;
    } else {
      currentLines.push(p);
      if (currentLines.join('\n').length > 650) {
        flushBlock();
        currentTitle = `Desenvolvimento ${blocks.length + 1}`;
      }
    }
  }
  flushBlock();

  return {
    title: baseTitle,
    baseGroupKey,
    versionLabel,
    sourceFileName: fileName,
    sourceFolder,
    blocks,
    slides,
    slideCount: slides.length,
    notesCount: blocks.length,
    imagesCount: 0,
  };
}

/**
 * Groups multiple imported files into unified sermons with internal versions (solving "versão 2..5" duplication).
 */
export function groupImportedSermons(items: ParsedImportedSermon[]): BatchImportGroup[] {
  const map = new Map<string, ParsedImportedSermon[]>();
  for (const item of items) {
    const list = map.get(item.baseGroupKey) ?? [];
    list.push(item);
    map.set(item.baseGroupKey, list);
  }

  const groups: BatchImportGroup[] = [];
  for (const [groupKey, groupItems] of map.entries()) {
    // Pick the item with the most slides/content (or highest version label) as primary
    let bestIdx = 0;
    for (let i = 1; i < groupItems.length; i++) {
      const a = groupItems[bestIdx];
      const b = groupItems[i];
      if (b.slideCount > a.slideCount || (b.slideCount === a.slideCount && b.versionLabel.localeCompare(a.versionLabel) > 0)) {
        bestIdx = i;
      }
    }

    const folderCandidate = groupItems[bestIdx].sourceFolder;
    const ignoredFolders = new Set(['pregacoes', 'pregações', 'roteiros', 'modelos', 'outros - verificar', 'versoes comprimidas', 'versões comprimidas']);
    const seriesName =
      folderCandidate && !ignoredFolders.has(normalizeText(folderCandidate)) ? folderCandidate : undefined;

    groups.push({
      groupKey,
      title: groupItems[bestIdx].title,
      seriesName,
      items: groupItems,
      recommendedPrimaryIndex: bestIdx,
    });
  }

  return groups.sort((a, b) => a.title.localeCompare(b.title, 'pt-BR'));
}

export function buildSermonFromGroup(
  group: BatchImportGroup,
  opts: { authorName: string; themeId: string; seriesId?: string }
): Sermon {
  const ts = nowIso();
  const primary = group.items[group.recommendedPrimaryIndex] ?? group.items[0];
  const versions: SermonVersion[] = group.items.map((item) => ({
    id: createId(),
    label: `${item.versionLabel} (${item.sourceFileName})`,
    notes: `Importado de ${item.sourceFileName} — ${item.slideCount} slides, ${item.notesCount} notas`,
    createdAt: ts,
    themeId: opts.themeId,
    blocksSnapshot: item.blocks,
    slidesSnapshot: item.slides,
  }));

  return {
    id: createId(),
    title: group.title,
    subtitle: group.seriesName ? `Série: ${group.seriesName}` : undefined,
    status: 'ready',
    tags: group.seriesName ? [group.seriesName] : ['Importado'],
    seriesId: opts.seriesId,
    themeId: opts.themeId,
    authorName: opts.authorName,
    targetDurationMin: Math.max(15, Math.min(50, Math.round(primary.slideCount * 2.5))),
    blocks: primary.blocks,
    slides: primary.slides,
    versions,
    activeVersionLabel: versions[group.recommendedPrimaryIndex]?.label ?? versions[0]?.label,
    createdAt: ts,
    updatedAt: ts,
  };
}

export function parseKerygmaBundleText(raw: string): KerygmaBundle {
  const parsed = JSON.parse(raw) as KerygmaBundle;
  if (!parsed || parsed.format !== 'kerygma-sermon-v1' || !parsed.sermon?.title) {
    throw new Error('Arquivo .kerygma inválido ou incompatível.');
  }
  return parsed;
}

export async function parseFullBackupZip(data: ArrayBuffer): Promise<KerygmaFullBackup> {
  const zip = await JSZip.loadAsync(data);
  const file = zip.files['kerygma-backup.json'];
  if (!file) throw new Error('Arquivo ZIP não contém kerygma-backup.json.');
  const raw = await file.async('string');
  const parsed = JSON.parse(raw) as KerygmaFullBackup;
  if (!parsed || parsed.format !== 'kerygma-backup-v1' || !Array.isArray(parsed.sermons)) {
    throw new Error('Backup Kerygma inválido.');
  }
  return parsed;
}
