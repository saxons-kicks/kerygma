import { useRef, useState } from 'react';
import { Download, Upload, Settings, CheckCircle2, AlertCircle, Shield, Smartphone, Moon, Sun } from 'lucide-react';
import type { AppSettings, ChurchPresetContext } from '../types/models';
import { DEFAULT_OCCASIONS_GENERAL, DEFAULT_OCCASIONS_IASD, SLIDE_THEMES } from '../data/themes';
import { db } from '../db/database';
import { exportFullBackupZip } from '../services/exporters';
import { parseFullBackupZip } from '../services/importers';

interface SettingsBackupViewProps {
  settings: AppSettings;
  counts: { sermons: number; series: number; churches: number; logs: number; resources: number };
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onBackupRestored: () => void;
}

export function SettingsBackupView({
  settings,
  counts,
  onUpdateSettings,
  onBackupRestored,
}: SettingsBackupViewProps) {
  const restoreInputRef = useRef<HTMLInputElement | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleExportZip() {
    setBusy(true);
    setErrMsg(null);
    try {
      await exportFullBackupZip();
      setStatusMsg('Backup completo (.zip) baixado com sucesso!');
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Erro ao gerar backup.');
    } finally {
      setBusy(false);
    }
  }

  async function handleRestoreZip(file: File | undefined) {
    if (!file) return;
    if (
      !confirm(
        'Restaurar este backup vai mesclar/atualizar seus sermões, séries, igrejas, históricos e recursos locais. Deseja continuar?'
      )
    ) {
      return;
    }
    setBusy(true);
    setErrMsg(null);
    setStatusMsg(null);
    try {
      const buf = await file.arrayBuffer();
      const backup = await parseFullBackupZip(buf);
      await db.transaction(
        'rw',
        [db.sermons, db.series, db.churches, db.preachingLogs, db.resources, db.settings],
        async () => {
          if (backup.sermons.length) await db.sermons.bulkPut(backup.sermons);
          if (backup.series.length) await db.series.bulkPut(backup.series);
          if (backup.churches.length) await db.churches.bulkPut(backup.churches);
          if (backup.preachingLogs.length) await db.preachingLogs.bulkPut(backup.preachingLogs);
          if (backup.resources.length) await db.resources.bulkPut(backup.resources);
          if (backup.settings) await db.settings.put(backup.settings);
        }
      );
      setStatusMsg(
        `Backup restaurado: ${backup.sermons.length} sermões, ${backup.churches.length} igrejas, ${backup.preachingLogs.length} registros.`
      );
      onBackupRestored();
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Falha ao restaurar backup.');
    } finally {
      setBusy(false);
      if (restoreInputRef.current) restoreInputRef.current.value = '';
    }
  }

  function handleContextChange(ctx: ChurchPresetContext) {
    onUpdateSettings({
      defaultContext: ctx,
      occasions: ctx === 'iasd' ? DEFAULT_OCCASIONS_IASD : DEFAULT_OCCASIONS_GENERAL,
    });
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Backup & Configurações</h1>
        <p className="text-sm text-slate-600">
          O Kerygma guarda tudo 100% offline no seu aparelho (custo R$ 0). Use o backup `.zip` para sincronizar PC ↔ celular ou guardar uma cópia no OneDrive/Google Drive.
        </p>
      </div>

      {statusMsg && (
        <div className="flex items-center gap-2.5 p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm">
          <CheckCircle2 className="w-5 h-5 shrink-0" />
          <span>{statusMsg}</span>
        </div>
      )}
      {errMsg && (
        <div className="flex items-center gap-2.5 p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm">
          <AlertCircle className="w-5 h-5 shrink-0" />
          <span>{errMsg}</span>
        </div>
      )}

      {/* Backup Card */}
      <section className="bg-white rounded-2xl border border-stone-200 p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Shield className="w-5 h-5 text-amber-600" />
          <h2 className="font-bold text-slate-900 text-lg">Portabilidade & Backup Completo</h2>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-center">
          {[
            { label: 'Sermões', val: counts.sermons },
            { label: 'Séries', val: counts.series },
            { label: 'Igrejas', val: counts.churches },
            { label: 'Pregações', val: counts.logs },
            { label: 'Recursos', val: counts.resources },
          ].map((st) => (
            <div key={st.label} className="p-3 rounded-xl bg-stone-50 border border-stone-200">
              <p className="text-xl font-bold text-slate-900">{st.val}</p>
              <p className="text-xs text-slate-500">{st.label}</p>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="button"
            disabled={busy}
            onClick={handleExportZip}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
          >
            <Download className="w-4 h-4 text-amber-400" />
            Exportar Backup Completo (.zip)
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={() => restoreInputRef.current?.click()}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-stone-300 text-slate-800 text-sm font-semibold hover:bg-stone-50 disabled:opacity-50 cursor-pointer"
          >
            <Upload className="w-4 h-4 text-indigo-600" />
            Restaurar Backup (.zip)
          </button>

          <input
            ref={restoreInputRef}
            type="file"
            accept=".zip"
            className="hidden"
            onChange={(e) => handleRestoreZip(e.target.files?.[0])}
          />
        </div>
      </section>

      {/* Profile & Preferences */}
      <section className="bg-white rounded-2xl border border-stone-200 p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Settings className="w-5 h-5 text-indigo-600" />
          <h2 className="font-bold text-slate-900 text-lg">Preferências do Pregador</h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">Aparência da Interface</label>
            <div className="inline-flex rounded-xl bg-stone-100 p-1 border border-stone-200">
              <button
                type="button"
                onClick={() => onUpdateSettings({ uiTheme: 'dark' })}
                className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold transition cursor-pointer ${
                  (settings.uiTheme ?? 'dark') === 'dark'
                    ? 'bg-amber-800 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Moon className="w-3.5 h-3.5" />
                Tema Escuro
              </button>
              <button
                type="button"
                onClick={() => onUpdateSettings({ uiTheme: 'light' })}
                className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold transition cursor-pointer ${
                  settings.uiTheme === 'light'
                    ? 'bg-amber-800 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Sun className="w-3.5 h-3.5" />
                Tema Claro
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Seu Nome (rodapé de capa dos slides)</label>
            <input
              aria-label="Seu Nome"
              value={settings.preacherName}
              onChange={(e) => onUpdateSettings({ preacherName: e.target.value })}
              placeholder="Ex.: Mateus Meneses"
              className="w-full px-3.5 py-2 rounded-xl border border-stone-300 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Contexto de Cultos Padrão</label>
            <select
              aria-label="Contexto de Cultos Padrão"
              value={settings.defaultContext}
              onChange={(e) => handleContextChange(e.target.value as ChurchPresetContext)}
              className="w-full px-3.5 py-2 rounded-xl border border-stone-300 text-sm bg-white"
            >
              <option value="iasd">Adventista (Culto Divino, JA, Pôr do Sol, Quarta...)</option>
              <option value="general">Cristão Geral (Celebração, Jovens, Estudo...)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Tema Visual Padrão para Novos Sermões</label>
            <select
              aria-label="Tema Visual Padrão para Novos Sermões"
              value={settings.defaultThemeId}
              onChange={(e) => onUpdateSettings({ defaultThemeId: e.target.value })}
              className="w-full px-3.5 py-2 rounded-xl border border-stone-300 text-sm bg-white"
            >
              {SLIDE_THEMES.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Ritmo de Fala ({settings.wordsPerMinute} palavras/min)
            </label>
            <input
              aria-label="Ritmo de Fala (palavras por minuto)"
              type="range"
              min={90}
              max={180}
              step={5}
              value={settings.wordsPerMinute}
              onChange={(e) => onUpdateSettings({ wordsPerMinute: Number(e.target.value) })}
              className="w-full accent-amber-600 mt-2"
            />
          </div>
        </div>
      </section>

      {/* Install Guide */}
      <section className="bg-stone-100 rounded-2xl border border-stone-200 p-5 flex items-start gap-3">
        <Smartphone className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
        <div className="text-xs text-slate-700 space-y-1">
          <p className="font-bold text-slate-900">Como instalar o Kerygma no Celular e no Desktop (PWA Offline)</p>
          <p>
            No <strong>Android (Chrome)</strong> ou <strong>PC (Edge/Chrome)</strong>, clique em <em>“Instalar aplicativo”</em> na barra de endereços ou menu do navegador. No <strong>iPhone (Safari)</strong>, toque em <em>Compartilhar → Adicionar à Tela de Início</em>. Depois de instalado, ele abre em tela cheia e funciona 100% sem internet no púlpito!
          </p>
        </div>
      </section>
    </div>
  );
}
