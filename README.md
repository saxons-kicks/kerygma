# Kerygma

**Sermões, Slides, Histórico de Igrejas & Modo Púlpito — 100% Offline-First e Gratuito (R$ 0).**

## O que o Kerygma v1.0 faz
- **Biblioteca & Séries:** organize sermões por status (*Ideia / Rascunho / Pronto*), temas, séries numeradas e versões/adaptações internas (sem duplicar arquivos `versão 2, 3, 4`).
- **Editor em Blocos + Bíblia Offline:** monte esboços por blocos (*Abertura, Versículo, Ponto, Citação, Ilustração, Aplicação, Apelo, Nota*), busque passagens offline na **Bíblia Livre (BLIVRE — CC BY 3.0 Brasil)** digitando `Ml 3:10` ou `Rm 8:28-30`, e puxe citações/ilustrações reutilizáveis em 1 clique.
- **Estúdio de Slides (Automático + Modo Livre):** blocos viram slides 16:9 instantaneamente com 6 temas prontos; em qualquer slide você pode ativar o **Modo Livre** para arrastar, redimensionar e estilizar textos e imagens.
- **3 Exportações à Prova de Falhas + Portabilidade:**
  - **PPTX Travado (1080p PNG + notas):** impossível quebrar fonte no PowerPoint da igreja.
  - **PDF 16:9 Travado:** abre idêntico em qualquer computador.
  - **PPTX Editável:** fontes seguras + notas do orador.
  - **HTML Único 100% Offline:** abre em tela cheia em qualquer navegador sem PowerPoint nem internet.
  - **Pacote `.kerygma` e Backup `.zip`:** transfira sermões entre PC e celular ou compartilhe com irmãos.
- **Importador `.pptx` / `.docx` (Individual e em Lote):** lê texto, imagens e notas do orador, detecta séries pelas subpastas e agrupa automaticamente duplicatas (`versão 2..5`) como versões internas.
- **Igrejas & Histórico de Pregações:** registre data, igreja, ocasião, versão e notas pós-culto, com alerta de repetição e filtro de **sermões inéditos** por igreja.
- **Modo Púlpito & Tela Cheia:** tema escuro/claro de alto contraste, tela sempre acesa (*Wake Lock*), cronômetro visual, notas com marcadores `➡️ SLIDE X` e miniatura do slide atual e próximo.

## Como rodar localmente
```powershell
npm install
npm run dev
```

## Build de produção (PWA instalável)
```powershell
npm run build
npm run preview
```

Os arquivos estáticos gerados em `dist/` podem ser publicados gratuitamente no **Cloudflare Pages**, **Vercel** ou **GitHub Pages** (R$ 0/mês) para instalar no Android, iPhone, Windows e Linux.
