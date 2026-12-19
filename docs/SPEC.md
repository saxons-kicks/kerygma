# Kerygma — Especificação v1.0

## 1. Visão do Produto
**Kerygma** (do grego *κήρυγμα*, proclamação) é um aplicativo **local-first / offline-first** e híbrido (Celular + Desktop via PWA instalável, custo R\$ 0) criado para pregadores cristãos — nascendo já calibrado para a rotina prática de quem prega em múltiplas congregações (como na IASD), mas com linguagem e estrutura abertas a qualquer denominação cristã.

Ele unifica em um único lugar:
1. **Criação e versionamento de sermões** (editor em blocos com modelos de esboço e adaptações/versões internas — eliminando arquivos duplicados tipo `versão 2, 3, 4`).
2. **Geração determinística de slides + modo livre enxuto** (blocos viram slides 16:9 instantaneamente sem precisar de IA, com ajustes visuais por slide e **3 exportações à prova de falhas**: PPTX Editável, PPTX Travado 1080p / PDF 16:9 e HTML Único 100% Offline).
3. **Importação individual e em lote** de acervos existentes (`.pptx` com texto, imagens e notas do orador; `.docx`; pastas completas com detecção de séries e versões).
4. **Histórico de pregações por igreja** (cadastro de igrejas, registro por data/ocasião/versão/duração/notas pós-culto e alerta de repetição / filtro de sermões inéditos por igreja).
5. **Bíblia offline integrada + Banco de Citações/Ilustrações** (Bíblia Livre — BLIVRE CC BY 3.0 Brasil embutida offline + importação de traduções locais).
6. **Modo Púlpito & Apresentação em Tela Cheia** (alto contraste, Wake Lock, cronômetro com ritmo, notas com marcadores `➡️ SLIDE X` e miniatura do slide atual/próximo, além de projeção 16:9 direta).

---

## 2. Arquitetura e Stack (Custo R\$ 0)
- **Frontend & PWA:** React 19 + TypeScript (strict) + Vite + Tailwind CSS v4 + `vite-plugin-pwa` (Service Worker offline + Web App Manifest instalável no Android, iOS, Windows e Linux).
- **Persistência Local-First:** IndexedDB via **Dexie.js** (IDs UUID v4, timestamps ISO-8601, metadados de autoria e schema pronto para sincronização/comunidade na Fase 2).
- **Motor de Slides & Exportação:**
  - Coordenadas normalizadas em 16:9 (`1920x1080` lógico).
  - Renderizador determinístico **Canvas 2D 1920x1080** para gerar PNGs nítidos sem dependência de fontes do PC da igreja.
  - **PptxGenJS**: exportação de **PPTX Editável** e **PPTX Travado (PNG 1080p + notas do orador)**.
  - **jsPDF**: exportação de **PDF 16:9 Travado**.
  - **HTML Standalone**: geração de arquivo `.html` único com slides/imagens embutidos, navegação por teclado/toque, tela cheia e blackout (`B`).
- **Importação & Portabilidade:**
  - **JSZip**: leitura de `.pptx` (`ppt/slides/`, `ppt/notesSlides/`, `ppt/media/`), `.docx` (`word/document.xml`), pacotes individuais `.kerygma` e backup completo `.zip`.
- **Internacionalização (i18n):** Camada de dicionário tipado em `src/i18n/` lançando em `pt-BR` e pronta para `en` / `es`.

---

## 3. Modelo de Dados (Cloud & Community Ready)
Todas as entidades usam `id: string` (UUID v4), `createdAt`, `updatedAt` e campos de autoria/portabilidade:
- `Sermon`: título, subtítulo, status (`idea` | `draft` | `ready`), texto bíblico base, tags/temas, `seriesId`, `seriesOrder`, `themeId`, `blocks[]`, `slides[]`, `versions[]`, `activeVersionId`, `authorName`, `targetDurationMin`.
- `SermonBlock`: `id`, `type` (`opening` | `verse` | `point` | `quote` | `illustration` | `application` | `appeal` | `note`), `title`, `content`, `reference`, `author`, `generateSlide`, `order`, `estimatedSeconds`.
- `Slide`: `id`, `blockId?`, `layout` (`cover` | `title_body` | `verse` | `quote` | `bullets` | `image_full` | `appeal` | `freeform`), `title`, `body`, `subtitle`, `footer`, `speakerNotes`, `backgroundImage?` (data URL), `backgroundColor?`, `elements[]` (para modo livre: caixas de texto e imagens com `x, y, w, h` em % e estilos).
- `SermonVersion`: `id`, `label` (ex.: `Culto Divino 35min`), `createdAt`, `notes`, `blocksSnapshot`, `slidesSnapshot`, `themeId`.
- `Series`: `id`, `title`, `description`, `themeTag`, `color`, `sermonIds[]`.
- `Church`: `id`, `name`, `city`, `district`, `audienceProfile`, `notes`, `presetContext` (`iasd` | `general`).
- `PreachingLog`: `id`, `sermonId`, `versionLabel`, `churchId`, `preachedAt`, `occasion`, `durationMinutes`, `postNotes`, `feedbackRating`.
- `ResourceItem`: `id`, `type` (`quote` | `illustration` | `reference`), `title`, `content`, `source`, `tags[]`.

---

## 4. Roadmap Pós-v1.0
- **v1.1:** Celular como **Passador de Slides ao vivo** (pareamento por QR Code / código de sala via WebRTC P2P gratuito entre Modo Púlpito e navegador da projeção).
- **v1.2:** Empacotamento desktop nativo leve via **Tauri v2** (Windows/Linux/macOS) usando a mesma base web.
- **v2.0:** Conta opcional + sincronização pessoal em nuvem + **Biblioteca Comunitária** para compartilhar e baixar sermões entre pregadores + assistente de IA opcional (Ollama local / BYOK).
