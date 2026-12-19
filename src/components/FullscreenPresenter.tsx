import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Maximize, Minimize, EyeOff, X } from 'lucide-react';
import type { Sermon } from '../types/models';
import { getThemeById } from '../data/themes';
import { SlidePreview } from './SlidePreview';

interface FullscreenPresenterProps {
  sermon: Sermon;
  onExit: () => void;
}

export function FullscreenPresenter({ sermon, onExit }: FullscreenPresenterProps) {
  const [idx, setIdx] = useState(0);
  const [blackout, setBlackout] = useState(false);
  const [isFs, setIsFs] = useState(false);
  const theme = getThemeById(sermon.themeId);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'ArrowRight' || e.key === ' ' || e.key === 'PageDown' || e.key === 'Enter') {
        e.preventDefault();
        setBlackout(false);
        setIdx((i) => Math.min(sermon.slides.length - 1, i + 1));
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp' || e.key === 'Backspace') {
        e.preventDefault();
        setBlackout(false);
        setIdx((i) => Math.max(0, i - 1));
      } else if (e.key === 'Home') {
        setIdx(0);
      } else if (e.key === 'End') {
        setIdx(Math.max(0, sermon.slides.length - 1));
      } else if (e.key.toLowerCase() === 'b') {
        setBlackout((b) => !b);
      } else if (e.key.toLowerCase() === 'f') {
        toggleFs();
      } else if (e.key === 'Escape') {
        if (document.fullscreenElement) {
          document.exitFullscreen().catch(() => {});
        } else {
          onExit();
        }
      }
    }
    function onFsChange() {
      setIsFs(Boolean(document.fullscreenElement));
    }
    window.addEventListener('keydown', onKey);
    document.addEventListener('fullscreenchange', onFsChange);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('fullscreenchange', onFsChange);
    };
  }, [sermon.slides.length, onExit]);

  function toggleFs() {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  }

  const activeSlide = sermon.slides[idx];

  return (
    <div className="fixed inset-0 z-50 bg-black flex items-center justify-center select-none">
      {!blackout && activeSlide && (
        <div className="w-full h-full flex items-center justify-center p-2">
          <div className="w-full max-w-[177.78vh] max-h-full">
            <SlidePreview
              slide={activeSlide}
              theme={theme}
              slideIndex={idx}
              totalSlides={sermon.slides.length}
              className="rounded-none"
            />
          </div>
        </div>
      )}

      {blackout && (
        <div className="fixed inset-0 bg-black flex items-center justify-center">
          <span className="text-xs text-slate-700">Tela preta (pressione B para voltar)</span>
        </div>
      )}

      {/* Subtle floating HUD */}
      <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-30 flex items-center gap-2 bg-slate-900/85 border border-white/15 backdrop-blur-md px-3.5 py-2 rounded-full text-white text-xs shadow-2xl">
        <button
          type="button"
          disabled={idx === 0}
          onClick={() => setIdx((i) => Math.max(0, i - 1))}
          className="p-1.5 rounded-full hover:bg-white/15 disabled:opacity-30 cursor-pointer"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
        <span className="font-mono font-semibold px-1.5">
          {idx + 1} / {sermon.slides.length}
        </span>
        <button
          type="button"
          disabled={idx >= sermon.slides.length - 1}
          onClick={() => setIdx((i) => Math.min(sermon.slides.length - 1, i + 1))}
          className="p-1.5 rounded-full hover:bg-white/15 disabled:opacity-30 cursor-pointer"
        >
          <ChevronRight className="w-4 h-4" />
        </button>

        <span className="w-px h-4 bg-white/20 mx-1" />

        <button
          type="button"
          onClick={() => setBlackout((b) => !b)}
          className={`p-1.5 rounded-full cursor-pointer ${blackout ? 'bg-amber-500 text-slate-950' : 'hover:bg-white/15'}`}
          title="Tela Preta (B)"
        >
          <EyeOff className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={toggleFs}
          className="p-1.5 rounded-full hover:bg-white/15 cursor-pointer"
          title="Tela Cheia (F)"
        >
          {isFs ? <Minimize className="w-4 h-4" /> : <Maximize className="w-4 h-4" />}
        </button>
        <button
          type="button"
          onClick={onExit}
          className="p-1.5 rounded-full hover:bg-rose-500/80 cursor-pointer"
          title="Sair (Esc)"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
