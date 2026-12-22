import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Mic,
  Presentation,
  Download,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  BookOpen,
  Layers,
  Clock,
  FileText,
  Sparkles,
  CheckCircle2,
  History,
  BookmarkPlus,
  Loader2,
  ShieldCheck,
  Globe,
  Package,
} from 'lucide-react';
import type {
  BibleDataset,
  BlockType,
  Church,
  PreachingLog,
  ResourceItem,
  Series,
  Sermon,
  SermonBlock,
  SermonStatus,
  SermonVersion,
} from '../types/models';
import { BLOCK_TYPE_META } from '../data/themes';
import { createId, nowIso } from '../db/database';
import { lookupScripture } from '../services/bibleEngine';
import { estimateBlockSeconds, estimateSermonMinutes, syncSlidesFromBlocks } from '../services/slideGenerator';
import {
  exportEditablePptx,
  exportKerygmaBundle,
  exportLockedPdf,
  exportLockedPptx,
  exportStandaloneHtml,
} from '../services/exporters';
import { SlideStudio } from './SlideStudio';

interface SermonWorkspaceProps {
  sermon: Sermon;
  seriesList: Series[];
  churches: Church[];
  logs: PreachingLog[];
  resources: ResourceItem[];
  bible: BibleDataset | null;
  wordsPerMinute: number;
  onBack: () => void;
  onUpdateSermon: (patch: Partial<Sermon>) => void;
  onOpenPulpit: () => void;
  onOpenFullscreen: () => void;
  onQuickLogPreaching: (sermon: Sermon) => void;
}

type WorkspaceTab = 'blocks' | 'slides' | 'versions' | 'export';

export function SermonWorkspace({
  sermon,
  seriesList,
  churches,
  logs,
  resources,
  bible,
  wordsPerMinute,
  onBack,
  onUpdateSermon,
  onOpenPulpit,
  onOpenFullscreen,
  onQuickLogPreaching,
}: SermonWorkspaceProps) {
  const [tab, setTab] = useState<WorkspaceTab>('blocks');
  const [tagInput, setTagInput] = useState('');
  const [exportBusy, setExportBusy] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [showResourcePicker, setShowResourcePicker] = useState(false);

  // Version save form
  const [versionLabel, setVersionLabel] = useState('');
  const [versionNotes, setVersionNotes] = useState('');

  const churchMap = useMemo(() => new Map(churches.map((c) => [c.id, c])), [churches]);
  const sermonLogs = useMemo(
    () => logs.filter((l) => l.sermonId === sermon.id).sort((a, b) => b.preachedAt.localeCompare(a.preachedAt)),
    [logs, sermon.id]
  );

  const estimatedMin = estimateSermonMinutes(sermon.blocks, wordsPerMinute);
  const sortedBlocks = useMemo(() => [...sermon.blocks].sort((a, b) => a.order - b.order), [sermon.blocks]);

  function notify(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 3200);
  }

  function updateBlocks(nextBlocks: SermonBlock[], autoSyncSlides = true) {
    const ordered = nextBlocks.map((b, idx) => ({ ...b, order: idx }));
    const nextSermon: Sermon = { ...sermon, blocks: ordered };
    if (autoSyncSlides) {
      onUpdateSermon({
        blocks: ordered,
        slides: syncSlidesFromBlocks(nextSermon),
      });
    } else {
      onUpdateSermon({ blocks: ordered });
    }
  }

  function handleAddBlock(type: BlockType) {
    const meta = BLOCK_TYPE_META[type];
    const newBlock: SermonBlock = {
      id: createId(),
      type,
      title: meta.shortLabel,
      content: '',
      generateSlide: meta.defaultSlide,
      order: sortedBlocks.length,
    };
    updateBlocks([...sortedBlocks, newBlock]);
  }

  function handleUpdateBlock(blockId: string, patch: Partial<SermonBlock>) {
    const next = sortedBlocks.map((b) => (b.id === blockId ? { ...b, ...patch } : b));
    updateBlocks(next);
  }

  function handleMoveBlock(idx: number, dir: -1 | 1) {
    const target = idx + dir;
    if (target < 0 || target >= sortedBlocks.length) return;
    const next = [...sortedBlocks];
    const [item] = next.splice(idx, 1);
    next.splice(target, 0, item);
    updateBlocks(next);
  }

  function handleDeleteBlock(blockId: string) {
    const next = sortedBlocks.filter((b) => b.id !== blockId);
    updateBlocks(next);
  }

  function handleLookupVerseForBlock(block: SermonBlock) {
    if (!bible) {
      notify('Bíblia offline ainda carregando...');
      return;
    }
    const query = block.reference?.trim() || block.title.trim();
    if (!query) {
      notify('Digite uma referência como "Ml 3:10" ou "Rm 8:28" no campo Referência.');
      return;
    }
    const res = lookupScripture(bible, query);
    if (!res) {
      notify(`Referência "${query}" não encontrada na Bíblia ${bible.abbrev}.`);
      return;
    }
    handleUpdateBlock(block.id, {
      reference: res.referenceLabel,
      content: res.combinedText,
      title: block.title === 'Versículo' || !block.title ? res.referenceLabel : block.title,
    });
    notify(`${res.referenceLabel} (${bible.abbrev}) inserido no bloco e no slide!`);
  }

  function handleInsertResource(res: ResourceItem) {
    const blockType: BlockType = res.type === 'quote' ? 'quote' : res.type === 'illustration' ? 'illustration' : 'note';
    const newBlock: SermonBlock = {
      id: createId(),
      type: blockType,
      title: res.title,
      content: res.content,
      author: res.source,
      generateSlide: res.type === 'quote',
      order: sortedBlocks.length,
    };
    updateBlocks([...sortedBlocks, newBlock]);
    setShowResourcePicker(false);
    notify(`"${res.title}" inserido no esboço!`);
  }

  function handleAddTag() {
    const clean = tagInput.trim();
    if (!clean || sermon.tags.includes(clean)) return;
    onUpdateSermon({ tags: [...sermon.tags, clean] });
    setTagInput('');
  }

  function handleSaveVersion(e: React.FormEvent) {
    e.preventDefault();
    const label = versionLabel.trim() || `v${sermon.versions.length + 1} (${new Date().toLocaleDateString('pt-BR')})`;
    const version: SermonVersion = {
      id: createId(),
      label,
      notes: versionNotes.trim() || undefined,
      createdAt: nowIso(),
      themeId: sermon.themeId,
      blocksSnapshot: structuredClone(sermon.blocks),
      slidesSnapshot: structuredClone(sermon.slides),
    };
    onUpdateSermon({
      versions: [version, ...sermon.versions],
      activeVersionLabel: label,
    });
    setVersionLabel('');
    setVersionNotes('');
    notify(`Versão "${label}" salva!`);
  }

  function handleRestoreVersion(v: SermonVersion) {
    if (!confirm(`Restaurar a versão "${v.label}"? O estado atual será guardado como backup automático.`)) return;
    const autoBackup: SermonVersion = {
      id: createId(),
      label: `Auto-backup antes de "${v.label}"`,
      createdAt: nowIso(),
      themeId: sermon.themeId,
      blocksSnapshot: structuredClone(sermon.blocks),
      slidesSnapshot: structuredClone(sermon.slides),
    };
    onUpdateSermon({
      themeId: v.themeId,
      blocks: structuredClone(v.blocksSnapshot),
      slides: v.slidesSnapshot.length > 0 ? structuredClone(v.slidesSnapshot) : syncSlidesFromBlocks({ ...sermon, blocks: v.blocksSnapshot }),
      versions: [autoBackup, ...sermon.versions],
      activeVersionLabel: v.label,
    });
    notify(`Versão "${v.label}" restaurada!`);
  }

  async function runExport(kind: 'locked_pptx' | 'editable_pptx' | 'pdf' | 'html' | 'kerygma') {
    setExportBusy(kind);
    try {
      if (kind === 'locked_pptx') {
        await exportLockedPptx(sermon);
        notify('PPTX Travado (1080p PNG) baixado — 100% imune a quebra de fonte!');
      } else if (kind === 'editable_pptx') {
        await exportEditablePptx(sermon);
        notify('PPTX Editável baixado!');
      } else if (kind === 'pdf') {
        await exportLockedPdf(sermon);
        notify('PDF 16:9 Travado baixado!');
      } else if (kind === 'html') {
        await exportStandaloneHtml(sermon);
        notify('Apresentação HTML 100% offline baixada!');
      } else {
        const seriesTitle = seriesList.find((s) => s.id === sermon.seriesId)?.title;
        exportKerygmaBundle(sermon, seriesTitle);
        notify('Pacote .kerygma baixado — pronto para enviar ao celular ou a um irmão!');
      }
    } catch (err) {
      notify(`Erro ao exportar: ${err instanceof Error ? err.message : 'falha desconhecida'}`);
    } finally {
      setExportBusy(null);
    }
  }

  return (
    <div className="space-y-5">
      {toast && (
        <div className="fixed bottom-20 md:bottom-6 right-4 z-50 bg-slate-900 text-white px-4 py-3 rounded-xl shadow-xl text-sm font-medium flex items-center gap-2 border border-slate-700">
          <CheckCircle2 className="w-4 h-4 text-amber-400 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {/* Top Action Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="p-2 rounded-xl bg-white border border-stone-200 text-slate-700 hover:bg-stone-100 transition cursor-pointer shrink-0"
            title="Voltar para Biblioteca"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="min-w-0">
            <input
              value={sermon.title}
              onChange={(e) => {
                const title = e.target.value;
                onUpdateSermon({
                  title,
                  slides: sermon.slides.map((sl, i) =>
                    i === 0 && sl.layout === 'cover' ? { ...sl, title } : sl
                  ),
                });
              }}
              className="text-xl sm:text-2xl font-bold text-slate-900 bg-transparent border-b border-transparent hover:border-stone-300 focus:border-amber-500 focus:outline-none w-full truncate"
              placeholder="Título do sermão"
            />
            <div className="flex items-center gap-3 text-xs text-slate-500 mt-0.5 flex-wrap">
              <span className="inline-flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-amber-600" />
                Estimado: <strong>~{estimatedMin} min</strong> (meta: {sermon.targetDurationMin} min)
              </span>
              <span>•</span>
              <span>{sermon.slides.length} slides</span>
              {sermon.activeVersionLabel && (
                <>
                  <span>•</span>
                  <span className="text-indigo-700 font-medium">{sermon.activeVersionLabel}</span>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={onOpenFullscreen}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-stone-300 text-slate-800 text-xs sm:text-sm font-semibold hover:bg-stone-50 transition cursor-pointer"
          >
            <Presentation className="w-4 h-4 text-indigo-600" />
            Tela Cheia
          </button>
          <button
            type="button"
            onClick={onOpenPulpit}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 text-white text-xs sm:text-sm font-semibold hover:bg-slate-800 transition cursor-pointer"
          >
            <Mic className="w-4 h-4 text-amber-400" />
            Modo Púlpito
          </button>
          <button
            type="button"
            onClick={() => setTab('export')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-600 text-white text-xs sm:text-sm font-semibold hover:bg-amber-700 transition cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Exportar
          </button>
        </div>
      </div>

      {/* Metadata compact bar */}
      <div className="bg-white rounded-2xl border border-stone-200 p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div>
          <label className="block text-[11px] font-semibold text-slate-500 mb-1">Texto Bíblico Base</label>
          <input
            value={sermon.mainScripture ?? ''}
            onChange={(e) => {
              const mainScripture = e.target.value;
              onUpdateSermon({
                mainScripture,
                slides: sermon.slides.map((sl, i) =>
                  i === 0 && sl.layout === 'cover' ? { ...sl, subtitle: mainScripture } : sl
                ),
              });
            }}
            placeholder="Ex.: Malaquias 3:10"
            className="w-full px-3 py-1.5 rounded-lg border border-stone-200 text-sm"
          />
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-slate-500 mb-1">Status</label>
          <select
            value={sermon.status}
            onChange={(e) => onUpdateSermon({ status: e.target.value as SermonStatus })}
            className="w-full px-3 py-1.5 rounded-lg border border-stone-200 text-sm bg-white"
          >
            <option value="idea">Ideia</option>
            <option value="draft">Rascunho</option>
            <option value="ready">Pronto para pregar</option>
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-slate-500 mb-1">Série</label>
          <select
            value={sermon.seriesId ?? ''}
            onChange={(e) => onUpdateSermon({ seriesId: e.target.value || undefined })}
            className="w-full px-3 py-1.5 rounded-lg border border-stone-200 text-sm bg-white"
          >
            <option value="">Sem série</option>
            {seriesList.map((sr) => (
              <option key={sr.id} value={sr.id}>
                {sr.title}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-slate-500 mb-1">Meta de Duração (min)</label>
          <input
            type="number"
            min={5}
            max={120}
            value={sermon.targetDurationMin}
            onChange={(e) => onUpdateSermon({ targetDurationMin: Math.max(5, Number(e.target.value) || 30) })}
            className="w-full px-3 py-1.5 rounded-lg border border-stone-200 text-sm"
          />
        </div>

        {/* Tags row */}
        <div className="sm:col-span-2 lg:col-span-4 flex items-center gap-2 flex-wrap pt-1 border-t border-stone-100">
          <span className="text-[11px] font-semibold text-slate-500">Temas:</span>
          {sermon.tags.map((tg) => (
            <span
              key={tg}
              className="inline-flex items-center gap-1 text-xs px-2.5 py-0.5 rounded-full bg-stone-100 text-slate-700"
            >
              #{tg}
              <button
                type="button"
                aria-label={`Remover tag ${tg}`}
                onClick={() => onUpdateSermon({ tags: sermon.tags.filter((x) => x !== tg) })}
                className="text-slate-400 hover:text-rose-600 cursor-pointer"
              >
                ×
              </button>
            </span>
          ))}
          <input
            value={tagInput}
            onChange={(e) => setTagInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleAddTag();
              }
            }}
            placeholder="+ tag (Enter)"
            className="px-2.5 py-0.5 text-xs rounded-full border border-stone-200 w-32 focus:outline-none focus:ring-1 focus:ring-amber-500"
          />
        </div>
      </div>

      {/* Workspace Tabs */}
      <div className="flex items-center gap-1.5 border-b border-stone-200 overflow-x-auto pb-px">
        {[
          { id: 'blocks' as const, label: `Esboço em Blocos (${sortedBlocks.length})`, icon: FileText },
          { id: 'slides' as const, label: `Estúdio de Slides (${sermon.slides.length})`, icon: Presentation },
          { id: 'versions' as const, label: `Versões (${sermon.versions.length})`, icon: Layers },
          { id: 'export' as const, label: `Exportar & Histórico (${sermonLogs.length})`, icon: Download },
        ].map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold border-b-2 transition whitespace-nowrap cursor-pointer ${
                active
                  ? 'border-amber-600 text-amber-800 bg-amber-50/40 rounded-t-xl'
                  : 'border-transparent text-slate-500 hover:text-slate-900'
              }`}
            >
              <Icon className="w-4 h-4" />
              {item.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: BLOCK EDITOR */}
      {tab === 'blocks' && (
        <div className="space-y-4">
          <div className="space-y-3">
            {sortedBlocks.map((block, idx) => {
              const meta = BLOCK_TYPE_META[block.type];
              const blockMins = Math.max(0.5, Math.round((estimateBlockSeconds(block, wordsPerMinute) / 60) * 10) / 10);

              return (
                <div key={block.id} className="bg-white rounded-2xl border border-stone-200 p-4 shadow-xs space-y-3">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-bold text-slate-400">#{idx + 1}</span>
                      <select
                        value={block.type}
                        onChange={(e) => handleUpdateBlock(block.id, { type: e.target.value as BlockType })}
                        className={`text-xs font-semibold px-2.5 py-1 rounded-full border cursor-pointer ${meta.colorClass}`}
                      >
                        {(Object.keys(BLOCK_TYPE_META) as BlockType[]).map((bt) => (
                          <option key={bt} value={bt}>
                            {BLOCK_TYPE_META[bt].label}
                          </option>
                        ))}
                      </select>
                      <span className="text-[11px] text-slate-400">~{blockMins} min</span>
                    </div>

                    <div className="flex items-center gap-2">
                      <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 cursor-pointer select-none bg-stone-50 px-2.5 py-1 rounded-lg border border-stone-200">
                        <input
                          type="checkbox"
                          checked={block.generateSlide}
                          onChange={(e) => handleUpdateBlock(block.id, { generateSlide: e.target.checked })}
                          className="accent-amber-600"
                        />
                        Vira Slide
                      </label>
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => handleMoveBlock(idx, -1)}
                        className="p-1.5 rounded-lg text-slate-400 hover:bg-stone-100 disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowUp className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === sortedBlocks.length - 1}
                        onClick={() => handleMoveBlock(idx, 1)}
                        className="p-1.5 rounded-lg text-slate-400 hover:bg-stone-100 disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowDown className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Excluir bloco ${block.title}`}
                        onClick={() => handleDeleteBlock(block.id)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    <input
                      value={block.title}
                      onChange={(e) => handleUpdateBlock(block.id, { title: e.target.value })}
                      placeholder="Título do bloco..."
                      className="px-3 py-2 rounded-xl border border-stone-200 text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
                    />

                    {block.type === 'verse' && (
                      <div className="flex items-center gap-2">
                        <input
                          value={block.reference ?? ''}
                          onChange={(e) => handleUpdateBlock(block.id, { reference: e.target.value })}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleLookupVerseForBlock(block);
                            }
                          }}
                          placeholder="Referência (ex.: Ml 3:10, Rm 8:28-30)"
                          className="flex-1 px-3 py-2 rounded-xl border border-amber-300 bg-amber-50/40 text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                        />
                        <button
                          type="button"
                          onClick={() => handleLookupVerseForBlock(block)}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-600 text-white text-xs font-semibold hover:bg-amber-700 transition cursor-pointer shrink-0"
                        >
                          <BookOpen className="w-3.5 h-3.5" />
                          Buscar Bíblia
                        </button>
                      </div>
                    )}

                    {block.type === 'quote' && (
                      <input
                        value={block.author ?? ''}
                        onChange={(e) => handleUpdateBlock(block.id, { author: e.target.value })}
                        placeholder="Autor / Obra (ex.: Ellen G. White, Caminho a Cristo)"
                        className="px-3 py-2 rounded-xl border border-stone-200 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
                      />
                    )}
                  </div>

                  <textarea
                    rows={block.type === 'note' ? 2 : 3}
                    value={block.content}
                    onChange={(e) => handleUpdateBlock(block.id, { content: e.target.value })}
                    placeholder={meta.placeholder}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 text-sm text-slate-700 leading-relaxed focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>
              );
            })}
          </div>

          {/* Add Block Bar */}
          <div className="bg-white rounded-2xl border border-dashed border-stone-300 p-4 space-y-3">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <span className="text-xs font-bold text-slate-600 uppercase tracking-wider">Adicionar Bloco ao Esboço</span>
              <button
                type="button"
                onClick={() => setShowResourcePicker((v) => !v)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-700 hover:underline cursor-pointer"
              >
                <BookmarkPlus className="w-4 h-4" />
                Inserir do Banco de Citações/Ilustrações ({resources.length})
              </button>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              {(Object.keys(BLOCK_TYPE_META) as BlockType[]).map((bt) => (
                <button
                  key={bt}
                  type="button"
                  onClick={() => handleAddBlock(bt)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-stone-100 hover:bg-amber-100 text-slate-800 text-xs font-semibold transition cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  {BLOCK_TYPE_META[bt].shortLabel}
                </button>
              ))}
            </div>

            {showResourcePicker && (
              <div className="pt-3 border-t border-stone-200 space-y-2">
                {resources.length === 0 ? (
                  <p className="text-xs text-slate-500">Nenhuma citação ou ilustração cadastrada no Banco de Recursos ainda.</p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2 max-h-56 overflow-y-auto">
                    {resources.map((r) => (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => handleInsertResource(r)}
                        className="text-left p-3 rounded-xl border border-stone-200 hover:border-amber-400 hover:bg-amber-50/40 transition cursor-pointer"
                      >
                        <p className="text-xs font-bold text-slate-900">{r.title}</p>
                        <p className="text-[11px] text-slate-500 line-clamp-2 mt-0.5">{r.content}</p>
                        {r.source && <p className="text-[10px] text-amber-700 mt-1">— {r.source}</p>}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: SLIDE STUDIO */}
      {tab === 'slides' && <SlideStudio sermon={sermon} onUpdateSermon={onUpdateSermon} />}

      {/* TAB 3: VERSIONS */}
      {tab === 'versions' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <form
            onSubmit={handleSaveVersion}
            className="lg:col-span-5 bg-white rounded-2xl border border-stone-200 p-5 space-y-4 h-fit"
          >
            <div className="flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-amber-600" />
              <h3 className="font-bold text-slate-900">Salvar Nova Versão / Adaptação</h3>
            </div>
            <p className="text-xs text-slate-500">
              Em vez de criar 5 arquivos separados (`versão 2, 3, 4`), salve adaptações nomeadas aqui dentro — por exemplo, uma versão enxuta para Culto Jovem e outra completa para o Culto Divino.
            </p>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Nome da Versão</label>
              <input
                value={versionLabel}
                onChange={(e) => setVersionLabel(e.target.value)}
                placeholder="Ex.: Culto Jovem 20min / Revisão Sábado"
                className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">O que mudou?</label>
              <textarea
                rows={3}
                value={versionNotes}
                onChange={(e) => setVersionNotes(e.target.value)}
                placeholder="Ex.: Cortei 2 ilustrações, deixei foco maior em jovens..."
                className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm"
              />
            </div>
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-amber-600 text-white text-sm font-semibold hover:bg-amber-700 transition cursor-pointer"
            >
              Salvar Snapshot Agora
            </button>
          </form>

          <div className="lg:col-span-7 bg-white rounded-2xl border border-stone-200 p-5 space-y-3">
            <h3 className="font-bold text-slate-900">Histórico de Versões ({sermon.versions.length})</h3>
            {sermon.versions.length === 0 ? (
              <p className="text-sm text-slate-500 py-4">Nenhuma versão salva ainda.</p>
            ) : (
              <div className="divide-y divide-stone-200">
                {sermon.versions.map((v) => (
                  <div key={v.id} className="py-3.5 flex items-start justify-between gap-3">
                    <div>
                      <p className="font-semibold text-slate-900 text-sm">{v.label}</p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {new Date(v.createdAt).toLocaleString('pt-BR')} • {v.blocksSnapshot.length} blocos •{' '}
                        {v.slidesSnapshot.length} slides
                      </p>
                      {v.notes && <p className="text-xs text-slate-600 mt-1">{v.notes}</p>}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRestoreVersion(v)}
                      className="px-3 py-1.5 rounded-lg border border-stone-300 text-xs font-semibold text-slate-700 hover:bg-stone-100 shrink-0 cursor-pointer"
                    >
                      Restaurar
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: EXPORT & PREACHING HISTORY */}
      {tab === 'export' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Exports */}
          <div className="lg:col-span-7 bg-white rounded-2xl border border-stone-200 p-5 space-y-4">
            <div>
              <h3 className="font-bold text-slate-900 text-lg">Exportações à Prova de Falhas</h3>
              <p className="text-xs text-slate-500">
                Escolha o formato ideal para levar à sonoplastia da igreja ou transferir para o celular.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                disabled={exportBusy !== null}
                onClick={() => runExport('locked_pptx')}
                className="text-left p-4 rounded-xl border-2 border-amber-500 bg-amber-50/50 hover:bg-amber-50 transition cursor-pointer space-y-1.5"
              >
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 font-bold text-slate-900 text-sm">
                    <ShieldCheck className="w-4 h-4 text-amber-600" />
                    PPTX Travado (1080p)
                  </span>
                  {exportBusy === 'locked_pptx' && <Loader2 className="w-4 h-4 animate-spin text-amber-600" />}
                </div>
                <p className="text-xs text-slate-600">
                  <strong>Recomendado para a igreja:</strong> cada slide vira PNG nítido + notas do orador. Impossível quebrar fonte no PowerPoint!
                </p>
              </button>

              <button
                type="button"
                disabled={exportBusy !== null}
                onClick={() => runExport('pdf')}
                className="text-left p-4 rounded-xl border border-stone-200 hover:border-amber-400 hover:bg-stone-50 transition cursor-pointer space-y-1.5"
              >
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 font-bold text-slate-900 text-sm">
                    <FileText className="w-4 h-4 text-rose-600" />
                    PDF 16:9 Travado
                  </span>
                  {exportBusy === 'pdf' && <Loader2 className="w-4 h-4 animate-spin text-rose-600" />}
                </div>
                <p className="text-xs text-slate-600">
                  Abre idêntico em qualquer PC, tablet ou projetor, sem depender do Office instalado.
                </p>
              </button>

              <button
                type="button"
                disabled={exportBusy !== null}
                onClick={() => runExport('editable_pptx')}
                className="text-left p-4 rounded-xl border border-stone-200 hover:border-amber-400 hover:bg-stone-50 transition cursor-pointer space-y-1.5"
              >
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 font-bold text-slate-900 text-sm">
                    <Presentation className="w-4 h-4 text-indigo-600" />
                    PPTX Editável
                  </span>
                  {exportBusy === 'editable_pptx' && <Loader2 className="w-4 h-4 animate-spin text-indigo-600" />}
                </div>
                <p className="text-xs text-slate-600">
                  PowerPoint com textos editáveis, fontes padrão seguras (Arial/Georgia) e notas do orador.
                </p>
              </button>

              <button
                type="button"
                disabled={exportBusy !== null}
                onClick={() => runExport('html')}
                className="text-left p-4 rounded-xl border border-stone-200 hover:border-amber-400 hover:bg-stone-50 transition cursor-pointer space-y-1.5"
              >
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 font-bold text-slate-900 text-sm">
                    <Globe className="w-4 h-4 text-emerald-600" />
                    HTML Único Offline
                  </span>
                  {exportBusy === 'html' && <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />}
                </div>
                <p className="text-xs text-slate-600">
                  Plano B definitivo: 1 arquivo que abre em tela cheia em qualquer navegador, mesmo sem PowerPoint nem internet.
                </p>
              </button>
            </div>

            <div className="pt-3 border-t border-stone-200">
              <button
                type="button"
                onClick={() => runExport('kerygma')}
                className="w-full flex items-center justify-between p-4 rounded-xl bg-slate-900 text-white hover:bg-slate-800 transition cursor-pointer"
              >
                <div className="flex items-center gap-3 text-left">
                  <Package className="w-5 h-5 text-amber-400 shrink-0" />
                  <div>
                    <p className="font-semibold text-sm">Exportar Pacote Portátil (.kerygma)</p>
                    <p className="text-xs text-slate-300">
                      Envie pelo WhatsApp/OneDrive para abrir no celular ou compartilhar este sermão com outro irmão.
                    </p>
                  </div>
                </div>
                <Download className="w-4 h-4 text-amber-400 shrink-0" />
              </button>
            </div>
          </div>

          {/* Preaching history for this sermon */}
          <div className="lg:col-span-5 bg-white rounded-2xl border border-stone-200 p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <History className="w-5 h-5 text-amber-600" />
                <h3 className="font-bold text-slate-900">Onde Já Preguei</h3>
              </div>
              <button
                type="button"
                onClick={() => onQuickLogPreaching(sermon)}
                className="px-3 py-1.5 rounded-lg bg-amber-600 text-white text-xs font-semibold hover:bg-amber-700 cursor-pointer"
              >
                + Registrar Pregação
              </button>
            </div>

            {sermonLogs.length === 0 ? (
              <p className="text-sm text-slate-500 py-4">
                Este sermão ainda é inédito em todas as igrejas cadastradas.
              </p>
            ) : (
              <div className="space-y-2.5">
                {sermonLogs.map((log) => (
                  <div key={log.id} className="p-3 rounded-xl bg-stone-50 border border-stone-200 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-semibold text-slate-900 text-sm">
                        {churchMap.get(log.churchId)?.name ?? 'Igreja removida'}
                      </p>
                      <span className="text-xs font-medium text-amber-700">{log.preachedAt}</span>
                    </div>
                    <p className="text-xs text-slate-500">
                      {log.occasion}
                      {log.durationMinutes ? ` • ${log.durationMinutes} min` : ''}
                      {log.versionLabel ? ` • ${log.versionLabel}` : ''}
                    </p>
                    {log.postNotes && <p className="text-xs text-slate-700 pt-1 italic">“{log.postNotes}”</p>}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
