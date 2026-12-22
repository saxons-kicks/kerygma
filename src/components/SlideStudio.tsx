import { useRef, useState } from 'react';
import {
  Plus,
  Trash2,
  RefreshCw,
  Move,
  Image as ImageIcon,
  Type,
  ArrowUp,
  ArrowDown,
  Wand2,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Bold,
  Italic,
  RotateCcw,
} from 'lucide-react';
import type { Sermon, Slide, SlideElement, SlideLayout } from '../types/models';
import { SLIDE_THEMES, getThemeById } from '../data/themes';
import { SlidePreview } from './SlidePreview';
import { convertSlideToFreeform, syncSlidesFromBlocks } from '../services/slideGenerator';
import { createId } from '../db/database';

interface SlideStudioProps {
  sermon: Sermon;
  onUpdateSermon: (patch: Partial<Sermon>) => void;
}

const LAYOUT_LABELS: Record<SlideLayout, string> = {
  cover: 'Capa',
  title_body: 'Título + Texto',
  verse: 'Versículo',
  quote: 'Citação',
  bullets: 'Tópicos',
  image_full: 'Imagem Cheia',
  appeal: 'Apelo',
  freeform: 'Modo Livre',
};

export function SlideStudio({ sermon, onUpdateSermon }: SlideStudioProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [selectedElId, setSelectedElId] = useState<string | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef<{
    elId: string;
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
  } | null>(null);

  const theme = getThemeById(sermon.themeId);
  const safeIndex = Math.min(activeIndex, Math.max(0, sermon.slides.length - 1));
  const activeSlide = sermon.slides[safeIndex];

  function updateSlides(nextSlides: Slide[]) {
    onUpdateSermon({ slides: nextSlides });
  }

  function updateActiveSlide(patch: Partial<Slide>) {
    if (!activeSlide) return;
    const next = sermon.slides.map((s, idx) => (idx === safeIndex ? { ...s, ...patch } : s));
    updateSlides(next);
  }

  function handleSyncFromBlocks() {
    const synced = syncSlidesFromBlocks(sermon);
    updateSlides(synced);
    setActiveIndex(0);
    setSelectedElId(null);
  }

  function handleAddSlide() {
    const newSlide: Slide = {
      id: createId(),
      layout: 'title_body',
      title: 'Novo Slide',
      body: 'Escreva aqui o texto que aparecerá na tela.',
      speakerNotes: '',
    };
    const next = [...sermon.slides, newSlide];
    updateSlides(next);
    setActiveIndex(next.length - 1);
  }

  function handleDeleteSlide(idx: number) {
    if (sermon.slides.length <= 1) return;
    const next = sermon.slides.filter((_, i) => i !== idx);
    updateSlides(next);
    setActiveIndex(Math.max(0, idx - 1));
    setSelectedElId(null);
  }

  function handleMoveSlide(idx: number, dir: -1 | 1) {
    const target = idx + dir;
    if (target < 0 || target >= sermon.slides.length) return;
    const next = [...sermon.slides];
    const [item] = next.splice(idx, 1);
    next.splice(target, 0, item);
    updateSlides(next);
    setActiveIndex(target);
  }

  function handleEnterFreeform() {
    if (!activeSlide) return;
    const free = convertSlideToFreeform(activeSlide, theme);
    updateActiveSlide(free);
    setSelectedElId(free.elements?.[0]?.id ?? null);
  }

  function handleRevertToStructured() {
    if (!activeSlide) return;
    const textEls = (activeSlide.elements ?? []).filter((e) => e.kind === 'text');
    updateActiveSlide({
      layout: 'title_body',
      title: textEls[0]?.text ?? activeSlide.title,
      body: textEls.slice(1).map((e) => e.text).join('\n') || activeSlide.body,
      elements: undefined,
    });
    setSelectedElId(null);
  }

  function handleAddFreeformText() {
    if (!activeSlide) return;
    const base = activeSlide.layout === 'freeform' ? activeSlide : convertSlideToFreeform(activeSlide, theme);
    const newEl: SlideElement = {
      id: createId(),
      kind: 'text',
      x: 15,
      y: 40,
      w: 70,
      h: 18,
      text: 'Novo texto',
      fontSize: 44,
      fontWeight: 'normal',
      align: 'center',
      color: theme.titleColor,
    };
    updateActiveSlide({ ...base, elements: [...(base.elements ?? []), newEl] });
    setSelectedElId(newEl.id);
  }

  function handleImageUpload(file: File | undefined, mode: 'background' | 'slideImage' | 'freeformElement') {
    if (!file || !activeSlide) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : undefined;
      if (!dataUrl) return;
      if (mode === 'background') {
        updateActiveSlide({ backgroundImage: dataUrl });
      } else if (mode === 'slideImage') {
        updateActiveSlide({ imageDataUrl: dataUrl });
      } else {
        const base = activeSlide.layout === 'freeform' ? activeSlide : convertSlideToFreeform(activeSlide, theme);
        const newEl: SlideElement = {
          id: createId(),
          kind: 'image',
          x: 20,
          y: 20,
          w: 60,
          h: 55,
          imageDataUrl: dataUrl,
        };
        updateActiveSlide({ ...base, elements: [...(base.elements ?? []), newEl] });
        setSelectedElId(newEl.id);
      }
    };
    reader.readAsDataURL(file);
  }

  function updateFreeformElement(elId: string, patch: Partial<SlideElement>) {
    if (!activeSlide?.elements) return;
    updateActiveSlide({
      elements: activeSlide.elements.map((el) => (el.id === elId ? { ...el, ...patch } : el)),
    });
  }

  function deleteFreeformElement(elId: string) {
    if (!activeSlide?.elements) return;
    updateActiveSlide({
      elements: activeSlide.elements.filter((el) => el.id !== elId),
    });
    if (selectedElId === elId) setSelectedElId(null);
  }

  function handlePointerDownEl(e: React.PointerEvent, el: SlideElement) {
    e.stopPropagation();
    setSelectedElId(el.id);
    draggingRef.current = {
      elId: el.id,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: el.x,
      origY: el.y,
    };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  }

  function handlePointerMoveEl(e: React.PointerEvent) {
    const drag = draggingRef.current;
    const stage = stageRef.current;
    if (!drag || !stage) return;
    const rect = stage.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    const dxPct = ((e.clientX - drag.startClientX) / rect.width) * 100;
    const dyPct = ((e.clientY - drag.startClientY) / rect.height) * 100;
    const nextX = Math.max(0, Math.min(95, Math.round((drag.origX + dxPct) * 10) / 10));
    const nextY = Math.max(0, Math.min(95, Math.round((drag.origY + dyPct) * 10) / 10));
    updateFreeformElement(drag.elId, { x: nextX, y: nextY });
  }

  function handlePointerUpEl() {
    draggingRef.current = null;
  }

  const selectedEl = activeSlide?.elements?.find((el) => el.id === selectedElId) ?? null;

  return (
    <div className="space-y-4">
      {/* Top toolbar: Themes + Sync */}
      <div className="bg-white rounded-2xl border border-stone-200 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs font-semibold text-slate-500 mr-1">Tema Visual:</span>
          {SLIDE_THEMES.map((t) => {
            const active = t.id === sermon.themeId;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => onUpdateSermon({ themeId: t.id })}
                className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-semibold transition cursor-pointer ${
                  active ? 'border-amber-500 bg-amber-50 text-amber-900 ring-1 ring-amber-500' : 'border-stone-200 hover:bg-stone-50 text-slate-700'
                }`}
              >
                <span
                  className="w-3.5 h-3.5 rounded-full border border-black/15"
                  style={{ background: `linear-gradient(135deg, ${t.bgColor} 55%, ${t.accentColor} 55%)` }}
                />
                {t.name}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleSyncFromBlocks}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-50 text-indigo-800 border border-indigo-200 text-xs font-semibold hover:bg-indigo-100 transition cursor-pointer"
            title="Atualiza os slides automáticos a partir dos blocos marcados no esboço (preserva slides em Modo Livre)"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Regerar dos Blocos
          </button>
          <button
            type="button"
            onClick={handleAddSlide}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 transition cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Slide Extra
          </button>
        </div>
      </div>

      {/* Main 3-column Studio */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        {/* Left: Slide filmstrip */}
        <div className="xl:col-span-3 bg-white rounded-2xl border border-stone-200 p-3 flex xl:flex-col gap-2.5 overflow-x-auto xl:overflow-y-auto xl:max-h-[70vh]">
          {sermon.slides.map((s, idx) => {
            const active = idx === safeIndex;
            return (
              <div
                key={s.id}
                onClick={() => {
                  setActiveIndex(idx);
                  setSelectedElId(null);
                }}
                className={`shrink-0 w-44 xl:w-full p-2 rounded-xl border transition cursor-pointer ${
                  active ? 'border-amber-500 bg-amber-50/60 ring-1 ring-amber-500' : 'border-stone-200 hover:bg-stone-50'
                }`}
              >
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-[11px] font-bold text-slate-600">
                    #{idx + 1} • {LAYOUT_LABELS[s.layout]}
                  </span>
                  <div className="flex items-center gap-0.5">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleMoveSlide(idx, -1);
                      }}
                      disabled={idx === 0}
                      className="p-1 rounded hover:bg-stone-200 disabled:opacity-30 cursor-pointer"
                      title="Mover para cima"
                    >
                      <ArrowUp className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleMoveSlide(idx, 1);
                      }}
                      disabled={idx === sermon.slides.length - 1}
                      className="p-1 rounded hover:bg-stone-200 disabled:opacity-30 cursor-pointer"
                      title="Mover para baixo"
                    >
                      <ArrowDown className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Excluir slide ${idx + 1}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteSlide(idx);
                      }}
                      disabled={sermon.slides.length <= 1}
                      className="p-1 rounded hover:bg-rose-100 text-slate-400 hover:text-rose-600 disabled:opacity-30 cursor-pointer"
                      title="Excluir slide"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>
                <SlidePreview slide={s} theme={theme} slideIndex={idx} totalSlides={sermon.slides.length} />
              </div>
            );
          })}
        </div>

        {/* Center: Live 16:9 Stage (with freeform drag overlay) */}
        <div className="xl:col-span-5 space-y-3">
          {activeSlide && (
            <div className="bg-white rounded-2xl border border-stone-200 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-xs font-bold text-slate-700">
                  Slide {safeIndex + 1} de {sermon.slides.length} — {LAYOUT_LABELS[activeSlide.layout]}
                </span>
                {activeSlide.layout !== 'freeform' ? (
                  <button
                    type="button"
                    onClick={handleEnterFreeform}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-100 text-amber-900 text-xs font-semibold hover:bg-amber-200 transition cursor-pointer"
                  >
                    <Move className="w-3.5 h-3.5" />
                    Ativar Modo Livre (arrastar)
                  </button>
                ) : (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleAddFreeformText}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 cursor-pointer"
                    >
                      <Type className="w-3.5 h-3.5" />+ Texto
                    </button>
                    <label className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-stone-100 text-slate-700 text-xs font-semibold hover:bg-stone-200 cursor-pointer">
                      <ImageIcon className="w-3.5 h-3.5" />+ Imagem
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => handleImageUpload(e.target.files?.[0], 'freeformElement')}
                      />
                    </label>
                    <button
                      type="button"
                      onClick={handleRevertToStructured}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-stone-100 text-slate-600 text-xs font-medium hover:bg-stone-200 cursor-pointer"
                      title="Voltar para layout automático estruturado"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Automático
                    </button>
                  </div>
                )}
              </div>

              {/* 16:9 interactive stage */}
              <div ref={stageRef} className="relative w-full aspect-video rounded-xl overflow-hidden shadow-md">
                <SlidePreview
                  slide={activeSlide}
                  theme={theme}
                  slideIndex={safeIndex}
                  totalSlides={sermon.slides.length}
                />

                {/* Freeform interactive handles overlay */}
                {activeSlide.layout === 'freeform' && activeSlide.elements && (
                  <div
                    className="absolute inset-0 z-10"
                    onClick={() => setSelectedElId(null)}
                    onPointerMove={handlePointerMoveEl}
                    onPointerUp={handlePointerUpEl}
                  >
                    {activeSlide.elements.map((el) => {
                      const isSel = el.id === selectedElId;
                      return (
                        <div
                          key={el.id}
                          onPointerDown={(e) => handlePointerDownEl(e, el)}
                          onClick={(e) => e.stopPropagation()}
                          style={{
                            left: `${el.x}%`,
                            top: `${el.y}%`,
                            width: `${el.w}%`,
                            height: `${el.h}%`,
                          }}
                          className={`absolute rounded cursor-move transition-colors ${
                            isSel
                              ? 'border-2 border-amber-400 bg-amber-400/10 ring-2 ring-amber-400/30'
                              : 'border border-dashed border-white/40 hover:border-amber-300'
                          }`}
                        >
                          {isSel && (
                            <span className="absolute -top-5 left-0 bg-amber-500 text-slate-950 text-[10px] font-bold px-1.5 py-0.5 rounded">
                              Arraste • {Math.round(el.x)}%, {Math.round(el.y)}%
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <p className="text-[11px] text-slate-500">
                Pré-visualização 16:9 exata (1920×1080) usada na exportação de <strong>PPTX Travado</strong>,{' '}
                <strong>PDF 16:9</strong> e <strong>HTML Offline</strong>.
              </p>
            </div>
          )}
        </div>

        {/* Right: Slide Inspector */}
        <div className="xl:col-span-4 bg-white rounded-2xl border border-stone-200 p-4 space-y-4 xl:max-h-[70vh] xl:overflow-y-auto">
          {activeSlide && activeSlide.layout !== 'freeform' && (
            <>
              <div className="flex items-center gap-2 text-xs font-bold text-slate-700 uppercase tracking-wider">
                <Wand2 className="w-4 h-4 text-amber-600" />
                Propriedades do Slide
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Layout</label>
                <select
                  value={activeSlide.layout}
                  onChange={(e) => updateActiveSlide({ layout: e.target.value as SlideLayout })}
                  className="w-full px-3 py-2 rounded-lg border border-stone-300 text-sm bg-white"
                >
                  {(['cover', 'title_body', 'verse', 'quote', 'bullets', 'appeal', 'image_full'] as SlideLayout[]).map(
                    (lay) => (
                      <option key={lay} value={lay}>
                        {LAYOUT_LABELS[lay]}
                      </option>
                    )
                  )}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Título / Referência</label>
                <input
                  value={activeSlide.title}
                  onChange={(e) => updateActiveSlide({ title: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-stone-300 text-sm"
                />
              </div>

              {activeSlide.layout === 'cover' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Subtítulo / Texto Base</label>
                  <input
                    value={activeSlide.subtitle ?? ''}
                    onChange={(e) => updateActiveSlide({ subtitle: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-stone-300 text-sm"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Conteúdo na Tela</label>
                <textarea
                  rows={5}
                  value={activeSlide.body}
                  onChange={(e) => updateActiveSlide({ body: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-stone-300 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Rodapé / Autor / Fonte</label>
                <input
                  value={activeSlide.footer ?? ''}
                  onChange={(e) => updateActiveSlide({ footer: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-stone-300 text-sm"
                />
              </div>
            </>
          )}

          {/* Freeform Element Inspector */}
          {activeSlide && activeSlide.layout === 'freeform' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-700 uppercase tracking-wider">Modo Livre — Elemento</span>
                {selectedEl && (
                  <button
                    type="button"
                    onClick={() => deleteFreeformElement(selectedEl.id)}
                    className="text-xs text-rose-600 hover:underline inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Remover
                  </button>
                )}
              </div>

              {!selectedEl ? (
                <p className="text-xs text-slate-500 bg-stone-50 p-3 rounded-lg border border-stone-200">
                  Clique em qualquer caixa no slide ao lado para arrastar, editar o texto, tamanho, cor ou alinhamento.
                </p>
              ) : (
                <div className="space-y-3">
                  {selectedEl.kind === 'text' && (
                    <>
                      <div>
                        <label className="block text-xs font-semibold text-slate-600 mb-1">Texto</label>
                        <textarea
                          rows={3}
                          value={selectedEl.text ?? ''}
                          onChange={(e) => updateFreeformElement(selectedEl.id, { text: e.target.value })}
                          className="w-full px-3 py-2 rounded-lg border border-stone-300 text-sm"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-xs font-semibold text-slate-600 mb-1">
                            Fonte ({selectedEl.fontSize ?? 42}px)
                          </label>
                          <input
                            type="range"
                            min={20}
                            max={120}
                            value={selectedEl.fontSize ?? 42}
                            onChange={(e) =>
                              updateFreeformElement(selectedEl.id, { fontSize: Number(e.target.value) })
                            }
                            className="w-full accent-amber-600"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-slate-600 mb-1">Cor</label>
                          <input
                            type="color"
                            value={selectedEl.color ?? theme.titleColor}
                            onChange={(e) => updateFreeformElement(selectedEl.id, { color: e.target.value })}
                            className="w-full h-9 rounded-lg border border-stone-300 cursor-pointer"
                          />
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            updateFreeformElement(selectedEl.id, {
                              fontWeight: selectedEl.fontWeight === 'bold' ? 'normal' : 'bold',
                            })
                          }
                          className={`p-2 rounded-lg border cursor-pointer ${
                            selectedEl.fontWeight === 'bold' ? 'bg-slate-900 text-white' : 'bg-white text-slate-700'
                          }`}
                        >
                          <Bold className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updateFreeformElement(selectedEl.id, {
                              fontStyle: selectedEl.fontStyle === 'italic' ? 'normal' : 'italic',
                            })
                          }
                          className={`p-2 rounded-lg border cursor-pointer ${
                            selectedEl.fontStyle === 'italic' ? 'bg-slate-900 text-white' : 'bg-white text-slate-700'
                          }`}
                        >
                          <Italic className="w-4 h-4" />
                        </button>
                        <span className="w-px h-5 bg-stone-200 mx-1" />
                        {(['left', 'center', 'right'] as const).map((al) => {
                          const Icon = al === 'left' ? AlignLeft : al === 'center' ? AlignCenter : AlignRight;
                          return (
                            <button
                              key={al}
                              type="button"
                              onClick={() => updateFreeformElement(selectedEl.id, { align: al })}
                              className={`p-2 rounded-lg border cursor-pointer ${
                                (selectedEl.align ?? 'left') === al
                                  ? 'bg-amber-600 text-white border-amber-600'
                                  : 'bg-white text-slate-700'
                              }`}
                            >
                              <Icon className="w-4 h-4" />
                            </button>
                          );
                        })}
                      </div>
                    </>
                  )}

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-500">
                        Largura ({Math.round(selectedEl.w)}%)
                      </label>
                      <input
                        type="range"
                        min={15}
                        max={98}
                        value={selectedEl.w}
                        onChange={(e) => updateFreeformElement(selectedEl.id, { w: Number(e.target.value) })}
                        className="w-full accent-amber-600"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-500">
                        Altura ({Math.round(selectedEl.h)}%)
                      </label>
                      <input
                        type="range"
                        min={8}
                        max={95}
                        value={selectedEl.h}
                        onChange={(e) => updateFreeformElement(selectedEl.id, { h: Number(e.target.value) })}
                        className="w-full accent-amber-600"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Shared Background / Image / Speaker Notes */}
          {activeSlide && (
            <div className="pt-3 border-t border-stone-200 space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <label className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-stone-300 text-xs font-semibold text-slate-700 hover:bg-stone-50 cursor-pointer">
                  <ImageIcon className="w-3.5 h-3.5 text-amber-600" />
                  Fundo (Img)
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handleImageUpload(e.target.files?.[0], 'background')}
                  />
                </label>
                <label className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-stone-300 text-xs font-semibold text-slate-700 hover:bg-stone-50 cursor-pointer">
                  <ImageIcon className="w-3.5 h-3.5 text-indigo-600" />
                  Foto no Slide
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handleImageUpload(e.target.files?.[0], 'slideImage')}
                  />
                </label>
              </div>

              {(activeSlide.backgroundImage || activeSlide.imageDataUrl) && (
                <div className="flex items-center gap-2 text-xs">
                  {activeSlide.backgroundImage && (
                    <button
                      type="button"
                      onClick={() => updateActiveSlide({ backgroundImage: undefined })}
                      className="text-rose-600 hover:underline cursor-pointer"
                    >
                      Remover fundo
                    </button>
                  )}
                  {activeSlide.imageDataUrl && (
                    <button
                      type="button"
                      onClick={() => updateActiveSlide({ imageDataUrl: undefined })}
                      className="text-rose-600 hover:underline cursor-pointer"
                    >
                      Remover foto
                    </button>
                  )}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Notas do Orador (Modo Púlpito + PPTX)
                </label>
                <textarea
                  rows={3}
                  value={activeSlide.speakerNotes ?? ''}
                  onChange={(e) => updateActiveSlide({ speakerNotes: e.target.value })}
                  placeholder="O que você quer lembrar de falar enquanto este slide estiver na tela..."
                  className="w-full px-3 py-2 rounded-lg border border-stone-300 text-xs"
                />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
