import { useMemo, useState } from 'react';
import {
  Plus,
  Search,
  Upload,
  BookOpen,
  Clock,
  Layers,
  Mic,
  Trash2,
  Church as ChurchIcon,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
  Presentation,
  X,
} from 'lucide-react';
import type { Church, PreachingLog, Series, Sermon, SermonStatus } from '../types/models';
import { SERMON_TEMPLATES, getThemeById } from '../data/themes';
import { estimateSermonMinutes } from '../services/slideGenerator';
import { normalizeText } from '../services/bibleEngine';

interface LibraryViewProps {
  sermons: Sermon[];
  seriesList: Series[];
  churches: Church[];
  logs: PreachingLog[];
  wordsPerMinute: number;
  onOpenSermon: (sermonId: string) => void;
  onOpenPulpit: (sermonId: string) => void;
  onCreateFromTemplate: (templateId: string, title: string, mainScripture: string, seriesId?: string) => void;
  onDeleteSermon: (sermon: Sermon) => void;
  onOpenImport: () => void;
}

const STATUS_BADGE: Record<SermonStatus, { label: string; cls: string }> = {
  idea: { label: 'Ideia', cls: 'bg-stone-100 text-stone-700 border-stone-200' },
  draft: { label: 'Rascunho', cls: 'bg-amber-50 text-amber-800 border-amber-200' },
  ready: { label: 'Pronto', cls: 'bg-emerald-50 text-emerald-800 border-emerald-200' },
};

export function LibraryView({
  sermons,
  seriesList,
  churches,
  logs,
  wordsPerMinute,
  onOpenSermon,
  onOpenPulpit,
  onCreateFromTemplate,
  onDeleteSermon,
  onOpenImport,
}: LibraryViewProps) {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | SermonStatus>('all');
  const [unpreachedChurchId, setUnpreachedChurchId] = useState<string>('');
  const [showNewModal, setShowNewModal] = useState(false);

  // New sermon modal state
  const [newTitle, setNewTitle] = useState('');
  const [newScripture, setNewScripture] = useState('');
  const [newSeriesId, setNewSeriesId] = useState('');
  const [selectedTemplateId, setSelectedTemplateId] = useState('expository');

  const seriesMap = useMemo(() => new Map(seriesList.map((s) => [s.id, s])), [seriesList]);
  const churchMap = useMemo(() => new Map(churches.map((c) => [c.id, c])), [churches]);

  const logsBySermon = useMemo(() => {
    const map = new Map<string, PreachingLog[]>();
    for (const log of logs) {
      const list = map.get(log.sermonId) ?? [];
      list.push(log);
      map.set(log.sermonId, list);
    }
    for (const list of map.values()) {
      list.sort((a, b) => b.preachedAt.localeCompare(a.preachedAt));
    }
    return map;
  }, [logs]);

  const filteredSermons = useMemo(() => {
    const q = normalizeText(query);
    return [...sermons]
      .filter((s) => {
        if (statusFilter !== 'all' && s.status !== statusFilter) return false;
        if (unpreachedChurchId) {
          const sLogs = logsBySermon.get(s.id) ?? [];
          if (sLogs.some((l) => l.churchId === unpreachedChurchId)) return false;
        }
        if (q) {
          const haystack = normalizeText(
            `${s.title} ${s.subtitle ?? ''} ${s.mainScripture ?? ''} ${s.tags.join(' ')} ${
              s.seriesId ? seriesMap.get(s.seriesId)?.title ?? '' : ''
            }`
          );
          if (!haystack.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }, [sermons, query, statusFilter, unpreachedChurchId, logsBySermon, seriesMap]);

  function handleCreateSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!newTitle.trim()) return;
    onCreateFromTemplate(selectedTemplateId, newTitle.trim(), newScripture.trim(), newSeriesId || undefined);
    setNewTitle('');
    setNewScripture('');
    setNewSeriesId('');
    setShowNewModal(false);
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Biblioteca de Sermões</h1>
          <p className="text-sm text-slate-500">
            {sermons.length} sermão(ões) • {logs.length} pregação(ões) registrada(s) • 100% offline no aparelho
          </p>
        </div>
        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            onClick={onOpenImport}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-stone-300 text-slate-800 text-sm font-semibold hover:bg-stone-50 transition cursor-pointer"
          >
            <Upload className="w-4 h-4 text-indigo-600" />
            Importar (.pptx / Pasta)
          </button>
          <button
            type="button"
            onClick={() => setShowNewModal(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-600 text-white text-sm font-semibold hover:bg-amber-700 shadow-xs transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Novo Sermão
          </button>
        </div>
      </div>

      {/* Filters bar */}
      <div className="bg-white rounded-2xl border border-stone-200 p-4 shadow-xs space-y-3">
        <div className="flex flex-col lg:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar por título, versículo, tag ou série..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-stone-200 bg-stone-50/70 text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          </div>

          {/* Church "Inéditos" filter */}
          <div className="flex items-center gap-2">
            <ChurchIcon className="w-4 h-4 text-amber-600 shrink-0 hidden sm:block" />
            <select
              aria-label="Filtrar sermões inéditos por igreja"
              value={unpreachedChurchId}
              onChange={(e) => setUnpreachedChurchId(e.target.value)}
              className="w-full lg:w-64 px-3 py-2.5 rounded-xl border border-stone-200 bg-stone-50/70 text-sm text-slate-700 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500"
            >
              <option value="">Todas as igrejas (ver tudo)</option>
              {churches.map((c) => (
                <option key={c.id} value={c.id}>
                  Inéditos em: {c.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-1.5 flex-wrap">
            {(['all', 'ready', 'draft', 'idea'] as const).map((st) => {
              const active = statusFilter === st;
              const label = st === 'all' ? 'Todos' : STATUS_BADGE[st].label;
              return (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-3 py-1 rounded-full text-xs font-semibold transition cursor-pointer ${
                    active ? 'bg-slate-900 text-white' : 'bg-stone-100 text-slate-600 hover:bg-stone-200'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>

          {unpreachedChurchId && (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-full">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Mostrando apenas sermões inéditos em {churchMap.get(unpreachedChurchId)?.name}
            </span>
          )}
        </div>
      </div>

      {/* Sermon Cards Grid */}
      {filteredSermons.length === 0 ? (
        <div className="bg-white rounded-2xl border border-stone-200 p-10 text-center space-y-3">
          <BookOpen className="w-10 h-10 text-stone-400 mx-auto" />
          <p className="font-semibold text-slate-800">Nenhum sermão encontrado com esses filtros</p>
          <p className="text-sm text-slate-500">
            Crie um novo sermão a partir de um modelo ou importe seus arquivos `.pptx` / `.docx`.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredSermons.map((s) => {
            const sLogs = logsBySermon.get(s.id) ?? [];
            const lastLog = sLogs[0];
            const lastChurch = lastLog ? churchMap.get(lastLog.churchId) : undefined;
            const series = s.seriesId ? seriesMap.get(s.seriesId) : undefined;
            const theme = getThemeById(s.themeId);
            const estMin = estimateSermonMinutes(s.blocks, wordsPerMinute);
            const statusMeta = STATUS_BADGE[s.status];

            return (
              <div
                key={s.id}
                className="bg-white rounded-2xl border border-stone-200 hover:border-amber-400/80 shadow-xs hover:shadow-md transition flex flex-col overflow-hidden group"
              >
                {/* Theme accent bar */}
                <div
                  className="h-1.5 w-full"
                  style={{ background: `linear-gradient(90deg, ${theme.bgColor}, ${theme.accentColor})` }}
                />

                <div className="p-5 flex-1 flex flex-col gap-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border ${statusMeta.cls}`}>
                        {statusMeta.label}
                      </span>
                      {series && (
                        <span
                          className="text-[11px] font-semibold px-2 py-0.5 rounded-full text-white"
                          style={{ backgroundColor: series.color }}
                        >
                          {series.title}
                        </span>
                      )}
                      {s.versions.length > 1 && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700">
                          <Layers className="w-3 h-3" />
                          {s.versions.length} versões
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteSermon(s);
                      }}
                      className="p-1.5 rounded-lg text-slate-300 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                      title="Excluir sermão"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => onOpenSermon(s.id)}
                    className="text-left space-y-1 cursor-pointer"
                  >
                    <h3 className="font-bold text-slate-900 text-base leading-snug group-hover:text-amber-700 transition line-clamp-2">
                      {s.title}
                    </h3>
                    {s.mainScripture && (
                      <p className="text-xs font-semibold text-amber-700">{s.mainScripture}</p>
                    )}
                  </button>

                  {s.tags.length > 0 && (
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {s.tags.slice(0, 4).map((tag) => (
                        <span key={tag} className="text-[11px] px-2 py-0.5 rounded-md bg-stone-100 text-slate-600">
                          #{tag}
                        </span>
                      ))}
                    </div>
                  )}

                  {/* Stats */}
                  <div className="flex items-center gap-4 text-xs text-slate-500 pt-1">
                    <span className="inline-flex items-center gap-1">
                      <Presentation className="w-3.5 h-3.5" />
                      {s.slides.length} slides
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" />~{estMin} min
                    </span>
                  </div>

                  {/* Preaching history badge */}
                  <div className="mt-auto pt-3 border-t border-stone-100 flex items-center justify-between gap-2">
                    {lastLog ? (
                      <span className="inline-flex items-center gap-1 text-[11px] text-slate-500 truncate">
                        <AlertTriangle className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                        <span className="truncate">
                          Pregado {sLogs.length}× (últ.: {lastChurch?.name ?? 'Igreja'} em {lastLog.preachedAt})
                        </span>
                      </span>
                    ) : (
                      <span className="text-[11px] text-emerald-700 font-medium">Ainda não pregado</span>
                    )}

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onOpenPulpit(s.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 transition cursor-pointer"
                        title="Abrir direto no Modo Púlpito"
                      >
                        <Mic className="w-3.5 h-3.5" />
                        Púlpito
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenSermon(s.id)}
                        className="px-2.5 py-1.5 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 text-xs font-semibold hover:bg-amber-100 transition cursor-pointer"
                      >
                        Abrir
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* New Sermon Modal */}
      {showNewModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateSubmit}
            className="bg-white rounded-2xl border border-stone-200 shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden"
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-stone-200 bg-stone-50">
              <div className="flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-amber-600" />
                <h2 className="text-lg font-bold text-slate-900">Criar Novo Sermão</h2>
              </div>
              <button
                type="button"
                onClick={() => setShowNewModal(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-stone-200 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Título do Sermão *</label>
                <input
                  required
                  autoFocus
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="Ex.: Mordomia Cristã — Fidelidade em Tempos Difíceis"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Texto Bíblico Base</label>
                  <input
                    value={newScripture}
                    onChange={(e) => setNewScripture(e.target.value)}
                    placeholder="Ex.: Malaquias 3:10"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Série (opcional)</label>
                  <select
                    value={newSeriesId}
                    onChange={(e) => setNewSeriesId(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                  >
                    <option value="">Sem série (avulso)</option>
                    {seriesList.map((sr) => (
                      <option key={sr.id} value={sr.id}>
                        {sr.title}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-2">Modelo de Estrutura</label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {SERMON_TEMPLATES.map((tpl) => {
                    const active = selectedTemplateId === tpl.id;
                    return (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => setSelectedTemplateId(tpl.id)}
                        className={`text-left p-3.5 rounded-xl border transition cursor-pointer ${
                          active
                            ? 'border-amber-500 bg-amber-50/70 ring-1 ring-amber-500'
                            : 'border-stone-200 hover:border-stone-300 bg-white'
                        }`}
                      >
                        <p className="font-semibold text-slate-900 text-sm">{tpl.name}</p>
                        <p className="text-xs text-slate-500 mt-1">{tpl.description}</p>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="px-6 py-3.5 border-t border-stone-200 bg-stone-50 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowNewModal(false)}
                className="px-4 py-2 rounded-lg text-sm font-medium text-slate-600 hover:bg-stone-200 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-lg text-sm font-semibold bg-amber-600 text-white hover:bg-amber-700 cursor-pointer"
              >
                Criar e Abrir Editor
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
