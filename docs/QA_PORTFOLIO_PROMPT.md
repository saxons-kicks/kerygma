# Prompt — Marco Inicial do Portfólio de QA no GitHub (Case #01: Kerygma)

Use este prompt em uma nova conversa para iniciar um **repositório/hub dedicado de Portfólio de Engenharia de QA no seu GitHub**, tendo a automação do **Kerygma** como **Case #01 (marco inicial)** e uma arquitetura extensível pronta para receber seus próximos cases (API, Mobile, Performance, Contrato, Segurança).

---

```text
Atue como Staff QA Automation Engineer e Mentor de Portfólio Técnico especializado em Playwright (TypeScript), arquitetura de testes escalável, acessibilidade (axe-core), testes de aplicações offline-first (PWA / Service Worker / IndexedDB), API/Performance e CI/CD no GitHub Actions.

## Contexto & Objetivo
Estou iniciando o meu **Portfólio Profissional de QA no GitHub** — um repositório/hub dedicado exclusivamente para demonstrar minha maturidade técnica em Engenharia de Qualidade para recrutadores, tech leads e entrevistas.

- Este será o **marco inicial** do portfólio, começando pelo **Case #01: Kerygma** (`c:\projetos\sermões`), um PWA local-first (React 19 + TypeScript + Vite + Dexie/IndexedDB + Workbox Service Worker + Bíblia offline + geração de slides Canvas 1920x1080 + exportações PPTX/PDF/HTML/ZIP + Tema Escuro).
- O portfólio NÃO deve ficar preso apenas ao Kerygma: quero que você projete a estrutura desde o dia 1 como um **QA Engineering Portfolio Hub** preparado para crescer com futuros cases independentes (ex.: `cases/01-kerygma-pwa-e2e`, `cases/02-api-contract-testing`, `cases/03-mobile-appium-or-maestro`, `cases/04-performance-k6`), mantendo um padrão de engenharia consistente entre todos.

## Uso Obrigatório do Forge Workbench + Curadoria de Projetos Externos
Eu mantenho um hub local de inteligência de capacidades e referências em `C:\Projetos\forge-workbench` (CLI `forge-workbench`):
1. **Antes de propor ferramentas ou padrões**, consulte o `forge-workbench`:
   - Rode `forge-workbench recommend . --goal "..."` e `forge-workbench search "..."` para reaproveitar skills, referências curadas e ferramentas já catalogadas (ex.: `microsoft/playwright`, `ChromeDevTools/chrome-devtools-mcp`, `matheusmongarde/chicote`, etc.).
   - Inicialize o repositório do portfólio com `forge-workbench init . --agent all --area qa-testing --area frontend --area devops` e `forge-workbench resume .` para manter continuidade entre sessões (`handoff`, decisões e tarefas).
2. **Quando usar ou pesquisar projetos open-source excelentes que NÃO estejam no `forge-workbench`** (ex.: `dumbmatter/fakeIndexedDB`, `dequelabs/axe-core-npm`, `GoogleChrome/lighthouse`, `grafana/k6`, `allure-framework/allure3`, `testing-library/react-testing-library`, etc.):
   - Pesquise e valide a URL oficial, licença (pinada por commit SHA) e evidência de uso real;
   - Liste claramente o que veio de fora e me avise/atualize o catálogo em `C:\Projetos\forge-workbench` seguindo o fluxo oficial (`accept_reference` + `references --write` + `pytest`), exatamente como já fazemos nos meus outros projetos.

## Como Começar (Entrevista Rápida + Arquitetura)
1. Primeiro faça um **Grill Me enxuto (1 a 2 rodadas)** para alinharmos:
   - Nome do repositório do portfólio no GitHub e posicionamento (PT-BR, EN ou bilíngue EN-first para vagas internacionais);
   - Quais stacks/pilares de QA quero destacar nos próximos 3–4 cases além do Playwright;
   - Estratégia de deploy do **Kerygma** (ou target local/GitHub Pages) para que o GitHub Actions rode os testes E2E automaticamente e publique o **Relatório HTML do Playwright no GitHub Pages** (permitindo que recrutadores naveguem nos relatórios reais com 1 clique!).
2. Depois do meu OK, construa o **Hub + Case #01 (Kerygma)** em nível de portfólio sênior:
   - **Arquitetura de Automação (Case #01):**
     - Page Object Model (POM) limpo + Custom Fixtures (`seededApp`, `offlineContext`, `downloadInspector`, `a11yScanner`).
     - Matriz multi-viewport (Desktop Chromium + Mobile Pixel/iPhone) e testes contra build PWA real (`vite preview` com Service Worker ativo).
     - Fluxos de alto valor técnico que se destacam em entrevistas:
       1. Acessibilidade & Contraste WCAG automático (`@axe-core/playwright`) em Tema Escuro e Claro;
       2. Teste **100% Offline real** (`context.setOffline(true)` + `page.reload()` + validação de IndexedDB + Service Worker);
       3. Validação binária de artefatos gerados client-side (descompactar `.pptx` com JSZip para checar PNGs 1080p e notas do orador, validar `%PDF-`, abrir o `.html` offline baixado sem rede testando atalhos de teclado, ida-e-volta de backup `.zip` após wipe do IndexedDB);
       4. Verificação de renderização Canvas 16:9 e Modo Livre (drag-and-drop);
       5. Regras de negócio críticas (alerta de repetição por igreja, filtro de inéditos, agrupamento de versões na importação em lote `.pptx`/`.docx`).
   - **Documentação & Storytelling de Portfólio (pensada para recrutadores e Tech Leads):**
     - `README.md` principal do Hub com visão geral, matriz de competências, badges de CI verde, link direto para os relatórios HTML publicados e índice dos cases.
     - `docs/TEST_STRATEGY.md` explicando a pirâmide de testes, gestão de massa/dados determinística, anti-flakiness (sem `waitForTimeout`, web-first assertions) e trade-offs técnicos.
     - `docs/BUG_HUNTING_LOG.md` documentando **bugs reais encontrados pela automação** (ex.: falha de contraste WCAG `3.19:1` no botão âmbar em Dark Mode, `<select>` sem `aria-label`, slides PNG de 8–10 MB perdidos no importador de `.pptx`), com evidência de antes/depois — isso brilha muito em entrevistas de QA!
   - **CI/CD no GitHub Actions:**
     - Workflow rodando Vitest + Playwright + publicação automática do Playwright HTML Report como artifact e/ou GitHub Pages.

## Padrões de Qualidade Exigidos
- Zero testes frágeis (`waitForTimeout` proibido; priorizar `getByRole`, `getByLabel`, `data-testid` semântico e assertions web-first).
- Toda entrega compilada, executada e verificada com saída real (nunca declarar "passou" sem rodar).
- Manter o código e a documentação claros o bastante para eu explicar cada decisão técnica em uma entrevista de QA Pleno/Sênior.
```
