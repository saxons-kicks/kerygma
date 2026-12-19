# Plano de Testes — Kerygma v1.0

Este plano valida ponta a ponta tudo o que já foi implementado no **Kerygma v1.0** (incluindo o Tema Escuro padrão, Bíblia offline BLIVRE, motor de slides/exportações, importação em lote da pasta `OneDrive\Pregações`, histórico por igreja, Modo Púlpito e funcionamento PWA 100% offline).

---

## 1. Ferramentas Auxiliares (Forge Workbench + Ecossistema Externo)

### Já disponíveis no `forge-workbench` / máquina local
| Ferramenta | Origem | Papel na validação |
|---|---|---|
| **Vitest** (`vitest`) | Já instalado no Kerygma | Testes unitários rápidos (lógica pura, Bíblia, agrupamento de versões, geração de slides). |
| **Playwright** (`microsoft/playwright`) | No `forge-workbench` e já presente na máquina | Testes E2E em navegador real (Desktop `1440×900` e Mobile `390×844`), emulação **offline real** (`context.setOffline(true)`), validação de downloads (`.pptx`/`.pdf`/`.html`/`.zip`) e capturas visuais de Tema Escuro/Claro. |
| **Chrome DevTools MCP** (`ChromeDevTools/chrome-devtools-mcp`) | No `forge-workbench` | Inspeção interativa de Service Worker, Cache Storage, erros de console, acessibilidade e responsividade. |

### Auxiliares externos recomendados (custo R\$ 0, opcionais para automatizar camadas 2 e 3)
| Pacote / Projeto | Repositório | Papel na validação |
|---|---|---|
| **`fake-indexeddb`** | `dumbmatter/fakeIndexedDB` | Emula IndexedDB em memória no Node para testar `Dexie.js` (CRUD, seed, filtros de inéditos e ida-e-volta de backup `.zip`) direto no Vitest. |
| **`@testing-library/react` + `jsdom`** | `testing-library/react-testing-library` | Testes de integração de componentes React sem abrir navegador. |
| **`@axe-core/playwright`** | `dequelabs/axe-core-npm` | Auditoria automatizada de contraste e acessibilidade WCAG — essencial para validar o **Tema Escuro** em todas as telas e modais. |
| **Lighthouse CLI** (`npx lighthouse`) | `GoogleChrome/lighthouse` | Auditoria oficial de PWA instalável, manifest, Service Worker e performance mobile. |

---

## 2. Estratégia em 4 Camadas

### Camada 1 — Testes Unitários (Vitest — Lógica Pura)
*Status atual: 6/6 passando em [core.test.ts](file:///C:/Projetos/sermões/src/services/__tests__/core.test.ts).*

| ID | Módulo | Casos de Teste | Critério de Aprovação |
|---|---|---|---|
| **U-01** | `bibleEngine` | Carregamento dos 66 livros da BLIVRE; referências simples (`Ml 3:10`), intervalo (`1 Co 12:7-11`), sem acento (`Joao 3:16`), desambiguação `Jo` vs `Jó`, capítulo inteiro (`Sl 23`), referências inválidas (`Abc 99:99`, `Ml 99:1`). | Retorna texto exato nas válidas e `null` sem exceção nas inválidas. |
| **U-02** | `bibleEngine` | Busca textual com múltiplos termos, acentos mistos (`sabado` vs `sábado`) e importação de JSON externo (formato Kerygma e formato array Bodruk + JSON inválido). | Resultados consistentes; erro legível em JSON malformado. |
| **U-03** | `importers` | Normalização de títulos com `(versão 2..5)`, `(1)`, `-1`, `.pptx.pptx`, underscores; agrupamento em 1 sermão com `recommendedPrimaryIndex` escolhendo o arquivo mais completo; detecção de séries pelas subpastas (ignorando pastas auxiliares). | Zero duplicatas indevidas; pastas `Pregações`/`Roteiros` não viram série. |
| **U-04** | `slideGenerator` | `syncSlidesFromBlocks` gera capa + blocos marcados, ignora blocos desmarcados (`generateSlide: false`), preserva slides já convertidos para `freeform` e preserva slides extras sem `blockId`. | Contagem, ordem e preservação de slides livres 100% determinísticas. |
| **U-05** | `slideGenerator` | `convertSlideToFreeform` (coordenadas em `0..100%`) e `estimateSermonMinutes` para 90, 130 e 180 ppm. | Coordenadas válidas dentro do quadro; duração sempre ≥ 1 min. |

---

### Camada 2 — Integração de Dados & Arquivos Reais (Vitest + `fake-indexeddb` + `OneDrive\Pregações`)
*Status atual: 3 amostras reais de `OneDrive\Pregações` já validadas em script isolado.*

| ID | Cenário | O que validar | Critério de Aprovação |
|---|---|---|---|
| **I-01** | **Banco local (`Dexie.js`)** | `ensureInitialData` cria configurações padrão (`uiTheme: 'dark'`) e exemplo inicial apenas em base vazia; reexecutar não duplica dados. | Idempotente em múltiplas chamadas. |
| **I-02** | **Importação real em massa (`OneDrive\Pregações`)** | Rodar `parsePptxBuffer` e `parseDocxBuffer` sobre **todos os 82 `.pptx` e 10 `.docx`** da pasta real em modo somente leitura para detectar qualquer arquivo que falhe, fique sem texto/imagem ou estoure o limite de 6 MB por imagem. | Relatório listando 100% dos arquivos: taxa de sucesso, slides/notas/imagens extraídos e lista exata de eventuais arquivos problemáticos. |
| **I-03** | **Integridade de `.kerygma` e Backup `.zip`** | Exportar sermão (`.kerygma`) e base inteira (`.zip`) → limpar todas as tabelas → restaurar → comparar registros. | Contagem e conteúdo idênticos após restauração (incluindo versões, logs e imagens embutidas). |
| **I-04** | **Validação estrutural dos exportados** | Conferir que `PPTX Editável` e `PPTX Travado` são ZIPs OOXML válidos (`ppt/slides/slide*.xml` + `ppt/notesSlides/`), `PDF 16:9` inicia com `%PDF-` e tem N páginas, e `HTML Offline` contém todas as imagens e nenhum link externo CDN. | Arquivos íntegros e autocontidos. |

---

### Camada 3 — Testes E2E, PWA Offline, Tema Escuro & Mobile (Playwright)
*Executar contra `npm run build && npm run preview` (PWA real com Service Worker ativo).*

| ID | Fluxo E2E | Viewport | Critério de Aprovação |
|---|---|---|---|
| **E2E-01** | **Tema Escuro padrão + Toggle + Contraste (`axe-core`)** | Desktop `1440×900` e Mobile `390×844` | Abre direto em Tema Escuro (`html.dark`) sem flash branco; alternar para Claro e recarregar persiste escolha; abrir todos os modais e abas sem violações críticas de contraste (`axe-core`) nem erros no console. |
| **E2E-02** | **Criação de Sermão + Bíblia Offline + Recursos** | Desktop | Criar sermão pelo modelo *Temático* → adicionar bloco Versículo → digitar `Ml 3:10` → clicar *Buscar Bíblia* → texto da BLIVRE entra automaticamente → inserir citação do Banco de Recursos → verificar que os slides atualizaram na aba *Estúdio de Slides*. |
| **E2E-03** | **Estúdio de Slides & Modo Livre** | Desktop | Trocar entre 3 temas visuais → ativar *Modo Livre* → adicionar caixa de texto → arrastar elemento no palco 16:9 → ajustar fonte/cor → verificar canvas renderizado (não vazio) → voltar ao modo automático. |
| **E2E-04** | **Versões Internas** | Desktop | Salvar versão `"Culto Divino 35min"` → alterar blocos → salvar `"Culto Jovem 20min"` → restaurar `"Culto Divino 35min"` → confirmar geração automática de backup do estado anterior e restauração fiel dos blocos/slides. |
| **E2E-05** | **Exportações (5 formatos) + Teste do HTML Offline** | Desktop | Baixar **PPTX Travado**, **PDF 16:9**, **PPTX Editável**, **HTML Único Offline** e **`.kerygma`**. Abrir o `.html` baixado em uma nova aba com `setOffline(true)` e testar navegação `ArrowRight`, `ArrowLeft` e `B` (blackout). |
| **E2E-06** | **Importação individual e em lote** | Desktop | Abrir modal *Importar*, enviar conjunto de `.pptx` (`Mordomia Cristã` + `versão 2..4`) e `.docx` → confirmar preview agrupando versões → importar → abrir o sermão unificado e validar slides e versões. |
| **E2E-07** | **Igrejas, Alerta de Repetição e Filtro de Inéditos** | Desktop | Cadastrar `"IASD Teste"` → registrar pregação do sermão A → tentar registrar sermão A novamente na mesma igreja e validar **alerta visual de repetição** → ir à Biblioteca, selecionar *"Inéditos em: IASD Teste"* e confirmar que sermão A some da lista enquanto sermões inéditos permanecem. |
| **E2E-08** | **Modo Púlpito & Tela Cheia** | Mobile `390×844` e Desktop | Abrir Modo Púlpito → iniciar/pausar cronômetro → alternar fonte (`MD/LG/XL`) → alternar tema escuro/claro do Púlpito (confirmando que **não** quebra mesmo com o app em Tema Escuro) → clicar em `➡️ SLIDE 3` → clicar *Concluir & Registrar* e confirmar modal pré-preenchido. Testar *Tela Cheia* (`ArrowRight`, `B`, `Esc`). |
| **E2E-09** | **PWA 100% Offline Real** | Mobile `390×844` | Carregar `preview` online até Service Worker ficar ativo → ativar `context.setOffline(true)` → recarregar página (`reload`) → abrir aba Bíblia e buscar `Rm 8:28` → editar sermão → abrir Modo Púlpito. **Zero falhas de carregamento ou tela em branco.** |
| **E2E-10** | **Backup `.zip` ida-e-volta** | Desktop | Exportar backup `.zip` → limpar IndexedDB → restaurar o `.zip` → confirmar todos os sermões, séries, igrejas, logs e recursos restaurados. |

---

### Camada 4 — Validação de Campo (Manual — PC Real, Celular e Igreja)
Testes que só você consegue confirmar no ambiente real:

- [ ] **F-01 — Carga real do acervo completo (`OneDrive\Pregações`):** apontar a pasta inteira no importador em lote no Chrome/Edge; medir tempo total, confirmar se a interface continua fluida com ~40–60 sermões agrupados e verificar o tamanho ocupado no IndexedDB (*DevTools → Application → Storage*).
- [ ] **F-02 — Teste no Microsoft PowerPoint real (Windows):** abrir o **PPTX Travado (1080p)** e o **PPTX Editável** exportados pelo Kerygma no PowerPoint instalado no PC; conferir margens, nitidez em tela cheia (F5) e presença das notas no Modo de Exibição do Apresentador.
- [ ] **F-03 — Teste do Plano B sem PowerPoint:** abrir o **PDF 16:9** e o **HTML Único Offline** em outro computador/navegador (sem internet) e passar todos os slides com setas e tecla `B`.
- [ ] **F-04 — Instalação PWA no Celular + Modo Avião:** abrir no celular (via deploy gratuito ou rede local HTTPS), instalar na tela inicial, ativar **Modo Avião**, abrir o Kerygma, entrar no **Modo Púlpito** e confirmar que a tela permanece acesa (*Wake Lock*) por pelo menos 5 minutos sem bloquear.
- [ ] **F-05 — Teste de usabilidade com 1 irmão da igreja:** pedir para um irmão/ancião criar um esboço de 3 blocos com 1 versículo (`Jo 3:16`) e exportar o PDF sem ajuda prévia, anotando onde travou.

---

## 3. Critérios de Aprovação para Fechar a v1.0
1. **Build & Tipos:** `npm run build` (`tsc -b && vite build`) com exit code `0` e Service Worker gerado.
2. **Unitários + Integração:** 100% passando (`npm test`), incluindo auditoria em lote dos arquivos reais de `OneDrive\Pregações` sem crashes não tratados.
3. **E2E & Offline:** todos os cenários `E2E-01` a `E2E-10` verdes no Playwright (Desktop + Mobile), zero erros de console e modo offline recarregando limpo.
4. **Campo:** `F-01`, `F-02`, `F-03` e `F-04` validados sem quebra de fonte nem perda de dados.

---

## 4. Ordem Prática de Execução Sugerida
1. **Passo 1 (Rápido — 5 min):** rodar a varredura automatizada **I-02** sobre todos os teus 82 `.pptx` e 10 `.docx` de `OneDrive\Pregações` (somente leitura) para pegar qualquer caso real escondido no importador.
2. **Passo 2 (10–15 min):** instalar `fake-indexeddb` e expandir a suíte Vitest (Camadas 1 e 2).
3. **Passo 3 (15–20 min):** configurar `@playwright/test` + `@axe-core/playwright` e rodar os 10 fluxos E2E (Desktop, Mobile, Tema Escuro, Downloads e PWA Offline Real).
4. **Passo 4 (Manual com você):** fechar os 5 itens da Camada 4 no teu PowerPoint e no teu celular.
