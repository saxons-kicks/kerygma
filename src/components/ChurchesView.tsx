import { useMemo, useState } from 'react';
import {
  Church as ChurchIcon,
  Plus,
  Trash2,
  Calendar,
  MapPin,
  CheckCircle2,
  AlertTriangle,
  History,
  BookOpen,
} from 'lucide-react';
import type { Church, ChurchPresetContext, PreachingLog, Sermon } from '../types/models';
import { createId, db, nowIso } from '../db/database';

interface ChurchesViewProps {
  churches: Church[];
  sermons: Sermon[];
  logs: PreachingLog[];
  onOpenSermon: (sermonId: string) => void;
  onOpenLogModal: (churchId?: string) => void;
}

export function ChurchesView({ churches, sermons, logs, onOpenSermon, onOpenLogModal }: ChurchesViewProps) {
  const [selectedChurchId, setSelectedChurchId] = useState<string>(churches[0]?.id ?? '');
  const [creating, setCreating] = useState(false);

  // Create form
  const [name, setName] = useState('');
  const [city, setCity] = useState('');
  const [district, setDistrict] = useState('');
  const [audienceProfile, setAudienceProfile] = useState('');
  const [notes, setNotes] = useState('');
  const [presetContext, setPresetContext] = useState<ChurchPresetContext>('iasd');

  const activeChurch = churches.find((c) => c.id === selectedChurchId) ?? churches[0] ?? null;

  const sermonMap = useMemo(() => new Map(sermons.map((s) => [s.id, s])), [sermons]);

  const churchLogs = useMemo(() => {
    if (!activeChurch) return [];
    return logs
      .filter((l) => l.churchId === activeChurch.id)
      .sort((a, b) => b.preachedAt.localeCompare(a.preachedAt));
  }, [logs, activeChurch]);

  const preachedSermonIds = useMemo(() => new Set(churchLogs.map((l) => l.sermonId)), [churchLogs]);
  const unpublishedSermons = useMemo(
    () => sermons.filter((s) => !preachedSermonIds.has(s.id)).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    [sermons, preachedSermonIds]
  );

  async function handleCreateChurch(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    const ts = nowIso();
    const id = createId();
    await db.churches.add({
      id,
      name: name.trim(),
      city: city.trim() || undefined,
      district: district.trim() || undefined,
      audienceProfile: audienceProfile.trim() || undefined,
      notes: notes.trim() || undefined,
      presetContext,
      createdAt: ts,
      updatedAt: ts,
    });
    setSelectedChurchId(id);
    setName('');
    setCity('');
    setDistrict('');
    setAudienceProfile('');
    setNotes('');
    setCreating(false);
  }

  async function handleDeleteChurch(c: Church) {
    if (!confirm(`Excluir a igreja "${c.name}" e seus registros de pregação?`)) return;
    await db.preachingLogs.where('churchId').equals(c.id).delete();
    await db.churches.delete(c.id);
    if (selectedChurchId === c.id) setSelectedChurchId('');
  }

  async function handleDeleteLog(logId: string) {
    if (!confirm('Remover este registro de pregação?')) return;
    await db.preachingLogs.delete(logId);
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Igrejas & Histórico de Pregações</h1>
          <p className="text-sm text-slate-500">
            Saiba exatamente onde você já pregou cada sermão e veja na hora quais sermões são inéditos em cada igreja.
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => onOpenLogModal(activeChurch?.id)}
            disabled={sermons.length === 0}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-600 text-white text-sm font-semibold hover:bg-amber-700 disabled:opacity-50 transition cursor-pointer"
          >
            <Calendar className="w-4 h-4" />
            Registrar Pregação
          </button>
          <button
            type="button"
            onClick={() => setCreating((v) => !v)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Nova Igreja
          </button>
        </div>
      </div>

      {/* Create Church Form */}
      {creating && (
        <form onSubmit={handleCreateChurch} className="bg-white rounded-2xl border border-stone-200 p-5 shadow-xs space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Nome da Igreja / Local *</label>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ex.: IASD Jardim Europa"
                className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Cidade</label>
              <input
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Ex.: São Paulo"
                className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Distrito / Região</label>
              <input
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
                placeholder="Ex.: Distrito Central"
                className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Perfil do Público</label>
              <input
                value={audienceProfile}
                onChange={(e) => setAudienceProfile(e.target.value)}
                placeholder="Ex.: Maioria jovens, culto dinâmico de 25 min"
                className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Contexto / Padrão de Cultos</label>
              <select
                value={presetContext}
                onChange={(e) => setPresetContext(e.target.value as ChurchPresetContext)}
                className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm bg-white"
              >
                <option value="iasd">Adventista (Culto Divino, JA, Pôr do Sol, Quarta)</option>
                <option value="general">Cristão Geral</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Notas sobre Sonoplastia / Mídia / Acesso</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ex.: Projetor 16:9, PC usa PowerPoint antigo — levar PPTX Travado ou PDF."
              className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm"
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setCreating(false)}
              className="px-4 py-2 rounded-lg text-sm text-slate-600 hover:bg-stone-100 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-lg text-sm font-semibold bg-amber-600 text-white hover:bg-amber-700 cursor-pointer"
            >
              Salvar Igreja
            </button>
          </div>
        </form>
      )}

      {/* Main Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Churches List */}
        <div className="lg:col-span-4 space-y-2.5">
          {churches.length === 0 ? (
            <div className="bg-white rounded-2xl border border-stone-200 p-8 text-center space-y-2">
              <ChurchIcon className="w-9 h-9 text-stone-400 mx-auto" />
              <p className="font-semibold text-slate-800 text-sm">Nenhuma igreja cadastrada</p>
              <p className="text-xs text-slate-500">Cadastre as igrejas onde você costuma pregar.</p>
            </div>
          ) : (
            churches.map((c) => {
              const count = logs.filter((l) => l.churchId === c.id).length;
              const active = activeChurch?.id === c.id;
              return (
                <div
                  key={c.id}
                  onClick={() => setSelectedChurchId(c.id)}
                  className={`p-4 rounded-2xl border transition cursor-pointer ${
                    active
                      ? 'bg-amber-50/70 border-amber-500 ring-1 ring-amber-500'
                      : 'bg-white border-stone-200 hover:border-stone-300'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-bold text-slate-900 text-sm">{c.name}</h3>
                      {(c.city || c.district) && (
                        <p className="text-xs text-slate-500 inline-flex items-center gap-1 mt-0.5">
                          <MapPin className="w-3 h-3" />
                          {[c.city, c.district].filter(Boolean).join(' • ')}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      aria-label={`Excluir igreja ${c.name}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteChurch(c);
                      }}
                      className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="mt-2.5 flex items-center gap-2 text-[11px] font-medium">
                    <span className="px-2 py-0.5 rounded-full bg-stone-100 text-slate-700">{count} pregação(ões)</span>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700">
                      {Math.max(0, sermons.length - new Set(logs.filter((l) => l.churchId === c.id).map((l) => l.sermonId)).size)}{' '}
                      inéditos
                    </span>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Selected Church Detail */}
        <div className="lg:col-span-8 space-y-5">
          {activeChurch && (
            <>
              <div className="bg-white rounded-2xl border border-stone-200 p-5 space-y-2">
                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <h2 className="text-lg font-bold text-slate-900">{activeChurch.name}</h2>
                  <button
                    type="button"
                    onClick={() => onOpenLogModal(activeChurch.id)}
                    className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-amber-100 text-amber-900 hover:bg-amber-200 cursor-pointer"
                  >
                    + Registrar pregação aqui
                  </button>
                </div>
                {activeChurch.audienceProfile && (
                  <p className="text-xs text-slate-600">
                    <strong>Público:</strong> {activeChurch.audienceProfile}
                  </p>
                )}
                {activeChurch.notes && (
                  <p className="text-xs text-slate-600">
                    <strong>Mídia / Notas:</strong> {activeChurch.notes}
                  </p>
                )}
              </div>

              {/* Already Preached Here */}
              <div className="bg-white rounded-2xl border border-stone-200 p-5 space-y-3">
                <div className="flex items-center gap-2">
                  <History className="w-4 h-4 text-amber-600" />
                  <h3 className="font-bold text-slate-900 text-sm">
                    Já pregados nesta igreja ({churchLogs.length})
                  </h3>
                </div>
                {churchLogs.length === 0 ? (
                  <p className="text-xs text-slate-500">Nenhuma pregação registrada aqui ainda.</p>
                ) : (
                  <div className="divide-y divide-stone-100">
                    {churchLogs.map((log) => {
                      const sermon = sermonMap.get(log.sermonId);
                      return (
                        <div key={log.id} className="py-3 flex items-start justify-between gap-3">
                          <div className="space-y-0.5">
                            <div className="flex items-center gap-2 flex-wrap">
                              <AlertTriangle className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                              {sermon ? (
                                <button
                                  type="button"
                                  onClick={() => onOpenSermon(sermon.id)}
                                  className="font-semibold text-sm text-slate-900 hover:text-amber-700 cursor-pointer text-left"
                                >
                                  {sermon.title}
                                </button>
                              ) : (
                                <span className="font-semibold text-sm text-slate-700">{log.sermonTitleSnapshot}</span>
                              )}
                              <span className="text-xs font-medium text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full">
                                {log.preachedAt}
                              </span>
                            </div>
                            <p className="text-xs text-slate-500">
                              {log.occasion}
                              {log.durationMinutes ? ` • ${log.durationMinutes} min` : ''}
                              {log.versionLabel ? ` • ${log.versionLabel}` : ''}
                            </p>
                            {log.postNotes && <p className="text-xs text-slate-600 italic">“{log.postNotes}”</p>}
                          </div>
                          <button
                            type="button"
                            onClick={() => handleDeleteLog(log.id)}
                            className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer shrink-0"
                            title="Remover registro"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Unpublished / Fresh Sermons for This Church */}
              <div className="bg-white rounded-2xl border border-stone-200 p-5 space-y-3">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <h3 className="font-bold text-slate-900 text-sm">
                    Sermões inéditos para {activeChurch.name} ({unpublishedSermons.length})
                  </h3>
                </div>
                {unpublishedSermons.length === 0 ? (
                  <p className="text-xs text-slate-500">Todos os seus sermões cadastrados já foram pregados aqui!</p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {unpublishedSermons.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => onOpenSermon(s.id)}
                        className="flex items-center gap-2.5 p-3 rounded-xl bg-emerald-50/40 hover:bg-emerald-50 border border-emerald-200/70 text-left transition cursor-pointer"
                      >
                        <BookOpen className="w-4 h-4 text-emerald-700 shrink-0" />
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-slate-900 truncate">{s.title}</p>
                          <p className="text-[11px] text-slate-500 truncate">
                            {s.mainScripture || `${s.slides.length} slides`}
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
