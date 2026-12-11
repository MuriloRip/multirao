# Mutirão

App para organizar **trabalhos comunitários de um condomínio brasileiro** — do
começo ao fim, sem ser um app de tarefas genérico.

> ✅ **Status (11/12/2026):** projeto completo — backend e frontend prontos e
> verificados (build, 9/9 testes do backend e smoke end-to-end), um só
> servidor servindo app + API, PWA instalável no celular e Docker.
> Desenho aprovado pelo Murilo no Figma em 10/12/2026
> ([Figma](https://www.figma.com/design/Cfd3GKShkB50lc7mbB3Cwf)).
> **Nada aqui precisa de pagamento nem de chave de IA**: sem chave, o app
> usa o gerador local de rascunhos, sempre marcado como `source: "fallback"`.

## O fluxo

1. **Criar:** síndico ou morador cria uma tarefa — mutirão de limpeza,
   arrecadação, reparo ou ajuda a um vizinho — com data, lugar e quantas
   pessoas precisa.
2. **Inscrever:** vizinhos se inscrevem como voluntários e confirmam presença.
3. **IA:** o app gera o aviso pro grupo, a escala de voluntários e a ata da
   reunião, em português, **sem expor telefone ou dados pessoais**.
4. **No dia:** o síndico confirma quem compareceu.
5. **Fechar:** o síndico encerra a tarefa com um relatório — quantos se
   inscreveram, quantos compareceram — e o app gera o relatório do mutirão.

## Arquitetura

```
mutirao/
├── server/        # Node.js + TypeScript + Fastify + SQLite (node:sqlite)
│   ├── src/
│   │   ├── app.ts    # rotas, auth JWT, papéis, rate limit + serve o frontend
│   │   ├── db.ts     # SQLite + seed fictício
│   │   ├── redact.ts # redação de dados pessoais (LGPD) antes da IA
│   │   ├── ai.ts     # provedor OpenAI-compatível + fallback local
│   │   └── index.ts  # entrypoint (porta 3001, host 0.0.0.0)
│   └── test/         # Vitest: redação + fluxo completo
├── client/        # React + Vite + TypeScript — telas do Figma (login, mural,
│   │              # detalhe, criar, aviso/escala/ata com IA, encerrar/relatório)
│   ├── public/
│   │   ├── manifest.webmanifest  # PWA: nome, cores, ícones
│   │   ├── sw.js                 # service worker: shell offline
│   │   └── icon.svg              # ícone do app (verde #0E7A5F)
├── scripts/
│   ├── dev.mjs       # sobe backend + frontend juntos em dev
│   ├── demo.sh       # demo via API (curl)
│   └── gen-icons.py  # gera icon-192.png / icon-512.png (opcional, Pillow)
├── Dockerfile            # multi-estágio: build client + server numa imagem só
└── docker-compose.yml    # sobe na porta 3001 com volume persistente pro SQLite
```

Em produção o **backend serve o frontend compilado na mesma porta
(3001)**, com fallback da SPA: um só endereço funciona no PC e no celular.
Em desenvolvimento o Vite (porta 5173) repassa `/api` para o backend.

## Como rodar no PC

Pré-requisito: Node.js 24+ e npm.

```bash
# 1. Instalar as dependências (uma vez)
npm --prefix server install
npm --prefix client install

# 2a. Desenvolvimento (backend na 3001 + frontend na 5173, com proxy /api)
npm run dev
# Abra http://localhost:5173

# 2b. Produção, um só endereço (build + servidor servindo o frontend)
npm start
# Abra http://localhost:3001
```

Outros comandos na raiz:

```bash
npm test            # testes do backend (9 testes, Vitest)
npm run build       # build do backend + do frontend
npm run start:prod  # só sobe o servidor (precisa do build já feito)
```

## Como abrir no celular (sem pagar nada)

### Opção 1 — mesma rede Wi-Fi (a mais simples, dados no seu PC)

1. No PC, rode o app em produção: `npm start`
2. Descubra o IP do PC na rede:
   - Windows: `ipconfig` (procure IPv4, ex.: `192.168.0.10`)
   - Linux/macOS: `ip a` ou `ifconfig`
3. No celular, conectado no **mesmo Wi-Fi**, abra:
   `http://192.168.0.10:3001` (troque pelo IP do seu PC)
4. Para instalar como app: no Chrome do Android, menu ⋮ →
   **"Instalar app"** ou **"Adicionar à tela inicial"**; no iPhone, no
   Safari, Compartilhar → **"Adicionar à Tela de Início"**.
   Depois da primeira visita, o shell do app abre até offline
   (os dados das tarefas continuam precisando do servidor).

Em dev dá também: `npm run dev` e abra `http://<IP-do-PC>:5173` no celular.

### Opção 2 — Cloudflare Tunnel (grátis, sem abrir porta no roteador)

Pra acessar de fora de casa, sem port-forwarding e sem pagar:

1. Instale o `cloudflared` (grátis) no PC:
   https://developers.cloudflare.com/cloudflare-one/connections/connect/downloads/
2. Com o app rodando (`npm start`), em outro terminal:
   ```bash
   cloudflared tunnel --url http://localhost:3001
   ```
3. Ele mostra uma URL pública `https://....trycloudflare.com` — abra essa
   URL no celular, de qualquer rede. O tráfego vai do PC pra Cloudflare e
   pro celular, sem abrir porta e sem custo.
4. Observação: essa URL muda a cada execução. Com uma conta gratuita da
   Cloudflare dá pra criar um túnel nomeado com endereço fixo.

### Opção 3 — GitHub Pages (frontend) + Render grátis (backend)

Só se quiser um endereço público permanente sem deixar o PC ligado:

- **Frontend:** `npm --prefix client run build` e publique a pasta
  `client/dist` no GitHub Pages (grátis).
- **Backend:** crie um Web Service gratuito no Render apontando para este
  repositório, com as variáveis `JWT_SECRET` e `DATABASE_PATH=/data/mutirao.db`.
  No frontend, defina `VITE_API_URL=https://seu-backend.onrender.com` antes
  do build.
- ⚠️ **Atenção:** o plano gratuito do Render **não tem disco persistente** —
  o banco SQLite pode ser apagado quando o serviço reinicia ou é
  reimplantado, e a instância gratuita dorme sem uso. Para dados de verdade,
  prefira a Opção 1 ou 2, onde o banco fica no seu PC ou no volume Docker.

## Docker (grátis, local)

```bash
docker compose up --build
# Abra http://localhost:3001
```

A imagem é multi-estágio: compila o cliente e o servidor e entrega os dois
numa imagem só, na porta 3001. O SQLite fica no volume `mutirao-data`,
então os dados sobrevivem a reinícios do container. Para trocar o segredo,
crie um `.env` na raiz com `JWT_SECRET=um-valor-longo-e-aleatorio`
(nunca commite o `.env`).

## PWA (instalar no celular)

O app já é um PWA leve, sem dependência extra:

- `manifest.webmanifest`: nome, cores (`#0E7A5F` / `#F3F7F5`), ícone SVG
- `sw.js`: guarda o shell do app em cache — a tela abre offline depois da
  primeira visita. A API (`/api`) nunca é cacheada.
- Ícones: `client/public/icon.svg` é o ícone do app. Para um banner de
  instalação melhor no Android, gere os PNGs (opcional):
  ```bash
  pip install pillow
  python3 scripts/gen-icons.py   # cria icon-192.png e icon-512.png
  ```
  Os PNGs são gerados localmente e não vão para o repositório.

Telas: **Login**, **Mural** (lista + busca + filtros por status),
**Detalhe** (voluntários, confirmar presença, presença registrada pela síndica),
**Criar**, **Aviso/Escala/Ata** (rascunho de IA com abas e cópia) e
**Encerrar/Relatório** (só síndica), além de **Auditoria** (só síndica).

#### Regras responsivas (do quadro "Regras responsivas" do Figma)

- Breakpoints: 360 / 390 / 768 / 1024 / ≥1280 px.
- Largura fluida; conteúdo centrado com máx. 720 px no desktop
  (1080 px em telas ≥1280 px).
- Grade de cartões: 1 coluna no mobile, 2 colunas em 768–1279 px,
  3 colunas em ≥1280 px.
- Filtros com altura mínima de 44 px e rolagem horizontal a 360 px.
- Alvos de toque mínimos de 44×44 px; botões primários com 52 px de altura;
  campos com 48 px.
- Texto do corpo mínimo de 13 px (ideal 14–15 px); títulos de cartão com 16 px;
  nada abaixo de 12 px.
- Barra inferior de navegação no mobile/tablet; navegação no topo no desktop (≥1024 px).
- Estado vazio, esqueleto de carregamento (skeleton) e estado de erro com
  tentativa novamente que preserva o que foi digitado.
- Tokens: teal primário `#0E7A5F`, teal profundo `#0B3D36`, fundo `#F3F7F5`,
  tinta `#132019`, cinza `#5A6B64`, âmbar `#B45309`, fonte Inter,
  ícones vetoriais (Lucide, mín. 20 px) — sem emoji como ícone.

#### Nome do condomínio

O desenho do Figma usa "Residencial Exemplo", mas o seed do backend usa
**"Condomínio Parque das Flores"**. O frontend usa o nome do backend em
todas as telas; o seed não foi alterado.

## Contas de demonstração (dados 100% fictícios)

| Papel | E-mail | Senha |
| --- | --- | --- |
| Síndico | `sindica@demo.local` | `demo1234` |
| Morador | `bruno@demo.local` | `demo1234` |
| Moradora | `carla@demo.local` | `demo1234` |

Condomínio de demonstração: **Condomínio Parque das Flores (fictício)**.
Nenhum dado real de nenhuma pessoa é usado no seed.

## Segurança / modelo de ameaças

- **Chave de IA só no servidor**, via variável de ambiente. Nunca vai para
  o frontend, nunca é commitada. Veja `.env.example`.
- **Redação antes da IA:** CPF, telefone, e-mail, endereço e nomes completos
  são removidos/reduzidos antes de qualquer chamada (`server/src/redact.ts`).
  O local exato nunca é enviado — só "área comum do condomínio".
- **Papéis:** só o síndico confirma presença, encerra tarefas e vê o
  registro de auditoria. Morador cria tarefas, se inscreve e confirma a
  própria presença.
- **Senhas** com bcrypt; **sessão** com JWT (12h); **validação** de entrada
  com Zod; **rate limit** de 10 chamadas de IA por minuto.
- **Auditoria:** login, criação de tarefa, voluntariado, rascunho de IA e
  encerramento ficam em `audit_log`.
- **LGPD:** o app minimiza dados pessoais, não envia dados sensíveis à IA e
  documenta a finalidade no `SECURITY.md`. Não use dados reais no seed.

## Variáveis de ambiente

| Variável | Obrigatória | Padrão |
| --- | --- | --- |
| `PORT` | não | `3001` |
| `JWT_SECRET` | sim em produção | — |
| `DATABASE_PATH` | não | `./mutirao.db` |
| `CLIENT_DIST` | não | `client/dist` (relativo ao projeto) |
| `VITE_API_URL` | não | (vazio = mesma origem do app) |
| `AI_API_KEY` | não | (fallback local) |
| `AI_API_BASE_URL` | não | `https://api.openai.com/v1` |
| `AI_MODEL` | não | `gpt-4o-mini` |
| `AI_MAX_CALLS_PER_MINUTE` | não | `10` |

## Demo (script)

```bash
bash scripts/demo.sh
# Sobe o servidor, faz login como síndica, lista tarefas e gera um rascunho de IA (fallback)
```

## Licença

MIT — veja `LICENSE`.
