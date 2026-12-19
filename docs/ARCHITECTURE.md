# Arquitetura Técnica — Kerygma v1.0

Este documento explica como o **Kerygma** funciona por dentro para que qualquer desenvolvedor ou QA entenda o projeto sem precisar ler todo o código-fonte.

---

## 1. Visão Geral (Local-First PWA, Custo R\$ 0)

O Kerygma é uma **Single-Page Application (SPA) + Progressive Web App (PWA)** 100% client-side escrita em **React 19 + TypeScript + Vite + Tailwind CSS v4**. Não existe servidor de aplicação nem banco remoto obrigatório na v1.0:
- Todos os dados do pregador vivem localmente no navegador via **IndexedDB (`Dexie.js`)**.
- O **Service Worker** gerado pelo `vite-plugin-pwa` (Workbox) faz precache do app inteiro **e da Bíblia Livre (`blivre.json`)** — garantindo uso offline completo no púlpito.
- O modelo de dados usa **UUID v4**, timestamps ISO-8601 e formatos de exportação portáteis (`.kerygma` e `.zip`) para evoluir na Fase 2 para sincronização em nuvem e biblioteca comunitária sem reescrever o domínio.

```
┌─────────────────────────────────────────────────────────────────────────┐
│                        Kerygma UI (React + Tailwind)                    │
│  Library │ SermonWorkspace │ SlideStudio │ Series │ Churches │ Pulpit   │
└───────┬──────────────────────────┬───────────────────────────┬──────────┘
        │ useLiveQuery (reativo)   │ 16:9 Canvas 1920×1080     │ Offline
        ▼                          ▼                           ▼
┌───────────────────┐    ┌──────────────────────┐    ┌────────────────────┐
│  Dexie.js         │    │  Motor de Slides &   │    │  BibleEngine       │
│  (IndexedDB)      │    │  Export/Import       │    │  (public/bible/    │
│  • sermons        │    │  • slideGenerator.ts │    │   blivre.json +    │
│  • series         │    │  • slideRenderer.ts  │    │   customBibles)    │
│  • churches       │    │  • exporters.ts      │    └────────────────────┘
│  • preachingLogs  │    │  • importers.ts      │
│  • resources      │    │  (PptxGenJS, jsPDF,  │
│  • settings       │    │   JSZip)             │
└───────────────────┘    └──────────────────────┘
```

---

## 2. Mapa de Diretórios e Responsabilidades

| Caminho | Responsabilidade |
|---|---|
| [index.html](file:///C:/Projetos/sermões/index.html) | Entrada HTML + script inline pré-render que aplica `.dark` antes do primeiro paint (zero flash branco). |
| [vite.config.ts](file:///C:/Projetos/sermões/vite.config.ts) | Configuração Vite + Tailwind v4 + `VitePWA` (manifest, ícones e Workbox precache com teto de 12 MB para embutir `blivre.json`). |
| [src/types/models.ts](file:///C:/Projetos/sermões/src/types/models.ts) | Contratos TypeScript de todas as entidades (`Sermon`, `SermonBlock`, `Slide`, `SlideElement`, `SermonVersion`, `Series`, `Church`, `PreachingLog`, `ResourceItem`, `BibleDataset`, `AppSettings`, `KerygmaBundle`, `KerygmaFullBackup`). |
| [src/db/database.ts](file:///C:/Projetos/sermões/src/db/database.ts) | Instância `KerygmaDB` (Dexie v1), helpers `createId`/`nowIso` e `ensureInitialData()` (seed idempotente de 1 exemplo inicial em base virgem). |
| [src/data/themes.ts](file:///C:/Projetos/sermões/src/data/themes.ts) | 6 temas visuais 16:9, metadados dos 8 tipos de blocos, 5 modelos de esboço e listas padrão de cultos (IASD e Cristão Geral). |
| [src/i18n/index.ts](file:///C:/Projetos/sermões/src/i18n/index.ts) | Camada de internacionalização (lançando em `pt-BR`, pronta para `en`/`es`). |
| [src/services/bibleEngine.ts](file:///C:/Projetos/sermões/src/services/bibleEngine.ts) | Carregamento em cache de `blivre.json`, parser de referências (`Ml 3:10`, `1 Co 12:7-11`, desambiguação `Jo` vs `Jó`), busca full-text e importador de Bíblias JSON externas. |
| [src/services/slideGenerator.ts](file:///C:/Projetos/sermões/src/services/slideGenerator.ts) | Conversão determinística `SermonBlock[] → Slide[]`, estimativa de duração por palavras/minuto e conversão estruturado → Modo Livre (`SlideElement[]` em coordenadas percentuais `0..100%`). |
| [src/services/slideRenderer.ts](file:///C:/Projetos/sermões/src/services/slideRenderer.ts) | Renderizador **HTML5 Canvas 2D** em resolução fixa `1920×1080` para os 8 layouts (`cover`, `title_body`, `verse`, `quote`, `bullets`, `image_full`, `appeal`, `freeform`). |
| [src/services/exporters.ts](file:///C:/Projetos/sermões/src/services/exporters.ts) | 5 saídas por sermão (**PPTX Travado 1080p**, **PDF 16:9**, **PPTX Editável**, **HTML Único Offline**, **`.kerygma`**) + **Backup Completo `.zip`**. |
| [src/services/importers.ts](file:///C:/Projetos/sermões/src/services/importers.ts) | Leitura de `.pptx` (texto + notas do orador + imagem principal por slide) e `.docx`, normalização de nomes/versões e agrupamento em lote com detecção de séries por subpasta. |
| [src/components/](file:///C:/Projetos/sermões/src/components) | Views e modais da interface (`LibraryView`, `SermonWorkspace`, `SlideStudio`, `SlidePreview`, `ImportModal`, `SeriesView`, `ChurchesView`, `LogPreachingModal`, `BibleResourcesView`, `PulpitMode`, `FullscreenPresenter`, `SettingsBackupView`). |

---

## 3. Fluxos Principais por Dentro

### 3.1. Fonte Única: Blocos → Slides → Exportação "À Prova de Falhas"
1. No `SermonWorkspace`, cada alteração em um bloco dispara `syncSlidesFromBlocks()` (determinístico, sem IA).
2. A capa e cada bloco com `generateSlide = true` geram um `Slide` vinculado por `blockId`.
3. Se o usuário ativar o **Modo Livre** em um slide (`convertSlideToFreeform`), o layout passa a `freeform` com elementos em coordenadas normalizadas (`x, y, w, h` em `%`), e futuras sincronizações preservam esse slide intacto (atualizando apenas as notas do orador).
4. **Por que o slide nunca desconfigura na sonoplastia?**
   - Tanto a pré-visualização (`SlidePreview`) quanto as exportações **PPTX Travado**, **PDF 16:9** e **HTML Offline** passam exatamente pelo mesmo motor `renderSlideToCanvas()` em `1920×1080`.
   - No **PPTX Travado**, cada slide é salvo como PNG full-bleed 1080p dentro de um `.pptx` real acompanhado das notas do orador — eliminando 100% dos bugs de fonte ausente entre Google Slides e PowerPoint.

### 3.2. Importação em Lote (`.pptx` e `.docx`)
1. `parsePptxBuffer()` descompacta o `.pptx` com `JSZip`, percorre `ppt/slides/slideN.xml` em ordem numérica, extrai parágrafos (`<a:p>`/`<a:t>`), lê `ppt/slides/_rels/slideN.xml.rels` para localizar `notesSlide*.xml` (notas do orador) e imagens em `ppt/media/*` (até 6 MB por imagem).
2. Slides sem texto mas com imagem (ex.: decks exportados como imagem) recebem automaticamente `layout: 'image_full'`.
3. `parseTitleAndVersionFromFilename()` normaliza sufixos como `(versão 2)`, `(1)`, `-1`, `.pptx.pptx`, e `groupImportedSermons()` unifica múltiplas cópias em **1 sermão com `versions[]`**, selecionando como versão principal a que tiver mais slides.
4. Subpastas (ex.: `Série - Personagens da Cruz`) são convertidas automaticamente em registros da tabela `series`.

### 3.3. Bíblia Offline (`BLIVRE`)
- Embutida em [public/bible/blivre.json](file:///C:/Projetos/sermões/public/bible/blivre.json) (66 livros, 31.103 versículos, licença **CC BY 3.0 Brasil**).
- Armazenamento compacto `chapters: string[][]` (~3,9 MB bruto, precacheado no Service Worker).
- `lookupScripture()` aceita abreviações com ou sem acento (`Ml 3:10`, `1 Co 12:7-11`, `Jo 3:16`, `Jó 1:1`, `Sl 23`) e insere o versículo formatado direto no bloco e no slide.

### 3.4. Tema Escuro Padrão & Independência do Modo Púlpito
- A preferência `uiTheme` (`'dark'` padrão ou `'light'`) é sincronizada entre `IndexedDB` (`settings.default`), `localStorage` (`kerygma-ui-theme`) e a classe `html.dark` (`color-scheme: dark` para selects/calendários nativos escuros no Windows).
- `PulpitMode` e `FullscreenPresenter` são renderizados como irmãos fora do container `.kerygma-shell-dark`, mantendo seus próprios controles independentes de contraste e *Screen Wake Lock API*.

---

## 4. Pontos de Extensão Planejados
- **v1.1 — Celular como Passador de Slides:** canal de comandos (`next`, `prev`, `blackout`, `goto`) sobre WebRTC P2P (ou relay gratuito) conectando `PulpitMode` (celular) ao `FullscreenPresenter` (PC da projeção) via QR Code.
- **v1.2 — Desktop Nativo:** empacotar `dist/` via **Tauri v2** (Rust) mantendo o mesmo código React/TypeScript.
- **v2.0 — Nuvem & Comunidade:** sincronização incremental usando os UUIDs/`updatedAt` já existentes e publicação/download do formato `.kerygma` em biblioteca comunitária.
