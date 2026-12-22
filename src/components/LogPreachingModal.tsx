import { useState } from 'react';
import { X, CheckCircle2, AlertTriangle } from 'lucide-react';
import type { Church, PreachingLog, Sermon } from '../types/models';
import { createId, db, nowIso } from '../db/database';

interface LogPreachingModalProps {
  sermons: Sermon[];
  churches: Church[];
  existingLogs: PreachingLog[];
  occasions: string[];
  initialSermonId?: string;
  initialChurchId?: string;
  initialDurationMin?: number;
  onClose: () => void;
  onSaved: () => void;
}

export function LogPreachingModal({
  sermons,
  churches,
  existingLogs,
  occasions,
  initialSermonId,
  initialChurchId,
  initialDurationMin,
  onClose,
  onSaved,
}: LogPreachingModalProps) {
  const [sermonId, setSermonId] = useState(initialSermonId ?? sermons[0]?.id ?? '');
  const [churchId, setChurchId] = useState(initialChurchId ?? churches[0]?.id ?? '');
  const [newChurchName, setNewChurchName] = useState('');
  const [preachedAt, setPreachedAt] = useState(new Date().toISOString().slice(0, 10));
  const [occasion, setOccasion] = useState(occasions[0] ?? 'Culto Divino (Sábado manhã)');
  const [durationMinutes, setDurationMinutes] = useState(initialDurationMin ? String(initialDurationMin) : '');
  const [postNotes, setPostNotes] = useState('');

  const selectedSermon = sermons.find((s) => s.id === sermonId);
  const previousSameChurch = existingLogs
    .filter((l) => l.sermonId === sermonId && l.churchId === churchId && churchId !== '__new__')
    .sort((a, b) => b.preachedAt.localeCompare(a.preachedAt));

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedSermon) return;

    let finalChurchId = churchId;
    const ts = nowIso();

    if (churchId === '__new__' || churches.length === 0) {
      if (!newChurchName.trim()) return;
      finalChurchId = createId();
      await db.churches.add({
        id: finalChurchId,
        name: newChurchName.trim(),
        presetContext: 'iasd',
        createdAt: ts,
        updatedAt: ts,
      });
    }

    await db.preachingLogs.add({
      id: createId(),
      sermonId: selectedSermon.id,
      sermonTitleSnapshot: selectedSermon.title,
      versionLabel: selectedSermon.activeVersionLabel,
      churchId: finalChurchId,
      preachedAt,
      occasion,
      durationMinutes: durationMinutes ? Number(durationMinutes) : undefined,
      postNotes: postNotes.trim() || undefined,
      createdAt: ts,
    });

    onSaved();
  }

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-2xl border border-stone-200 shadow-2xl w-full max-w-lg overflow-hidden"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-stone-200 bg-stone-50">
          <h2 className="text-lg font-bold text-slate-900">Registrar Pregação</h2>
          <button type="button" onClick={onClose} aria-label="Fechar" className="p-1.5 rounded-lg text-slate-500 hover:bg-stone-200 cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Sermão *</label>
            <select
              aria-label="Sermão"
              required
              value={sermonId}
              onChange={(e) => setSermonId(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm bg-white"
            >
              {sermons.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.title}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Igreja / Local *</label>
            <select
              aria-label="Igreja / Local"
              value={churches.length === 0 ? '__new__' : churchId}
              onChange={(e) => setChurchId(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm bg-white"
            >
              {churches.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} {c.city ? `(${c.city})` : ''}
                </option>
              ))}
              <option value="__new__">+ Cadastrar nova igreja agora...</option>
            </select>
          </div>

          {(churchId === '__new__' || churches.length === 0) && (
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Nome da Nova Igreja *</label>
              <input
                aria-label="Nome da Nova Igreja"
                required
                value={newChurchName}
                onChange={(e) => setNewChurchName(e.target.value)}
                placeholder="Ex.: IASD Central / Igreja do Bairro"
                className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm"
              />
            </div>
          )}

          {previousSameChurch.length > 0 && (
            <div className="flex items-start gap-2.5 p-3 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 text-xs">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
              <div>
                <strong>Atenção — já pregado nesta igreja!</strong>
                <p className="mt-0.5">
                  Você já apresentou este sermão aqui em <strong>{previousSameChurch[0].preachedAt}</strong> (
                  {previousSameChurch[0].occasion}).
                </p>
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Data *</label>
              <input
                aria-label="Data da pregação"
                type="date"
                required
                value={preachedAt}
                onChange={(e) => setPreachedAt(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Duração Real (min)</label>
              <input
                aria-label="Duração real em minutos"
                type="number"
                min={1}
                max={180}
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(e.target.value)}
                placeholder="Ex.: 32"
                className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Ocasião / Culto</label>
            <select
              aria-label="Ocasião / Culto"
              value={occasion}
              onChange={(e) => setOccasion(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm bg-white"
            >
              {occasions.map((oc) => (
                <option key={oc} value={oc}>
                  {oc}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Notas Pós-Pregação</label>
            <textarea
              aria-label="Notas pós-pregação"
              rows={3}
              value={postNotes}
              onChange={(e) => setPostNotes(e.target.value)}
              placeholder="O que conectou melhor com a igreja? O que ajustar ou encurtar na próxima vez?"
              className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm"
            />
          </div>
        </div>

        <div className="px-6 py-3.5 border-t border-stone-200 bg-stone-50 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-sm text-slate-600 hover:bg-stone-200 cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={!selectedSermon}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold bg-amber-700 text-white hover:bg-amber-800 disabled:opacity-50 cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4" />
            Salvar Registro
          </button>
        </div>
      </form>
    </div>
  );
}
