import { useEffect, useRef } from 'react';
import type { Slide, SlideTheme } from '../types/models';
import { renderSlideToCanvas } from '../services/slideRenderer';

interface SlidePreviewProps {
  slide: Slide;
  theme: SlideTheme;
  slideIndex?: number;
  totalSlides?: number;
  className?: string;
}

export function SlidePreview({ slide, theme, slideIndex, totalSlides, className = '' }: SlidePreviewProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    let active = true;
    const canvas = canvasRef.current;
    if (!canvas) return;
    renderSlideToCanvas(canvas, slide, theme, slideIndex, totalSlides).catch(() => {
      // Ignore canceled render errors on fast unmount
    });
    return () => {
      active = false;
      void active;
    };
  }, [slide, theme, slideIndex, totalSlides]);

  return (
    <div className={`relative w-full aspect-video overflow-hidden rounded-lg bg-slate-950 shadow-sm ${className}`}>
      <canvas ref={canvasRef} className="w-full h-full object-contain block" />
    </div>
  );
}
