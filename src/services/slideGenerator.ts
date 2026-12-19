import type { Sermon, SermonBlock, Slide, SlideElement, SlideLayout, SlideTheme } from '../types/models';
import { createId } from '../db/database';

export function countWords(text: string): number {
  const cleaned = text.trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).length;
}

export function estimateBlockSeconds(block: SermonBlock, wordsPerMinute = 130): number {
  if (block.estimatedSeconds && block.estimatedSeconds > 0) {
    return block.estimatedSeconds;
  }
  const words = countWords(`${block.title} ${block.content}`);
  const baseByType: Record<SermonBlock['type'], number> = {
    opening: 90,
    verse: 60,
    point: 180,
    quote: 45,
    illustration: 150,
    application: 120,
    appeal: 120,
    note: 30,
  };
  if (words === 0) return baseByType[block.type];
  const readingSecs = Math.round((words / Math.max(80, wordsPerMinute)) * 60);
  // Preachers expand beyond bullet points, so blend reading time with speaking room
  const expansionFactor = block.type === 'verse' || block.type === 'quote' ? 1.25 : 1.75;
  return Math.max(25, Math.round(readingSecs * expansionFactor));
}

export function estimateSermonMinutes(blocks: SermonBlock[], wordsPerMinute = 130): number {
  const totalSec = blocks.reduce((acc, b) => acc + estimateBlockSeconds(b, wordsPerMinute), 0);
  return Math.max(1, Math.round(totalSec / 60));
}

export function inferLayoutForBlock(block: SermonBlock): SlideLayout {
  switch (block.type) {
    case 'verse':
      return 'verse';
    case 'quote':
      return 'quote';
    case 'appeal':
      return 'appeal';
    case 'point':
    case 'application': {
      const lines = block.content
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean);
      const hasBullets = lines.filter((l) => /^[-•*]\s+/.test(l) || /^\d+[.)]\s+/.test(l)).length >= 2;
      return hasBullets ? 'bullets' : 'title_body';
    }
    default:
      return 'title_body';
  }
}

export function blockToSlide(block: SermonBlock, existing?: Slide): Slide {
  // Preserve manual freeform customization if the user explicitly switched this slide to freeform
  if (existing && existing.layout === 'freeform') {
    return {
      ...existing,
      speakerNotes: block.content || existing.speakerNotes,
    };
  }

  const layout = existing?.layout === 'image_full' ? 'image_full' : inferLayoutForBlock(block);
  const title =
    block.type === 'verse'
      ? block.reference?.trim() || block.title || 'Texto Bíblico'
      : block.title || 'Slide';
  const footer =
    block.type === 'quote'
      ? block.author?.trim() || undefined
      : block.type === 'verse'
        ? block.title && block.reference
          ? block.title
          : undefined
        : undefined;

  return {
    id: existing?.id ?? createId(),
    blockId: block.id,
    layout,
    title,
    subtitle: block.type === 'opening' ? block.reference : undefined,
    body: block.content,
    footer,
    speakerNotes: block.content,
    backgroundColor: existing?.backgroundColor,
    backgroundImage: existing?.backgroundImage,
    imageDataUrl: existing?.imageDataUrl,
    elements: existing?.elements,
  };
}

export function syncSlidesFromBlocks(sermon: Sermon): Slide[] {
  const existingCover = sermon.slides.find((s) => s.layout === 'cover' && !s.blockId);
  const byBlockId = new Map<string, Slide>();
  for (const s of sermon.slides) {
    if (s.blockId) byBlockId.set(s.blockId, s);
  }
  const standaloneSlides = sermon.slides.filter((s) => !s.blockId && s.layout !== 'cover');

  const coverSlide: Slide =
    existingCover && existingCover.layout === 'freeform'
      ? existingCover
      : {
          id: existingCover?.id ?? createId(),
          layout: 'cover',
          title: sermon.title || 'Sem título',
          subtitle: sermon.mainScripture || sermon.subtitle || '',
          body: sermon.subtitle && sermon.mainScripture ? sermon.subtitle : '',
          footer: sermon.authorName || 'Kerygma',
          speakerNotes: existingCover?.speakerNotes ?? '',
          backgroundColor: existingCover?.backgroundColor,
          backgroundImage: existingCover?.backgroundImage,
        };

  const generated: Slide[] = [coverSlide];
  const sortedBlocks = [...sermon.blocks].sort((a, b) => a.order - b.order);

  for (const block of sortedBlocks) {
    if (!block.generateSlide) continue;
    generated.push(blockToSlide(block, byBlockId.get(block.id)));
  }

  return [...generated, ...standaloneSlides];
}

export function convertSlideToFreeform(slide: Slide, theme: SlideTheme): Slide {
  if (slide.layout === 'freeform' && slide.elements && slide.elements.length > 0) {
    return slide;
  }

  const elements: SlideElement[] = [];

  if (slide.imageDataUrl) {
    elements.push({
      id: createId(),
      kind: 'image',
      x: 5,
      y: 8,
      w: 90,
      h: 84,
      imageDataUrl: slide.imageDataUrl,
    });
  }

  if (slide.layout === 'cover') {
    elements.push({
      id: createId(),
      kind: 'text',
      x: 10,
      y: 28,
      w: 80,
      h: 24,
      text: slide.title,
      fontSize: 82,
      fontWeight: 'bold',
      align: 'center',
      color: theme.titleColor,
    });
    if (slide.subtitle) {
      elements.push({
        id: createId(),
        kind: 'text',
        x: 15,
        y: 56,
        w: 70,
        h: 12,
        text: slide.subtitle,
        fontSize: 42,
        fontWeight: 'normal',
        align: 'center',
        color: theme.accentColor,
      });
    }
    if (slide.footer) {
      elements.push({
        id: createId(),
        kind: 'text',
        x: 20,
        y: 80,
        w: 60,
        h: 8,
        text: slide.footer,
        fontSize: 28,
        fontWeight: 'normal',
        align: 'center',
        color: theme.mutedColor,
      });
    }
  } else {
    if (slide.title) {
      elements.push({
        id: createId(),
        kind: 'text',
        x: 8,
        y: 10,
        w: 84,
        h: 16,
        text: slide.title,
        fontSize: slide.layout === 'verse' ? 46 : 60,
        fontWeight: 'bold',
        align: slide.layout === 'verse' || slide.layout === 'appeal' ? 'center' : 'left',
        color: slide.layout === 'verse' ? theme.accentColor : theme.titleColor,
      });
    }
    if (slide.body) {
      elements.push({
        id: createId(),
        kind: 'text',
        x: 8,
        y: 30,
        w: 84,
        h: 52,
        text: slide.body,
        fontSize: slide.layout === 'verse' || slide.layout === 'quote' ? 46 : 38,
        fontWeight: 'normal',
        fontStyle: slide.layout === 'quote' ? 'italic' : 'normal',
        align: slide.layout === 'verse' || slide.layout === 'appeal' ? 'center' : 'left',
        color: theme.bodyColor,
      });
    }
    if (slide.footer) {
      elements.push({
        id: createId(),
        kind: 'text',
        x: 8,
        y: 84,
        w: 84,
        h: 8,
        text: slide.footer,
        fontSize: 28,
        fontWeight: 'normal',
        align: slide.layout === 'verse' ? 'center' : 'right',
        color: theme.mutedColor,
      });
    }
  }

  return {
    ...slide,
    layout: 'freeform',
    elements,
  };
}
