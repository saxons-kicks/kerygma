import { useMemo, useState } from 'react';
import { BookOpen, Search, Copy, Check, Plus, Trash2, Quote, Upload, Sparkles } from 'lucide-react';
import type { BibleDataset, ResourceItem, ResourceType } from '../types/models';
import { lookupScripture, parseExternalBibleJson, searchBibleText } from '../services/bibleEngine';
import { createId, db, nowIso } from '../db/database';

interface BibleResourcesViewProps {
  bible: BibleDataset | null;
  availableBibles: BibleDataset[];
  activeBibleId: string;
  onChangeActiveBible: (id: string) => void;
  onBibleImported: (bible: BibleDataset) => void;
  resources: ResourceItem[];
}

export function BibleResourcesView({
  bible,
  availableBibles,
  activeBibleId,
  onChangeActiveBible,
  onBibleImported,
  resources,
}: BibleResourcesViewProps) {
  const [subTab, setSubTab] = useState<'bible' | 'resources'>('bible');

  // Bible browser/search
  const [selectedBookIdx, setSelectedBookIdx] = useState(38); // Malaquias default / or Gênesis
  const [selectedChapter, setSelectedChapter] = useState(1);
  const [searchInput, setSearchInput] = useState('');
  const [copiedRef, setCopiedRef] = useState<string | null>(null);
  const [bibleImportErr, setBibleImportErr] = useState<string | null>(null);

  // Resource form
  const [showNewResource, setShowNewResource] = useState(false);
  const [resType, setResType] = useState<ResourceType>('quote');
  const [resTitle, setResTitle] = useState('');
  const [resContent, setResContent] = useState('');
  const [resSource, setResSource] = useState('');
  const [resTags, setResTags] = useState('');
  const [resQuery, setResQuery] = useState('');

  const safeBookIdx = bible ? Math.min(selectedBookIdx, Math.max(0, bible.books.length - 1)) : 0;
  const activeBook = bible?.books[safeBookIdx] ?? null;
  const safeChapter = activeBook ? Math.min(selectedChapter, activeBook.chapters.length) : 1;
  const chapterVerses = activeBook?.chapters[safeChapter - 1] ?? [];

  const lookupHit = useMemo(() => {
    if (!bible || !searchInput.trim()) return null;
    return lookupScripture(bible, searchInput);
  }, [bible, searchInput]);

  const textHits = useMemo(() => {
    if (!bible || !searchInput.trim() || lookupHit) return [];
    return searchBibleText(bible, searchInput, 40);
  }, [bible, searchInput, lookupHit]);

  const filteredResources = useMemo(() => {
    const q = resQuery.trim().toLowerCase();
    if (!q) return resources;
    return resources.filter((r) =>
      `${r.title} ${r.content} ${r.source ?? ''} ${r.tags.join(' ')}`.toLowerCase().includes(q)
    );
  }, [resources, resQuery]);

  function copyVerse(label: string, text: string) {
    navigator.clipboard?.writeText(`“${text}” (${label} — ${bible?.abbrev ?? ''})`).catch(() => {});
    setCopiedRef(label);
    setTimeout(() => setCopiedRef(null), 1800);
  }

  async function handleImportBibleJson(file: File | undefined) {
    if (!file) return;
    setBibleImportErr(null);
    try {
      const raw = await file.text();
      const dataset = parseExternalBibleJson(raw, file.name);
      await db.customBibles.put(dataset);
      onBibleImported(dataset);
    } catch (err) {
      setBibleImportErr(err instanceof Error ? err.message : 'Erro ao importar Bíblia JSON.');
    }
  }

  async function handleAddResource(e: React.FormEvent) {
    e.preventDefault();
    if (!resTitle.trim() || !resContent.trim()) return;
    const ts = nowIso();
    await db.resources.add({
      id: createId(),
      type: resType,
      title: resTitle.trim(),
      content: resContent.trim(),
      source: resSource.trim() || undefined,
      tags: resTags
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean),
      createdAt: ts,
      updatedAt: ts,
    });
    setResTitle('');
    setResContent('');
    setResSource('');
    setResTags('');
    setShowNewResource(false);
  }

  async function handleDeleteResource(id: string) {
    if (!confirm('Excluir este item do banco de recursos?')) return;
    await db.resources.delete(id);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Bíblia Offline & Banco de Recursos</h1>
          <p className="text-sm text-slate-500">
            Consulte as Escrituras 100% offline e guarde citações, ilustrações e referências reutilizáveis.
          </p>
        </div>

        <div className="inline-flex rounded-xl bg-stone-200/70 p-1">
          <button
            type="button"
            onClick={() => setSubTab('bible')}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition cursor-pointer inline-flex items-center gap-1.5 ${
              subTab === 'bible' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
            }`}
          >
            <BookOpen className="w-4 h-4 text-amber-600" />
            Bíblia Offline
          </button>
          <button
            type="button"
            onClick={() => setSubTab('resources')}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition cursor-pointer inline-flex items-center gap-1.5 ${
              subTab === 'resources' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
            }`}
          >
            <Quote className="w-4 h-4 text-indigo-600" />
            Citações & Ilustrações ({resources.length})
          </button>
        </div>
      </div>

      {/* BIBLE TAB */}
      {subTab === 'bible' && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-stone-200 p-4 space-y-3">
            <div className="flex flex-col lg:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Digite referência (ex.: Ml 3:10, Rm 8:28-30) ou palavra-chave (ex.: mordomia, sábado)..."
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-stone-200 bg-stone-50/70 text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <select
                  value={activeBibleId}
                  onChange={(e) => onChangeActiveBible(e.target.value)}
                  className="px-3 py-2.5 rounded-xl border border-stone-200 text-sm bg-white"
                >
                  {availableBibles.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>

                <label className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl border border-stone-300 text-xs font-semibold text-slate-700 hover:bg-stone-50 cursor-pointer">
                  <Upload className="w-3.5 h-3.5 text-amber-600" />
                  Importar JSON
                  <input
                    type="file"
                    accept=".json"
                    className="hidden"
                    onChange={(e) => handleImportBibleJson(e.target.files?.[0])}
                  />
                </label>
              </div>
            </div>

            {bible && (
              <p className="text-[11px] text-slate-400">
                Tradução ativa: <strong>{bible.name}</strong> — {bible.license}
              </p>
            )}
            {bibleImportErr && <p className="text-xs text-rose-600">{bibleImportErr}</p>}
          </div>

          {/* Search / Lookup Results */}
          {lookupHit && (
            <div className="bg-amber-50/70 rounded-2xl border border-amber-300 p-5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-amber-900 text-sm">
                  {lookupHit.referenceLabel} ({bible?.abbrev})
                </span>
                <button
                  type="button"
                  onClick={() => copyVerse(lookupHit.referenceLabel, lookupHit.combinedText)}
                  className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-amber-600 text-white text-xs font-semibold hover:bg-amber-700 cursor-pointer"
                >
                  {copiedRef === lookupHit.referenceLabel ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedRef === lookupHit.referenceLabel ? 'Copiado!' : 'Copiar'}
                </button>
              </div>
              <p className="text-sm text-slate-800 leading-relaxed">{lookupHit.combinedText}</p>
            </div>
          )}

          {!lookupHit && textHits.length > 0 && (
            <div className="bg-white rounded-2xl border border-stone-200 p-5 space-y-3">
              <p className="text-xs font-bold text-slate-600 uppercase tracking-wider">
                {textHits.length} resultado(s) para “{searchInput}”
              </p>
              <div className="divide-y divide-stone-100 max-h-96 overflow-y-auto">
                {textHits.map((hit) => (
                  <div key={hit.referenceLabel} className="py-2.5 flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs font-bold text-amber-800">{hit.referenceLabel}</p>
                      <p className="text-sm text-slate-700 mt-0.5">{hit.text}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => copyVerse(hit.referenceLabel, hit.text)}
                      className="p-1.5 rounded-lg text-slate-400 hover:bg-stone-100 hover:text-slate-900 shrink-0 cursor-pointer"
                    >
                      {copiedRef === hit.referenceLabel ? (
                        <Check className="w-4 h-4 text-emerald-600" />
                      ) : (
                        <Copy className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Book & Chapter Reader */}
          {bible && activeBook && (
            <div className="bg-white rounded-2xl border border-stone-200 p-5 space-y-4">
              <div className="flex flex-wrap items-center gap-3">
                <select
                  value={safeBookIdx}
                  onChange={(e) => {
                    setSelectedBookIdx(Number(e.target.value));
                    setSelectedChapter(1);
                  }}
                  className="px-3 py-2 rounded-xl border border-stone-300 text-sm font-semibold bg-white"
                >
                  {bible.books.map((b, idx) => (
                    <option key={b.code} value={idx}>
                      {b.name}
                    </option>
                  ))}
                </select>

                <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                  {activeBook.chapters.map((_, idx) => {
                    const ch = idx + 1;
                    const active = ch === safeChapter;
                    return (
                      <button
                        key={ch}
                        type="button"
                        onClick={() => setSelectedChapter(ch)}
                        className={`w-8 h-8 rounded-lg text-xs font-bold shrink-0 cursor-pointer transition ${
                          active ? 'bg-slate-900 text-white' : 'bg-stone-100 text-slate-700 hover:bg-stone-200'
                        }`}
                      >
                        {ch}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2 max-h-[52vh] overflow-y-auto pr-2">
                {chapterVerses.map((text, idx) => {
                  const refLabel = `${activeBook.name} ${safeChapter}:${idx + 1}`;
                  return (
                    <div
                      key={idx}
                      className="group flex items-start justify-between gap-3 py-1.5 px-2 rounded-lg hover:bg-amber-50/50 transition"
                    >
                      <p className="text-sm text-slate-800 leading-relaxed">
                        <span className="text-xs font-bold text-amber-700 mr-2 select-none">{idx + 1}</span>
                        {text}
                      </p>
                      <button
                        type="button"
                        onClick={() => copyVerse(refLabel, text)}
                        className="opacity-0 group-hover:opacity-100 p-1 rounded text-slate-400 hover:text-amber-700 transition cursor-pointer shrink-0"
                        title="Copiar versículo"
                      >
                        {copiedRef === refLabel ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* RESOURCES TAB */}
      {subTab === 'resources' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-3 justify-between">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                value={resQuery}
                onChange={(e) => setResQuery(e.target.value)}
                placeholder="Buscar citações, autores (ex.: Ellen White) ou ilustrações..."
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-stone-200 bg-white text-sm"
              />
            </div>
            <button
              type="button"
              onClick={() => setShowNewResource((v) => !v)}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-amber-600 text-white text-sm font-semibold hover:bg-amber-700 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Nova Citação / Ilustração
            </button>
          </div>

          {showNewResource && (
            <form onSubmit={handleAddResource} className="bg-white rounded-2xl border border-stone-200 p-5 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Tipo</label>
                  <select
                    value={resType}
                    onChange={(e) => setResType(e.target.value as ResourceType)}
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm bg-white"
                  >
                    <option value="quote">Citação / Texto de Apoio</option>
                    <option value="illustration">Ilustração / História</option>
                    <option value="reference">Referência de Estudo</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Título *</label>
                  <input
                    required
                    value={resTitle}
                    onChange={(e) => setResTitle(e.target.value)}
                    placeholder="Ex.: O valor da fidelidade nas pequenas coisas"
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Texto *</label>
                <textarea
                  required
                  rows={3}
                  value={resContent}
                  onChange={(e) => setResContent(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Autor / Fonte</label>
                  <input
                    value={resSource}
                    onChange={(e) => setResSource(e.target.value)}
                    placeholder="Ex.: Ellen G. White — Conselhos Sobre Mordomia"
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Tags (separadas por vírgula)</label>
                  <input
                    value={resTags}
                    onChange={(e) => setResTags(e.target.value)}
                    placeholder="Mordomia, Fé, Família"
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowNewResource(false)}
                  className="px-4 py-2 rounded-lg text-sm text-slate-600 hover:bg-stone-100 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg text-sm font-semibold bg-amber-600 text-white hover:bg-amber-700 cursor-pointer"
                >
                  Salvar no Banco
                </button>
              </div>
            </form>
          )}

          {filteredResources.length === 0 ? (
            <div className="bg-white rounded-2xl border border-stone-200 p-10 text-center space-y-2">
              <Sparkles className="w-9 h-9 text-stone-400 mx-auto" />
              <p className="font-semibold text-slate-800">Nenhum recurso encontrado</p>
              <p className="text-xs text-slate-500">Salve citações e ilustrações para reutilizar em qualquer sermão com 1 clique.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredResources.map((r) => (
                <div key={r.id} className="bg-white rounded-2xl border border-stone-200 p-5 flex flex-col gap-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-800">
                      {r.type === 'quote' ? 'Citação' : r.type === 'illustration' ? 'Ilustração' : 'Referência'}
                    </span>
                    <button
                      type="button"
                      aria-label={`Excluir recurso ${r.title}`}
                      onClick={() => handleDeleteResource(r.id)}
                      className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <h3 className="font-bold text-slate-900 text-sm">{r.title}</h3>
                  <p className="text-sm text-slate-700 leading-relaxed flex-1">{r.content}</p>
                  {r.source && <p className="text-xs font-semibold text-amber-800">— {r.source}</p>}
                  {r.tags.length > 0 && (
                    <div className="flex gap-1.5 flex-wrap pt-1">
                      {r.tags.map((tg) => (
                        <span key={tg} className="text-[11px] px-2 py-0.5 rounded bg-stone-100 text-slate-600">
                          #{tg}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
