import { useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  BookOpen,
  FolderKanban,
  Church as ChurchIcon,
  Library,
  Settings,
  WifiOff,
  CheckCircle2,
  Sun,
  Moon,
} from 'lucide-react';
import { createId, db, ensureInitialData, nowIso } from './db/database';
import { DEFAULT_OCCASIONS_IASD, SERMON_TEMPLATES } from './data/themes';
import { loadDefaultBible } from './services/bibleEngine';
import { syncSlidesFromBlocks } from './services/slideGenerator';
import type { AppSettings, BibleDataset, Sermon } from './types/models';
import { LibraryView } from './components/LibraryView';
import { SermonWorkspace } from './components/SermonWorkspace';
import { SeriesView } from './components/SeriesView';
import { ChurchesView } from './components/ChurchesView';
import { BibleResourcesView } from './components/BibleResourcesView';
import { SettingsBackupView } from './components/SettingsBackupView';
import { ImportModal } from './components/ImportModal';
import { LogPreachingModal } from './components/LogPreachingModal';
import { PulpitMode } from './components/PulpitMode';
import { FullscreenPresenter } from './components/FullscreenPresenter';

type MainTab = 'library' | 'series' | 'churches' | 'resources' | 'settings';

export function App() {
  const [ready, setReady] = useState(false);
  const [activeTab, setActiveTab] = useState<MainTab>('library');
  const [activeSermonId, setActiveSermonId] = useState<string | null>(null);
  const [pulpitSermonId, setPulpitSermonId] = useState<string | null>(null);
  const [fullscreenSermonId, setFullscreenSermonId] = useState<string | null>(null);
  const [showImport, setShowImport] = useState(false);
  const [logModalConfig, setLogModalConfig] = useState<{
    sermonId?: string;
    churchId?: string;
    durationMin?: number;
  } | null>(null);
  const [defaultBible, setDefaultBible] = useState<BibleDataset | null>(null);
  const [isOffline, setIsOffline] = useState(typeof navigator !== 'undefined' ? !navigator.onLine : false);
  const [globalToast, setGlobalToast] = useState<string | null>(null);

  useEffect(() => {
    ensureInitialData().then(() => setReady(true));
    loadDefaultBible()
      .then((b) => setDefaultBible(b))
      .catch(() => {});

    const onOnline = () => setIsOffline(false);
    const onOffline = () => setIsOffline(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const sermons = useLiveQuery(() => db.sermons.toArray(), [], []);
  const seriesList = useLiveQuery(() => db.series.toArray(), [], []);
  const churches = useLiveQuery(() => db.churches.toArray(), [], []);
  const logs = useLiveQuery(() => db.preachingLogs.toArray(), [], []);
  const resources = useLiveQuery(() => db.resources.toArray(), [], []);
  const customBibles = useLiveQuery(() => db.customBibles.toArray(), [], []);
  const settingsRecord = useLiveQuery(() => db.settings.get('default'), [], undefined);

  const settings: AppSettings = settingsRecord ?? {
    id: 'default',
    locale: 'pt-BR',
    uiTheme: 'dark',
    preacherName: '',
    defaultContext: 'iasd',
    wordsPerMinute: 130,
    defaultThemeId: 'sanctuary-dark',
    activeBibleId: 'blivre',
    occasions: DEFAULT_OCCASIONS_IASD,
  };

  const uiTheme: 'dark' | 'light' = settings.uiTheme ?? 'dark';
  const isDarkUi = uiTheme === 'dark';

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDarkUi);
    try {
      localStorage.setItem('kerygma-ui-theme', uiTheme);
    } catch {
      // ignore storage errors
    }
  }, [isDarkUi, uiTheme]);

  function toggleUiTheme() {
    handleUpdateSettings({ uiTheme: isDarkUi ? 'light' : 'dark' });
  }

  const availableBibles = useMemo(() => {
    const list: BibleDataset[] = [];
    if (defaultBible) list.push(defaultBible);
    for (const cb of customBibles) list.push(cb);
    return list;
  }, [defaultBible, customBibles]);

  const activeBible = useMemo(
    () => availableBibles.find((b) => b.id === settings.activeBibleId) ?? availableBibles[0] ?? null,
    [availableBibles, settings.activeBibleId]
  );

  const activeSermon = useMemo(
    () => sermons.find((s) => s.id === activeSermonId) ?? null,
    [sermons, activeSermonId]
  );
  const pulpitSermon = useMemo(
    () => sermons.find((s) => s.id === pulpitSermonId) ?? null,
    [sermons, pulpitSermonId]
  );
  const fullscreenSermon = useMemo(
    () => sermons.find((s) => s.id === fullscreenSermonId) ?? null,
    [sermons, fullscreenSermonId]
  );

  function showToast(msg: string) {
    setGlobalToast(msg);
    setTimeout(() => setGlobalToast(null), 3200);
  }

  async function handleUpdateSettings(patch: Partial<AppSettings>) {
    await db.settings.put({ ...settings, ...patch, id: 'default' });
  }

  async function handleUpdateSermon(sermonId: string, patch: Partial<Sermon>) {
    await db.sermons.update(sermonId, { ...patch, updatedAt: nowIso() });
  }

  async function handleCreateFromTemplate(
    templateId: string,
    title: string,
    mainScripture: string,
    seriesId?: string
  ) {
    const tpl = SERMON_TEMPLATES.find((t) => t.id === templateId) ?? SERMON_TEMPLATES[0];
    const ts = nowIso();
    const blocks = tpl.createBlocks().map((b) => ({ ...b, id: createId() }));
    const draft: Sermon = {
      id: createId(),
      title,
      mainScripture: mainScripture || undefined,
      status: 'draft',
      tags: [],
      seriesId,
      themeId: settings.defaultThemeId,
      authorName: settings.preacherName || 'Kerygma',
      targetDurationMin: tpl.targetDurationMin,
      blocks,
      slides: [],
      versions: [],
      createdAt: ts,
      updatedAt: ts,
    };
    draft.slides = syncSlidesFromBlocks(draft);
    await db.sermons.add(draft);
    setActiveTab('library');
    setActiveSermonId(draft.id);
  }

  async function handleDeleteSermon(s: Sermon) {
    if (!confirm(`Excluir permanentemente o sermão "${s.title}"?`)) return;
    await db.sermons.delete(s.id);
    if (activeSermonId === s.id) setActiveSermonId(null);
    showToast(`"${s.title}" removido.`);
  }

  if (!ready) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0b1120] text-slate-300 text-sm">
        Carregando Kerygma...
      </div>
    );
  }

  const navItems: { id: MainTab; label: string; icon: typeof BookOpen }[] = [
    { id: 'library', label: 'Sermões', icon: BookOpen },
    { id: 'series', label: 'Séries', icon: FolderKanban },
    { id: 'churches', label: 'Igrejas', icon: ChurchIcon },
    { id: 'resources', label: 'Bíblia', icon: Library },
    { id: 'settings', label: 'Backup', icon: Settings },
  ];

  return (
    <>
      <div
        className={`min-h-screen flex flex-col md:flex-row ${
          isDarkUi ? 'kerygma-shell-dark bg-[#0b1120] text-slate-100' : 'bg-[#f8f7f4] text-slate-900'
        }`}
      >
      {/* Global Toast */}
      {globalToast && (
        <div className="fixed top-4 right-4 z-50 bg-slate-900 text-white px-4 py-3 rounded-xl shadow-xl text-sm font-medium flex items-center gap-2 border border-slate-700">
          <CheckCircle2 className="w-4 h-4 text-amber-400 shrink-0" />
          <span>{globalToast}</span>
        </div>
      )}

      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:flex-col w-60 shrink-0 bg-slate-900 text-slate-200 border-r border-slate-800 sticky top-0 h-screen">
        <div className="px-5 py-5 flex items-center gap-3 border-b border-slate-800">
          <img src="/favicon.svg" alt="Kerygma" className="w-9 h-9 rounded-xl shadow-sm" />
          <div>
            <p className="font-bold text-white tracking-tight text-lg leading-none">Kerygma</p>
            <p className="text-[11px] text-amber-400/90 mt-1 font-medium">Sermões & Púlpito</p>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id && !activeSermon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  setActiveSermonId(null);
                }}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition cursor-pointer ${
                  active
                    ? 'bg-amber-500 text-slate-950 shadow-xs'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-800 text-[11px] text-slate-400 space-y-2.5">
          <button
            type="button"
            onClick={toggleUiTheme}
            className="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-slate-800/80 hover:bg-slate-800 text-slate-200 text-xs font-semibold transition cursor-pointer"
            title="Alternar tema da interface"
          >
            <span className="inline-flex items-center gap-2">
              {isDarkUi ? <Moon className="w-3.5 h-3.5 text-amber-400" /> : <Sun className="w-3.5 h-3.5 text-amber-400" />}
              {isDarkUi ? 'Tema Escuro' : 'Tema Claro'}
            </span>
            <span className="text-[10px] text-slate-400">Trocar</span>
          </button>

          {isOffline ? (
            <div className="inline-flex items-center gap-1.5 text-amber-400 font-semibold">
              <WifiOff className="w-3.5 h-3.5" /> Modo Offline ativo
            </div>
          ) : (
            <div className="inline-flex items-center gap-1.5 text-emerald-400 font-medium">
              <span className="w-2 h-2 rounded-full bg-emerald-400" /> Local-first pronto
            </div>
          )}
          <p className="text-slate-500">v1.0 • Bíblia BLIVRE offline</p>
        </div>
      </aside>

      {/* Mobile Top Header */}
      <header className="md:hidden sticky top-0 z-30 bg-slate-900 text-white px-4 py-3 flex items-center justify-between border-b border-slate-800">
        <button
          type="button"
          onClick={() => {
            setActiveTab('library');
            setActiveSermonId(null);
          }}
          className="flex items-center gap-2.5 cursor-pointer"
        >
          <img src="/favicon.svg" alt="Kerygma" className="w-7 h-7 rounded-lg" />
          <span className="font-bold tracking-tight text-base">Kerygma</span>
        </button>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleUiTheme}
            className="p-2 rounded-lg bg-slate-800 text-amber-300 cursor-pointer"
            title={isDarkUi ? 'Mudar para tema claro' : 'Mudar para tema escuro'}
          >
            {isDarkUi ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
          {isOffline && (
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300">
              <WifiOff className="w-3 h-3" /> Offline
            </span>
          )}
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 min-w-0 px-4 sm:px-6 lg:px-8 py-6 pb-24 md:pb-8 max-w-7xl w-full mx-auto">
        {activeSermon ? (
          <SermonWorkspace
            sermon={activeSermon}
            seriesList={seriesList}
            churches={churches}
            logs={logs}
            resources={resources}
            bible={activeBible}
            wordsPerMinute={settings.wordsPerMinute}
            onBack={() => setActiveSermonId(null)}
            onUpdateSermon={(patch) => handleUpdateSermon(activeSermon.id, patch)}
            onOpenPulpit={() => setPulpitSermonId(activeSermon.id)}
            onOpenFullscreen={() => setFullscreenSermonId(activeSermon.id)}
            onQuickLogPreaching={(sr) => setLogModalConfig({ sermonId: sr.id })}
          />
        ) : activeTab === 'library' ? (
          <LibraryView
            sermons={sermons}
            seriesList={seriesList}
            churches={churches}
            logs={logs}
            wordsPerMinute={settings.wordsPerMinute}
            onOpenSermon={(id) => setActiveSermonId(id)}
            onOpenPulpit={(id) => setPulpitSermonId(id)}
            onCreateFromTemplate={handleCreateFromTemplate}
            onDeleteSermon={handleDeleteSermon}
            onOpenImport={() => setShowImport(true)}
          />
        ) : activeTab === 'series' ? (
          <SeriesView
            seriesList={seriesList}
            sermons={sermons}
            onOpenSermon={(id) => setActiveSermonId(id)}
            onCreateSermonInSeries={(seriesId) => {
              const title = prompt('Título do novo sermão nesta série:');
              if (title?.trim()) {
                handleCreateFromTemplate('expository', title.trim(), '', seriesId);
              }
            }}
          />
        ) : activeTab === 'churches' ? (
          <ChurchesView
            churches={churches}
            sermons={sermons}
            logs={logs}
            onOpenSermon={(id) => setActiveSermonId(id)}
            onOpenLogModal={(churchId) => setLogModalConfig({ churchId })}
          />
        ) : activeTab === 'resources' ? (
          <BibleResourcesView
            bible={activeBible}
            availableBibles={availableBibles}
            activeBibleId={settings.activeBibleId}
            onChangeActiveBible={(id) => handleUpdateSettings({ activeBibleId: id })}
            onBibleImported={(b) => {
              handleUpdateSettings({ activeBibleId: b.id });
              showToast(`Bíblia "${b.name}" importada e ativada offline!`);
            }}
            resources={resources}
          />
        ) : (
          <SettingsBackupView
            settings={settings}
            counts={{
              sermons: sermons.length,
              series: seriesList.length,
              churches: churches.length,
              logs: logs.length,
              resources: resources.length,
            }}
            onUpdateSettings={handleUpdateSettings}
            onBackupRestored={() => showToast('Base Kerygma restaurada com sucesso!')}
          />
        )}
      </main>

      {/* Mobile Bottom Navigation */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-md border-t border-stone-200 flex items-center justify-around px-1 pt-1.5 pb-safe">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id && !activeSermon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setActiveTab(item.id);
                setActiveSermonId(null);
              }}
              className={`flex flex-col items-center gap-0.5 px-2.5 py-1 rounded-xl text-[11px] font-semibold cursor-pointer ${
                active ? 'text-amber-700' : 'text-slate-500'
              }`}
            >
              <Icon className={`w-5 h-5 ${active ? 'text-amber-600' : ''}`} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Modals & Full-Screen Modes */}
      {showImport && (
        <ImportModal
          authorName={settings.preacherName}
          defaultThemeId={settings.defaultThemeId}
          onClose={() => setShowImport(false)}
          onImported={(count, firstId) => {
            setShowImport(false);
            showToast(`${count} sermão(ões) importado(s) com sucesso!`);
            if (count === 1 && firstId) setActiveSermonId(firstId);
          }}
        />
      )}

      {logModalConfig && (
        <LogPreachingModal
          sermons={sermons}
          churches={churches}
          existingLogs={logs}
          occasions={settings.occasions}
          initialSermonId={logModalConfig.sermonId}
          initialChurchId={logModalConfig.churchId}
          initialDurationMin={logModalConfig.durationMin}
          onClose={() => setLogModalConfig(null)}
          onSaved={() => {
            setLogModalConfig(null);
            showToast('Pregação registrada no histórico!');
          }}
        />
      )}
      </div>

      {pulpitSermon && (
        <PulpitMode
          sermon={pulpitSermon}
          onExit={() => setPulpitSermonId(null)}
          onFinishAndLog={(elapsedMin) => {
            const id = pulpitSermon.id;
            setPulpitSermonId(null);
            setLogModalConfig({ sermonId: id, durationMin: elapsedMin });
          }}
        />
      )}

      {fullscreenSermon && (
        <FullscreenPresenter sermon={fullscreenSermon} onExit={() => setFullscreenSermonId(null)} />
      )}
    </>
  );
}

export default App;
