import type { Slide, SlideTheme } from '../types/models';

export const SLIDE_WIDTH = 1920;
export const SLIDE_HEIGHT = 1080;

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const paragraphs = text.split('\n');
  const result: string[] = [];

  for (const para of paragraphs) {
    const trimmed = para.trim();
    if (!trimmed) {
      result.push('');
      continue;
    }
    const words = trimmed.split(/\s+/);
    let current = '';
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (ctx.measureText(candidate).width <= maxWidth || !current) {
        current = candidate;
      } else {
        result.push(current);
        current = word;
      }
    }
    if (current) result.push(current);
  }
  return result;
}

function drawFittedTextBlock(
  ctx: CanvasRenderingContext2D,
  opts: {
    text: string;
    x: number;
    y: number;
    maxWidth: number;
    maxHeight: number;
    fontSize: number;
    minFontSize?: number;
    fontFamily: string;
    fontWeight?: string;
    fontStyle?: string;
    color: string;
    align?: CanvasTextAlign;
    lineHeightRatio?: number;
    verticalCenter?: boolean;
  }
) {
  const minSize = opts.minFontSize ?? 22;
  const lhRatio = opts.lineHeightRatio ?? 1.32;
  let size = opts.fontSize;
  let lines: string[] = [];

  while (size >= minSize) {
    ctx.font = `${opts.fontStyle ?? 'normal'} ${opts.fontWeight ?? 'normal'} ${size}px ${opts.fontFamily}`;
    lines = wrapLines(ctx, opts.text, opts.maxWidth);
    const totalHeight = lines.length * size * lhRatio;
    if (totalHeight <= opts.maxHeight) break;
    size -= 3;
  }

  ctx.fillStyle = opts.color;
  ctx.textAlign = opts.align ?? 'left';
  ctx.textBaseline = 'top';

  const lineHeight = size * lhRatio;
  const totalHeight = lines.length * lineHeight;
  let drawY = opts.verticalCenter ? opts.y + Math.max(0, (opts.maxHeight - totalHeight) / 2) : opts.y;
  const drawX =
    opts.align === 'center'
      ? opts.x + opts.maxWidth / 2
      : opts.align === 'right'
        ? opts.x + opts.maxWidth
        : opts.x;

  for (const line of lines) {
    if (drawY + lineHeight > opts.y + opts.maxHeight + lineHeight * 0.5) break;
    if (line) {
      ctx.fillText(line, drawX, drawY, opts.maxWidth);
    }
    drawY += lineHeight;
  }
}

export async function renderSlideToCanvas(
  canvas: HTMLCanvasElement,
  slide: Slide,
  theme: SlideTheme,
  slideIndex?: number,
  totalSlides?: number
): Promise<void> {
  canvas.width = SLIDE_WIDTH;
  canvas.height = SLIDE_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // 1. Background fill / gradient
  const baseBg = slide.backgroundColor || theme.bgColor;
  if (!slide.backgroundColor && theme.bgGradientEnd) {
    const grad = ctx.createLinearGradient(0, 0, SLIDE_WIDTH, SLIDE_HEIGHT);
    grad.addColorStop(0, theme.bgColor);
    grad.addColorStop(1, theme.bgGradientEnd);
    ctx.fillStyle = grad;
  } else {
    ctx.fillStyle = baseBg;
  }
  ctx.fillRect(0, 0, SLIDE_WIDTH, SLIDE_HEIGHT);

  // Optional background image with readability scrim
  if (slide.backgroundImage) {
    const bgImg = await loadImage(slide.backgroundImage);
    if (bgImg) {
      const scale = Math.max(SLIDE_WIDTH / bgImg.width, SLIDE_HEIGHT / bgImg.height);
      const dw = bgImg.width * scale;
      const dh = bgImg.height * scale;
      ctx.drawImage(bgImg, (SLIDE_WIDTH - dw) / 2, (SLIDE_HEIGHT - dh) / 2, dw, dh);
      ctx.fillStyle = theme.isDark ? 'rgba(10, 15, 28, 0.62)' : 'rgba(255, 252, 245, 0.72)';
      ctx.fillRect(0, 0, SLIDE_WIDTH, SLIDE_HEIGHT);
    }
  }

  // 2. Layout-specific rendering
  if (slide.layout === 'image_full' && slide.imageDataUrl) {
    const img = await loadImage(slide.imageDataUrl);
    if (img) {
      const scale = Math.min(SLIDE_WIDTH / img.width, SLIDE_HEIGHT / img.height);
      const dw = img.width * scale;
      const dh = img.height * scale;
      ctx.drawImage(img, (SLIDE_WIDTH - dw) / 2, (SLIDE_HEIGHT - dh) / 2, dw, dh);
    }
    if (slide.title && !slide.title.startsWith('Slide ')) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
      ctx.fillRect(0, SLIDE_HEIGHT - 120, SLIDE_WIDTH, 120);
      drawFittedTextBlock(ctx, {
        text: slide.title,
        x: 80,
        y: SLIDE_HEIGHT - 96,
        maxWidth: SLIDE_WIDTH - 160,
        maxHeight: 80,
        fontSize: 42,
        fontFamily: theme.fontHeading,
        fontWeight: 'bold',
        color: '#ffffff',
        align: 'center',
      });
    }
    return;
  }

  if (slide.layout === 'freeform' && slide.elements) {
    for (const el of slide.elements) {
      const px = (el.x / 100) * SLIDE_WIDTH;
      const py = (el.y / 100) * SLIDE_HEIGHT;
      const pw = (el.w / 100) * SLIDE_WIDTH;
      const ph = (el.h / 100) * SLIDE_HEIGHT;

      if (el.kind === 'image' && el.imageDataUrl) {
        const img = await loadImage(el.imageDataUrl);
        if (img) {
          const scale = Math.min(pw / img.width, ph / img.height);
          const dw = img.width * scale;
          const dh = img.height * scale;
          ctx.drawImage(img, px + (pw - dw) / 2, py + (ph - dh) / 2, dw, dh);
        }
      } else if (el.kind === 'text' && el.text) {
        drawFittedTextBlock(ctx, {
          text: el.text,
          x: px,
          y: py,
          maxWidth: pw,
          maxHeight: ph,
          fontSize: el.fontSize ?? 42,
          fontFamily: el.fontWeight === 'bold' ? theme.fontHeading : theme.fontBody,
          fontWeight: el.fontWeight ?? 'normal',
          fontStyle: el.fontStyle ?? 'normal',
          color: el.color ?? theme.bodyColor,
          align: el.align ?? 'left',
        });
      }
    }
    return;
  }

  // Subtle decorative top accent bar for structured layouts
  ctx.fillStyle = theme.accentColor;
  ctx.fillRect(0, 0, SLIDE_WIDTH, 10);

  if (slide.layout === 'cover') {
    // Center emblem line
    ctx.fillStyle = theme.accentColor;
    ctx.fillRect(SLIDE_WIDTH / 2 - 90, 260, 180, 6);

    drawFittedTextBlock(ctx, {
      text: slide.title,
      x: 160,
      y: 310,
      maxWidth: SLIDE_WIDTH - 320,
      maxHeight: 280,
      fontSize: 88,
      fontFamily: theme.fontHeading,
      fontWeight: 'bold',
      color: theme.titleColor,
      align: 'center',
      verticalCenter: true,
    });

    if (slide.subtitle) {
      drawFittedTextBlock(ctx, {
        text: slide.subtitle,
        x: 220,
        y: 620,
        maxWidth: SLIDE_WIDTH - 440,
        maxHeight: 120,
        fontSize: 44,
        fontFamily: theme.fontBody,
        color: theme.accentColor,
        align: 'center',
      });
    }

    if (slide.footer) {
      drawFittedTextBlock(ctx, {
        text: slide.footer,
        x: 240,
        y: 910,
        maxWidth: SLIDE_WIDTH - 480,
        maxHeight: 70,
        fontSize: 30,
        fontFamily: theme.fontBody,
        color: theme.mutedColor,
        align: 'center',
      });
    }
  } else if (slide.layout === 'verse') {
    // Big scripture typography
    ctx.fillStyle = theme.accentColor;
    ctx.font = `bold 120px ${theme.fontHeading}`;
    ctx.textAlign = 'center';
    ctx.fillText('“', SLIDE_WIDTH / 2, 110);

    drawFittedTextBlock(ctx, {
      text: slide.body,
      x: 180,
      y: 230,
      maxWidth: SLIDE_WIDTH - 360,
      maxHeight: 540,
      fontSize: 54,
      fontFamily: theme.fontHeading,
      color: theme.titleColor,
      align: 'center',
      verticalCenter: true,
      lineHeightRatio: 1.38,
    });

    ctx.fillStyle = theme.accentColor;
    ctx.fillRect(SLIDE_WIDTH / 2 - 70, 810, 140, 4);

    drawFittedTextBlock(ctx, {
      text: slide.title,
      x: 180,
      y: 840,
      maxWidth: SLIDE_WIDTH - 360,
      maxHeight: 90,
      fontSize: 44,
      fontFamily: theme.fontBody,
      fontWeight: 'bold',
      color: theme.accentColor,
      align: 'center',
    });

    if (slide.footer) {
      drawFittedTextBlock(ctx, {
        text: slide.footer,
        x: 180,
        y: 930,
        maxWidth: SLIDE_WIDTH - 360,
        maxHeight: 60,
        fontSize: 26,
        fontFamily: theme.fontBody,
        color: theme.mutedColor,
        align: 'center',
      });
    }
  } else if (slide.layout === 'quote') {
    ctx.fillStyle = theme.accentColor;
    ctx.fillRect(150, 220, 10, 560);

    drawFittedTextBlock(ctx, {
      text: `“${slide.body}”`,
      x: 210,
      y: 220,
      maxWidth: SLIDE_WIDTH - 360,
      maxHeight: 520,
      fontSize: 50,
      fontFamily: theme.fontHeading,
      fontStyle: 'italic',
      color: theme.titleColor,
      align: 'left',
      verticalCenter: true,
    });

    const attribution = slide.footer || slide.title;
    if (attribution) {
      drawFittedTextBlock(ctx, {
        text: `— ${attribution}`,
        x: 210,
        y: 780,
        maxWidth: SLIDE_WIDTH - 360,
        maxHeight: 90,
        fontSize: 36,
        fontFamily: theme.fontBody,
        fontWeight: 'bold',
        color: theme.accentColor,
        align: 'left',
      });
    }
  } else if (slide.layout === 'appeal') {
    // Framed call to decision
    ctx.strokeStyle = theme.accentColor;
    ctx.lineWidth = 4;
    ctx.strokeRect(110, 120, SLIDE_WIDTH - 220, SLIDE_HEIGHT - 240);

    drawFittedTextBlock(ctx, {
      text: slide.title,
      x: 180,
      y: 200,
      maxWidth: SLIDE_WIDTH - 360,
      maxHeight: 190,
      fontSize: 68,
      fontFamily: theme.fontHeading,
      fontWeight: 'bold',
      color: theme.accentColor,
      align: 'center',
      verticalCenter: true,
    });

    drawFittedTextBlock(ctx, {
      text: slide.body,
      x: 200,
      y: 430,
      maxWidth: SLIDE_WIDTH - 400,
      maxHeight: 420,
      fontSize: 46,
      fontFamily: theme.fontBody,
      color: theme.titleColor,
      align: 'center',
      verticalCenter: true,
    });
  } else {
    // title_body or bullets (with optional embedded side image)
    const hasSideImage = Boolean(slide.imageDataUrl);
    const contentWidth = hasSideImage ? SLIDE_WIDTH - 860 : SLIDE_WIDTH - 280;

    drawFittedTextBlock(ctx, {
      text: slide.title,
      x: 140,
      y: 110,
      maxWidth: SLIDE_WIDTH - 280,
      maxHeight: 170,
      fontSize: 64,
      fontFamily: theme.fontHeading,
      fontWeight: 'bold',
      color: theme.titleColor,
      align: 'left',
    });

    ctx.fillStyle = theme.accentColor;
    ctx.fillRect(140, 290, 120, 6);

    const formattedBody =
      slide.layout === 'bullets'
        ? slide.body
            .split('\n')
            .map((line) => line.trim())
            .filter(Boolean)
            .map((line) => (/^[-•*]\s+/.test(line) ? `•  ${line.replace(/^[-•*]\s+/, '')}` : `•  ${line}`))
            .join('\n\n')
        : slide.body;

    drawFittedTextBlock(ctx, {
      text: formattedBody,
      x: 140,
      y: 340,
      maxWidth: contentWidth,
      maxHeight: 610,
      fontSize: slide.layout === 'bullets' ? 42 : 44,
      fontFamily: theme.fontBody,
      color: theme.bodyColor,
      align: 'left',
      lineHeightRatio: 1.38,
    });

    if (hasSideImage && slide.imageDataUrl) {
      const img = await loadImage(slide.imageDataUrl);
      if (img) {
        const boxX = SLIDE_WIDTH - 660;
        const boxY = 330;
        const boxW = 540;
        const boxH = 580;
        const scale = Math.min(boxW / img.width, boxH / img.height);
        const dw = img.width * scale;
        const dh = img.height * scale;
        ctx.drawImage(img, boxX + (boxW - dw) / 2, boxY + (boxH - dh) / 2, dw, dh);
      }
    }
  }

  // Slide number footer
  if (slideIndex !== undefined && totalSlides !== undefined && slide.layout !== 'cover') {
    ctx.fillStyle = theme.mutedColor;
    ctx.font = `normal 24px ${theme.fontBody}`;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'bottom';
    ctx.fillText(`${slideIndex + 1} / ${totalSlides}`, SLIDE_WIDTH - 64, SLIDE_HEIGHT - 36);
  }
}

export async function renderSlideToDataUrl(
  slide: Slide,
  theme: SlideTheme,
  slideIndex: number,
  totalSlides: number,
  format: 'image/png' | 'image/jpeg' = 'image/png',
  quality = 0.94
): Promise<string> {
  const canvas = document.createElement('canvas');
  await renderSlideToCanvas(canvas, slide, theme, slideIndex, totalSlides);
  return canvas.toDataURL(format, quality);
}
