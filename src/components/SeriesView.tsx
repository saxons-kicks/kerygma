import { useState } from 'react';
import { FolderKanban, Plus, Trash2, BookOpen, ArrowRight } from 'lucide-react';
import type { Series, Sermon } from '../types/models';
import { createId, db, nowIso } from '../db/database';

interface SeriesViewProps {
  seriesList: Series[];
  sermons: Sermon[];
  onOpenSermon: (sermonId: string) => void;
  onCreateSermonInSeries: (seriesId: string) => void;
}

const COLORS = ['#d97706', '#2563eb', '#059669', '#7c3aed', '#e11d48', '#0891b2', '#334155'];

export function SeriesView({ seriesList, sermons, onOpenSermon, onCreateSermonInSeries }: SeriesViewProps) {
  const [creating, setCreating] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [themeTag, setThemeTag] = useState('');
  const [color, setColor] = useState(COLORS[0]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    const ts = nowIso();
    await db.series.add({
      id: createId(),
      title: title.trim(),
      description: description.trim() || undefined,
      themeTag: themeTag.trim() || undefined,
      color,
      createdAt: ts,
      updatedAt: ts,
    });
    setTitle('');
    setDescription('');
    setThemeTag('');
    setCreating(false);
  }

  async function handleDeleteSeries(s: Series) {
    if (!confirm(`Excluir a série "${s.title}"? Os sermões continuarão na sua biblioteca.`)) return;
    const linked = sermons.filter((sr) => sr.seriesId === s.id);
    for (const sr of linked) {
      await db.sermons.update(sr.id, { seriesId: undefined, seriesOrder: undefined });
    }
    await db.series.delete(s.id);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Séries & Coleções</h1>
          <p className="text-sm text-slate-500">
            Agrupe sermões por sequência temática (ex.: Personagens da Cruz, Temas Mensais, Semana de Oração).
          </p>
        </div>
        <button
          type="button"
          onClick={() => setCreating((v) => !v)}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 transition cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Nova Série
        </button>
      </div>

      {creating && (
        <form onSubmit={handleCreate} className="bg-white rounded-2xl border border-stone-200 p-5 shadow-xs space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Nome da Série *</label>
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ex.: Personagens da Cruz"
                className="w-full px-3 py-2 rounded-lg border border-stone-300 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Tema / Tag</label>
              <input
                value={themeTag}
                onChange={(e) => setThemeTag(e.target.value)}
                placeholder="Ex.: Semana Santa, Mordomia, Profecia"
                className="w-full px-3 py-2 rounded-lg border border-stone-300 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Descrição</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Objetivo espiritual ou público-alvo desta série..."
              className="w-full px-3 py-2 rounded-lg border border-stone-300 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          </div>
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-slate-500">Cor:</span>
              {COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  className={`w-6 h-6 rounded-full cursor-pointer transition ${
                    color === c ? 'ring-2 ring-offset-2 ring-slate-900 scale-110' : ''
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setCreating(false)}
                className="px-3.5 py-2 rounded-lg text-sm text-slate-600 hover:bg-stone-100 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg text-sm font-semibold bg-amber-600 text-white hover:bg-amber-700 cursor-pointer"
              >
                Criar Série
              </button>
            </div>
          </div>
        </form>
      )}

      {seriesList.length === 0 ? (
        <div className="bg-white rounded-2xl border border-stone-200 p-10 text-center space-y-3">
          <FolderKanban className="w-10 h-10 text-stone-400 mx-auto" />
          <p className="font-semibold text-slate-800">Nenhuma série cadastrada ainda</p>
          <p className="text-sm text-slate-500 max-w-md mx-auto">
            Crie uma série manualmente ou importe sua pasta `Pregações` para gerar séries automaticamente pelas subpastas.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {seriesList.map((s) => {
            const linked = sermons
              .filter((sr) => sr.seriesId === s.id)
              .sort((a, b) => (a.seriesOrder ?? 999) - (b.seriesOrder ?? 999) || a.title.localeCompare(b.title));

            return (
              <div key={s.id} className="bg-white rounded-2xl border border-stone-200 overflow-hidden shadow-xs flex flex-col">
                <div className="h-2 w-full" style={{ backgroundColor: s.color }} />
                <div className="p-5 flex-1 flex flex-col gap-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="font-bold text-slate-900 text-lg">{s.title}</h3>
                        {s.themeTag && (
                          <span className="text-xs px-2 py-0.5 rounded-full bg-stone-100 text-slate-600 font-medium">
                            {s.themeTag}
                          </span>
                        )}
                      </div>
                      {s.description && <p className="text-xs text-slate-500 mt-1">{s.description}</p>}
                    </div>
                    <button
                      type="button"
                      aria-label={`Excluir série ${s.title}`}
                      onClick={() => handleDeleteSeries(s)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                      title="Excluir série"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  {linked.length === 0 ? (
                    <p className="text-xs text-slate-400 italic py-2">Nenhum sermão vinculado a esta série ainda.</p>
                  ) : (
                    <div className="space-y-1.5">
                      {linked.map((sr, idx) => (
                        <button
                          key={sr.id}
                          type="button"
                          onClick={() => onOpenSermon(sr.id)}
                          className="w-full flex items-center justify-between gap-3 px-3 py-2 rounded-xl bg-stone-50 hover:bg-amber-50 border border-stone-200/70 transition text-left cursor-pointer group"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="text-xs font-bold text-slate-400 w-5">{String(idx + 1).padStart(2, '0')}</span>
                            <BookOpen className="w-4 h-4 text-amber-600 shrink-0" />
                            <div className="min-w-0">
                              <p className="text-sm font-medium text-slate-900 truncate">{sr.title}</p>
                              <p className="text-[11px] text-slate-500">
                                {sr.slides.length} slides {sr.mainScripture ? `• ${sr.mainScripture}` : ''}
                              </p>
                            </div>
                          </div>
                          <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-amber-700 shrink-0" />
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="pt-2 mt-auto border-t border-stone-100 flex items-center justify-between">
                    <span className="text-xs text-slate-500">{linked.length} sermão(ões)</span>
                    <button
                      type="button"
                      onClick={() => onCreateSermonInSeries(s.id)}
                      className="text-xs font-semibold text-amber-700 hover:text-amber-800 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Adicionar sermão nesta série
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
