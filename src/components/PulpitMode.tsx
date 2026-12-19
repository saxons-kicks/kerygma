import { useEffect, useMemo, useRef, useState } from 'react';
import {
  X,
  Play,
  Pause,
  RotateCcw,
  Sun,
  Moon,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  Type,
  Smartphone,
} from 'lucide-react';
import type { Sermon } from '../types/models';
import { BLOCK_TYPE_META, getThemeById } from '../data/themes';
import { SlidePreview } from './SlidePreview';

interface PulpitModeProps {
  sermon: Sermon;
  onExit: () => void;
  onFinishAndLog: (elapsedMinutes: number) => void;
}

export function PulpitMode({ sermon, onExit, onFinishAndLog }: PulpitModeProps) {
  const [dark, setDark] = useState(true);
  const [fontScale, setFontScale] = useState<'md' | 'lg' | 'xl'>('lg');
  const [slideIdx, setSlideIdx] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [running, setRunning] = useState(false);
  const [wakeLockActive, setWakeLockActive] = useState(false);
  const wakeLockRef = useRef<{ release: () => Promise<void> } | null>(null);

  const theme = getThemeById(sermon.themeId);
  const sortedBlocks = useMemo(() => [...sermon.blocks].sort((a, b) => a.order - b.order), [sermon.blocks]);

  // Map blockId -> slide index for visual cues ("➡️ SLIDE X")
  const slideIndexByBlockId = useMemo(() => {
    const map = new Map<string, number>();
    sermon.slides.forEach((sl, idx) => {
      if (sl.blockId) map.set(sl.blockId, idx);
    });
    return map;
  }, [sermon.slides]);

  // Timer tick
  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [running]);

  // Screen Wake Lock so the phone never sleeps during preaching
  useEffect(() => {
    let mounted = true;
    async function requestWake() {
      try {
        const nav = navigator as Navigator & {
          wakeLock?: { request: (type: 'screen') => Promise<{ release: () => Promise<void> }> };
        };
        if (nav.wakeLock) {
          const sentinel = await nav.wakeLock.request('screen');
          if (mounted) {
            wakeLockRef.current = sentinel;
            setWakeLockActive(true);
          } else {
            await sentinel.release();
          }
        }
      } catch {
        setWakeLockActive(false);
      }
    }
    requestWake();
    return () => {
      mounted = false;
      wakeLockRef.current?.release().catch(() => {});
    };
  }, []);

  const targetSec = Math.max(5, sermon.targetDurationMin) * 60;
  const ratio = elapsedSec / targetSec;
  const timerColor =
    ratio >= 1
      ? 'text-rose-400 bg-rose-950/70 border-rose-500/50'
      : ratio >= 0.8
        ? 'text-amber-300 bg-amber-950/70 border-amber-500/50'
        : 'text-emerald-300 bg-emerald-950/60 border-emerald-500/40';

  const mm = String(Math.floor(elapsedSec / 60)).padStart(2, '0');
  const ss = String(elapsedSec % 60).padStart(2, '0');

  const textSizeClass =
    fontScale === 'xl' ? 'text-xl sm:text-2xl leading-relaxed' : fontScale === 'lg' ? 'text-lg sm:text-xl leading-relaxed' : 'text-base sm:text-lg leading-relaxed';

  const currentSlide = sermon.slides[slideIdx];
  const nextSlide = sermon.slides[slideIdx + 1];

  return (
    <div className={`fixed inset-0 z-50 flex flex-col ${dark ? 'bg-slate-950 text-slate-100' : 'bg-[#fbfaf7] text-slate-900'}`}>
      {/* Top HUD */}
      <header
        className={`flex items-center justify-between gap-2 px-4 py-3 border-b shrink-0 flex-wrap ${
          dark ? 'bg-slate-900/95 border-slate-800' : 'bg-white border-stone-200'
        }`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onExit}
            className={`p-2 rounded-xl cursor-pointer ${dark ? 'hover:bg-slate-800 text-slate-300' : 'hover:bg-stone-100 text-slate-700'}`}
            title="Sair do Modo Púlpito"
          >
            <X className="w-5 h-5" />
          </button>
          <div className="min-w-0">
            <h1 className="font-bold text-sm sm:text-base truncate">{sermon.title}</h1>
            <div className="flex items-center gap-2 text-[11px] opacity-70">
              <span>Meta: {sermon.targetDurationMin} min</span>
              {wakeLockActive && (
                <span className="inline-flex items-center gap-1 text-emerald-500 font-semibold">
                  <Smartphone className="w-3 h-3" /> Tela sempre acesa
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Timer + Controls */}
        <div className="flex items-center gap-2 flex-wrap">
          <div className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border font-mono text-base font-bold ${dark ? timerColor : 'bg-stone-100 border-stone-300 text-slate-900'}`}>
            <span>
              {mm}:{ss}
            </span>
            <button
              type="button"
              onClick={() => setRunning((r) => !r)}
              className="p-1 rounded hover:bg-black/15 cursor-pointer"
              title={running ? 'Pausar cronômetro' : 'Iniciar cronômetro'}
            >
              {running ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => {
                setRunning(false);
                setElapsedSec(0);
              }}
              className="p-1 rounded hover:bg-black/15 cursor-pointer"
              title="Zerar"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setFontScale((f) => (f === 'md' ? 'lg' : f === 'lg' ? 'xl' : 'md'))}
            className={`px-2.5 py-2 rounded-xl border text-xs font-bold inline-flex items-center gap-1 cursor-pointer ${
              dark ? 'border-slate-700 bg-slate-800 text-slate-100' : 'border-stone-300 bg-white text-slate-800'
            }`}
            title="Ajustar tamanho da fonte"
          >
            <Type className="w-4 h-4" />
            {fontScale.toUpperCase()}
          </button>

          <button
            type="button"
            onClick={() => setDark((d) => !d)}
            className={`p-2 rounded-xl border cursor-pointer ${
              dark ? 'border-slate-700 bg-slate-800 text-amber-300' : 'border-stone-300 bg-white text-slate-800'
            }`}
            title="Alternar tema escuro/claro"
          >
            {dark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={() => onFinishAndLog(Math.max(1, Math.round(elapsedSec / 60) || sermon.targetDurationMin))}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500 text-slate-950 text-xs font-bold hover:bg-amber-400 cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4" />
            Concluir & Registrar
          </button>
        </div>
      </header>

      {/* Main Split: Speaker Script + Slide Monitor */}
      <div className="flex-1 overflow-hidden grid grid-cols-1 lg:grid-cols-12">
        {/* Left/Main: Flowing Pulpit Script */}
        <main className="lg:col-span-8 overflow-y-auto px-5 sm:px-10 py-6 space-y-6">
          {sortedBlocks.map((block, idx) => {
            const linkedSlideIndex = slideIndexByBlockId.get(block.id);
            const isCurrentSlideBlock = linkedSlideIndex !== undefined && linkedSlideIndex === slideIdx;

            return (
              <article
                key={block.id}
                onClick={() => {
                  if (linkedSlideIndex !== undefined) setSlideIdx(linkedSlideIndex);
                }}
                className={`rounded-2xl p-5 border transition ${
                  isCurrentSlideBlock
                    ? dark
                      ? 'bg-slate-900 border-amber-500/70 ring-1 ring-amber-500/40'
                      : 'bg-amber-50/70 border-amber-500 ring-1 ring-amber-400'
                    : dark
                      ? 'bg-slate-900/50 border-slate-800'
                      : 'bg-white border-stone-200'
                }`}
              >
                <div className="flex items-center justify-between gap-2 flex-wrap mb-2.5">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold uppercase tracking-wider opacity-60">
                      {idx + 1}. {BLOCK_TYPE_META[block.type].shortLabel}
                    </span>
                    {block.reference && (
                      <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-400">
                        {block.reference}
                      </span>
                    )}
                  </div>

                  {linkedSlideIndex !== undefined && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSlideIdx(linkedSlideIndex);
                      }}
                      className={`text-xs font-bold px-2.5 py-1 rounded-full cursor-pointer ${
                        isCurrentSlideBlock
                          ? 'bg-amber-500 text-slate-950'
                          : dark
                            ? 'bg-slate-800 text-amber-300 hover:bg-slate-700'
                            : 'bg-amber-100 text-amber-900'
                      }`}
                    >
                      ➡️ SLIDE {linkedSlideIndex + 1}
                    </button>
                  )}
                </div>

                {block.title && (
                  <h2 className={`font-bold mb-2 ${fontScale === 'xl' ? 'text-2xl sm:text-3xl' : 'text-xl sm:text-2xl'}`}>
                    {block.title}
                  </h2>
                )}

                <p className={`whitespace-pre-line ${textSizeClass} ${dark ? 'text-slate-200' : 'text-slate-800'}`}>
                  {block.content}
                </p>

                {block.author && <p className="mt-2 text-sm font-semibold text-amber-500">— {block.author}</p>}
              </article>
            );
          })}

          <div className="h-16" />
        </main>

        {/* Right/Bottom: Current & Next Slide Confidence Monitor */}
        <aside
          className={`lg:col-span-4 border-t lg:border-t-0 lg:border-l p-4 flex flex-col gap-4 overflow-y-auto ${
            dark ? 'bg-slate-900/80 border-slate-800' : 'bg-stone-100 border-stone-200'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider opacity-75">
              Slide {slideIdx + 1} de {sermon.slides.length}
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={slideIdx === 0}
                onClick={() => setSlideIdx((i) => Math.max(0, i - 1))}
                className={`p-2 rounded-lg border disabled:opacity-30 cursor-pointer ${
                  dark ? 'border-slate-700 bg-slate-800' : 'border-stone-300 bg-white'
                }`}
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                disabled={slideIdx >= sermon.slides.length - 1}
                onClick={() => setSlideIdx((i) => Math.min(sermon.slides.length - 1, i + 1))}
                className={`p-2 rounded-lg border disabled:opacity-30 cursor-pointer ${
                  dark ? 'border-slate-700 bg-slate-800' : 'border-stone-300 bg-white'
                }`}
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {currentSlide && (
            <div className="space-y-2">
              <span className="text-[11px] font-bold text-amber-500 uppercase">Na Tela Agora</span>
              <SlidePreview slide={currentSlide} theme={theme} slideIndex={slideIdx} totalSlides={sermon.slides.length} />
              {currentSlide.speakerNotes && (
                <p className="text-xs opacity-80 bg-black/15 p-2.5 rounded-lg whitespace-pre-line">
                  {currentSlide.speakerNotes}
                </p>
              )}
            </div>
          )}

          {nextSlide && (
            <div className="space-y-2 opacity-80 hidden lg:block">
              <span className="text-[11px] font-bold uppercase opacity-65">Próximo Slide (#{slideIdx + 2})</span>
              <SlidePreview slide={nextSlide} theme={theme} slideIndex={slideIdx + 1} totalSlides={sermon.slides.length} />
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
