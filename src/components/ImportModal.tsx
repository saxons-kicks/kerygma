import { useRef, useState } from 'react';
import { FolderOpen, FileUp, CheckCircle2, Layers, AlertCircle, X, Loader2 } from 'lucide-react';
import {
  buildSermonFromGroup,
  groupImportedSermons,
  parseDocxBuffer,
  parseKerygmaBundleText,
  parsePptxBuffer,
  type BatchImportGroup,
  type ParsedImportedSermon,
} from '../services/importers';
import { createId, db, nowIso } from '../db/database';
import { normalizeText } from '../services/bibleEngine';

interface ImportModalProps {
  authorName: string;
  defaultThemeId: string;
  onClose: () => void;
  onImported: (count: number, firstSermonId?: string) => void;
}

export function ImportModal({ authorName, defaultThemeId, onClose, onImported }: ImportModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const folderInputRef = useRef<HTMLInputElement | null>(null);

  const [busy, setBusy] = useState(false);
  const [progressText, setProgressText] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [groups, setGroups] = useState<BatchImportGroup[]>([]);
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(new Set());
  const [skippedFiles, setSkippedFiles] = useState<string[]>([]);
  const [directBundlesCount, setDirectBundlesCount] = useState(0);

  async function processFiles(fileList: FileList | null) {
    if (!fileList || fileList.length === 0) return;
    setBusy(true);
    setErrorMsg(null);
    setGroups([]);
    setSkippedFiles([]);
    setDirectBundlesCount(0);

    const parsedItems: ParsedImportedSermon[] = [];
    const skipped: string[] = [];
    let importedBundles = 0;
    let lastBundleSermonId: string | undefined;

    const files = Array.from(fileList);

    try {
      for (let i = 0; i < files.length; i++) {
        const f = files[i];
        const lower = f.name.toLowerCase();
        const relPath = (f as File & { webkitRelativePath?: string }).webkitRelativePath || '';
        const pathParts = relPath.split('/').filter(Boolean);
        // Immediate parent subfolder (if inside a folder selection)
        const sourceFolder = pathParts.length >= 2 ? pathParts[pathParts.length - 2] : undefined;

        // Skip non-sermon helper folders automatically if present
        if (sourceFolder && /faculdade|nao e pregacao|não é pregação|versoes comprimidas|versões comprimidas/i.test(sourceFolder)) {
          skipped.push(`${relPath || f.name} (pasta ignorada)`);
          continue;
        }

        setProgressText(`Lendo ${i + 1}/${files.length}: ${f.name}`);

        if (lower.endsWith('.kerygma') || lower.endsWith('.json')) {
          try {
            const text = await f.text();
            const bundle = parseKerygmaBundleText(text);
            const ts = nowIso();
            const newSermon = {
              ...bundle.sermon,
              id: createId(),
              updatedAt: ts,
            };
            await db.sermons.add(newSermon);
            importedBundles++;
            lastBundleSermonId = newSermon.id;
          } catch {
            skipped.push(`${f.name} (JSON não é pacote .kerygma)`);
          }
          continue;
        }

        if (lower.endsWith('.pptx')) {
          try {
            const buf = await f.arrayBuffer();
            const item = await parsePptxBuffer(buf, f.name, sourceFolder);
            parsedItems.push(item);
          } catch (err) {
            skipped.push(`${f.name} (erro: ${err instanceof Error ? err.message : 'PPTX inválido'})`);
          }
          continue;
        }

        if (lower.endsWith('.docx')) {
          try {
            const buf = await f.arrayBuffer();
            const item = await parseDocxBuffer(buf, f.name, sourceFolder);
            parsedItems.push(item);
          } catch (err) {
            skipped.push(`${f.name} (erro: ${err instanceof Error ? err.message : 'DOCX inválido'})`);
          }
          continue;
        }

        if (lower.endsWith('.ppt') || lower.endsWith('.pps') || lower.endsWith('.pdf')) {
          skipped.push(`${f.name} (formato legado/PDF — converta para .pptx se quiser editar)`);
        }
      }

      setDirectBundlesCount(importedBundles);
      setSkippedFiles(skipped);

      if (parsedItems.length > 0) {
        const grouped = groupImportedSermons(parsedItems);
        setGroups(grouped);
        setSelectedKeys(new Set(grouped.map((g) => g.groupKey)));
      } else if (importedBundles > 0) {
        onImported(importedBundles, lastBundleSermonId);
      } else {
        setErrorMsg('Nenhum arquivo .pptx, .docx ou .kerygma válido encontrado na seleção.');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao ler arquivos.');
    } finally {
      setBusy(false);
      setProgressText('');
    }
  }

  async function confirmBatchImport() {
    const toImport = groups.filter((g) => selectedKeys.has(g.groupKey));
    if (toImport.length === 0) return;

    setBusy(true);
    setProgressText('Salvando sermões e séries no Kerygma...');
    try {
      const existingSeries = await db.series.toArray();
      const seriesByName = new Map<string, string>();
      for (const s of existingSeries) {
        seriesByName.set(normalizeText(s.title), s.id);
      }

      const palette = ['#d97706', '#2563eb', '#059669', '#7c3aed', '#e11d48', '#0891b2'];
      let colorIdx = existingSeries.length;
      let firstId: string | undefined;

      for (const group of toImport) {
        let seriesId: string | undefined;
        if (group.seriesName) {
          const key = normalizeText(group.seriesName);
          seriesId = seriesByName.get(key);
          if (!seriesId) {
            const ts = nowIso();
            seriesId = createId();
            await db.series.add({
              id: seriesId,
              title: group.seriesName,
              description: 'Série criada automaticamente a partir da subpasta importada.',
              color: palette[colorIdx % palette.length],
              createdAt: ts,
              updatedAt: ts,
            });
            seriesByName.set(key, seriesId);
            colorIdx++;
          }
        }

        const sermon = buildSermonFromGroup(group, {
          authorName: authorName || 'Importado',
          themeId: defaultThemeId,
          seriesId,
        });
        await db.sermons.add(sermon);
        if (!firstId) firstId = sermon.id;
      }

      onImported(toImport.length + directBundlesCount, firstId);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao gravar importação.');
    } finally {
      setBusy(false);
      setProgressText('');
    }
  }

  function toggleGroup(key: string) {
    setSelectedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl border border-stone-200 w-full max-w-3xl max-h-[88vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-stone-200 bg-stone-50">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Importar Sermões e Acervo</h2>
            <p className="text-xs text-slate-500">
              Suporta `.pptx` (texto, imagens e notas do orador), `.docx`, `.kerygma` e importação em lote de pastas (ex.: OneDrive\Pregações)
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-lg text-slate-500 hover:bg-stone-200 hover:text-slate-900 transition cursor-pointer"
            aria-label="Fechar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto space-y-5 flex-1">
          {groups.length === 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <button
                type="button"
                disabled={busy}
                onClick={() => fileInputRef.current?.click()}
                className="flex flex-col items-center justify-center gap-3 p-6 rounded-xl border-2 border-dashed border-stone-300 hover:border-amber-500 hover:bg-amber-50/40 transition cursor-pointer text-center"
              >
                <div className="w-12 h-12 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center">
                  <FileUp className="w-6 h-6" />
                </div>
                <div>
                  <p className="font-semibold text-slate-900">Selecionar Arquivos</p>
                  <p className="text-xs text-slate-500 mt-1">Um ou vários `.pptx`, `.docx` ou `.kerygma`</p>
                </div>
              </button>

              <button
                type="button"
                disabled={busy}
                onClick={() => folderInputRef.current?.click()}
                className="flex flex-col items-center justify-center gap-3 p-6 rounded-xl border-2 border-dashed border-stone-300 hover:border-indigo-500 hover:bg-indigo-50/40 transition cursor-pointer text-center"
              >
                <div className="w-12 h-12 rounded-xl bg-indigo-100 text-indigo-700 flex items-center justify-center">
                  <FolderOpen className="w-6 h-6" />
                </div>
                <div>
                  <p className="font-semibold text-slate-900">Importar Pasta Inteira (Lote)</p>
                  <p className="text-xs text-slate-500 mt-1">
                    Selecione sua pasta `Pregações`: agrupa versões `(versão 2..5)` e cria séries pelas subpastas
                  </p>
                </div>
              </button>

              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept=".pptx,.docx,.kerygma,.json"
                className="hidden"
                onChange={(e) => processFiles(e.target.files)}
              />
              <input
                ref={folderInputRef}
                type="file"
                multiple
                webkitdirectory=""
                className="hidden"
                onChange={(e) => processFiles(e.target.files)}
              />
            </div>
          )}

          {busy && (
            <div className="flex items-center gap-3 p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-sm">
              <Loader2 className="w-5 h-5 animate-spin shrink-0" />
              <span>{progressText || 'Processando arquivos...'}</span>
            </div>
          )}

          {errorMsg && (
            <div className="flex items-start gap-3 p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm">
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {groups.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-sm font-semibold text-slate-800">
                  {groups.length} sermão(ões) detectado(s) ({groups.reduce((a, g) => a + g.items.length, 0)} arquivos agrupados)
                </p>
                <div className="flex items-center gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => setSelectedKeys(new Set(groups.map((g) => g.groupKey)))}
                    className="text-amber-700 hover:underline cursor-pointer"
                  >
                    Marcar todos
                  </button>
                  <span className="text-slate-300">|</span>
                  <button
                    type="button"
                    onClick={() => setSelectedKeys(new Set())}
                    className="text-slate-500 hover:underline cursor-pointer"
                  >
                    Desmarcar
                  </button>
                </div>
              </div>

              <div className="divide-y divide-stone-200 border border-stone-200 rounded-xl max-h-80 overflow-y-auto">
                {groups.map((g) => {
                  const checked = selectedKeys.has(g.groupKey);
                  const primary = g.items[g.recommendedPrimaryIndex];
                  return (
                    <label
                      key={g.groupKey}
                      className={`flex items-start gap-3 p-3.5 cursor-pointer transition ${
                        checked ? 'bg-amber-50/40' : 'bg-white hover:bg-stone-50'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleGroup(g.groupKey)}
                        className="mt-1 accent-amber-600 w-4 h-4"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-semibold text-slate-900 text-sm">{g.title}</span>
                          {g.items.length > 1 && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800">
                              <Layers className="w-3 h-3" />
                              {g.items.length} versões unificadas
                            </span>
                          )}
                          {g.seriesName && (
                            <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                              Série: {g.seriesName}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-500 mt-1">
                          Principal: {primary.sourceFileName} • {primary.slideCount} slides • {primary.notesCount} notas •{' '}
                          {primary.imagesCount} imagens
                        </p>
                        {g.items.length > 1 && (
                          <p className="text-[11px] text-slate-400 mt-0.5 truncate">
                            Versões agrupadas: {g.items.map((it) => it.versionLabel).join(', ')}
                          </p>
                        )}
                      </div>
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          {skippedFiles.length > 0 && (
            <details className="text-xs text-slate-500 bg-stone-50 border border-stone-200 rounded-xl p-3">
              <summary className="cursor-pointer font-medium text-slate-700">
                {skippedFiles.length} arquivo(s) ignorado(s) automaticamente
              </summary>
              <ul className="mt-2 space-y-1 pl-4 list-disc max-h-32 overflow-y-auto">
                {skippedFiles.map((s, i) => (
                  <li key={i}>{s}</li>
                ))}
              </ul>
            </details>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-6 py-3.5 border-t border-stone-200 bg-stone-50">
          <span className="text-xs text-slate-500">
            Tudo fica salvo localmente no seu aparelho (IndexedDB).
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-sm font-medium text-slate-600 hover:bg-stone-200 transition cursor-pointer"
            >
              Cancelar
            </button>
            {groups.length > 0 && (
              <button
                type="button"
                disabled={busy || selectedKeys.size === 0}
                onClick={confirmBatchImport}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold bg-amber-600 text-white hover:bg-amber-700 disabled:opacity-50 transition cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                Importar {selectedKeys.size} Sermão(ões)
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
